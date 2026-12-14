import time
from flask import Blueprint, jsonify, request, session
import db
from extensions import login_required, stats

admin_bp = Blueprint("admin", __name__, url_prefix="/api")

@admin_bp.route("/admin/pending-users", methods=["GET"])
@login_required(roles=["admin"])
def list_pending_users():
    return jsonify({"pending": db.list_pending_users()}), 200

@admin_bp.route("/admin/approve/<username>", methods=["POST"])
@login_required(roles=["admin"])
def approve_pending_user(username):
    pending_user = db.users_col.find_one(
        {"username": username},
        {"_id": 0},
    )
    if not pending_user or pending_user.get("status") not in ("pending", "approved"):
        return jsonify({"error": "Pending account not found"}), 404

    role = pending_user.get("role")
    if role not in ("teacher", "analyst", "student"):
        return jsonify({"error": "This account cannot be approved here"}), 400
    if pending_user["status"] == "approved" and role not in ("teacher", "analyst"):
        return jsonify({"error": "This account does not need a staff assignment"}), 400

    data = request.get_json(silent=True) or {}
    if not isinstance(data, dict):
        return jsonify({"error": "Expected a JSON object"}), 400

    inst_val = data.get("institution_id") or data.get("school_id") or pending_user.get("institution_id") or pending_user.get("school_id")
    cls_val = data.get("class_name") or data.get("class_id") or pending_user.get("class_name") or pending_user.get("class_id")

    if role == "teacher":
        if not isinstance(inst_val, str) or not inst_val.strip() or len(inst_val.strip()) > 128:
            return jsonify({"error": "Assign this account to its school and class before approval"}), 400
        if not isinstance(cls_val, str) or not cls_val.strip() or len(cls_val.strip()) > 128:
            return jsonify({"error": "Assign this account to its school and class before approval"}), 400
        db.approve_user(username, school_id=inst_val.strip(), class_id=cls_val.strip())
    elif role == "analyst":
        if not isinstance(inst_val, str) or not inst_val.strip() or len(inst_val.strip()) > 128:
            return jsonify({"error": "Assign this account to its school before approval"}), 400
        db.approve_user(username, school_id=inst_val.strip())
    else:
        eff_inst = inst_val.strip() if isinstance(inst_val, str) and inst_val.strip() else None
        eff_cls = cls_val.strip() if isinstance(cls_val, str) and cls_val.strip() else None
        db.approve_user(username, school_id=eff_inst, class_id=eff_cls)

        student_id = pending_user.get("student_id") or username
        student_name = pending_user.get("full_name") or username
        assigned_teacher = db.find_teacher_for_class(eff_inst, eff_cls)
        teacher_username = assigned_teacher["username"] if assigned_teacher else None

        student_doc = {
            "student_id": student_id,
            "full_name": student_name,
        }
        for field in ("father_name", "email", "phone", "age", "gender"):
            if pending_user.get(field) not in (None, ""):
                student_doc[field] = pending_user[field]
        if eff_inst:
            student_doc["institution_id"] = eff_inst
            student_doc["school_id"] = eff_inst
        if eff_cls:
            student_doc["class_name"] = eff_cls
            student_doc["class_id"] = eff_cls
        if teacher_username:
            student_doc["teacher"] = teacher_username

        existing = db.students_col.find_one({"student_id": student_id}, {"_id": 1})
        if existing:
            db.students_col.update_one({"student_id": student_id}, {"$set": student_doc})
        else:
            db.students_col.insert_one(student_doc)

        if teacher_username:
            db.create_notification(
                teacher_username,
                "New Student Added",
                f"New student {student_name} added to your class {eff_cls}",
                category="roster",
            )

    if pending_user["status"] == "pending":
        db.create_notification(
            username,
            "Account Approved",
            "Your account has been approved",
            category="approval",
        )

    action = "assign-staff-scope" if pending_user["status"] == "approved" else "approve-user"
    db.log_action(session["user"]["username"], "admin", action, target=username)
    return jsonify({"message": f"{username} approved."}), 200

@admin_bp.route("/admin/reject/<username>", methods=["POST"])
@login_required(roles=["admin"])
def reject_pending_user(username):
    db.reject_user(username)
    db.log_action(session["user"]["username"], "admin", "reject-user", target=username)
    return jsonify({"message": f"{username} rejected."}), 200

@admin_bp.route("/admin/teachers", methods=["GET"])
@login_required(roles=["admin"])
def list_teachers():
    institution_id = (request.args.get("institution_id") or "").strip() or None
    teachers = db.list_users_by_role("teacher", institution_id=institution_id)
    return jsonify({"teachers": teachers, "count": len(teachers)}), 200

@admin_bp.route("/admin/analysts", methods=["GET"])
@login_required(roles=["admin"])
def list_analysts():
    institution_id = (request.args.get("institution_id") or "").strip() or None
    analysts = db.list_users_by_role("analyst", institution_id=institution_id)
    return jsonify({"analysts": analysts, "count": len(analysts)}), 200

@admin_bp.route("/admin/users/<username>", methods=["DELETE"])
@login_required(roles=["admin"])
def delete_user_route(username):
    if username == "admin" or username == session["user"]["username"]:
        return jsonify({"error": "Cannot delete the primary admin or currently signed-in account"}), 400
    existing = db.users_col.find_one({"username": username}, {"_id": 0, "role": 1, "full_name": 1, "teacher": 1})
    if not db.delete_user_account(username):
        return jsonify({"error": "User not found"}), 404
    if isinstance(existing, dict) and existing.get("role") == "student" and existing.get("teacher"):
        db.create_notification(
            existing["teacher"],
            "Student Account Removed",
            f"Student {existing.get('full_name') or username} ({username}) was removed by an administrator.",
            category="roster",
        )
    db.log_action(session["user"]["username"], "admin", "delete-user", target=username)
    return jsonify({"message": f"{username} deleted."}), 200

@admin_bp.route("/audit-log", methods=["GET"])
@login_required(roles=["admin"])
def get_audit_log():
    try:
        page = int(request.args.get("page", "1"))
        per_page = int(request.args.get("per_page", "10"))
    except ValueError:
        return jsonify({"error": "page and per_page must be integers"}), 400
    if page < 1 or not 1 <= per_page <= 100:
        return jsonify({"error": "page must be positive and per_page must be between 1 and 100"}), 400

    count = db.count_audit_log()
    return jsonify({
        "log": db.list_audit_log(limit=per_page, offset=(page - 1) * per_page),
        "count": count,
        "page": page,
        "per_page": per_page,
    }), 200

@admin_bp.route("/system/stats", methods=["GET"])
@login_required(roles=["admin"])
def system_stats():
    uptime_seconds = time.time() - stats["start_time"]
    avg_response_ms = (
        (stats["total_duration"] / stats["request_count"]) * 1000
        if stats["request_count"] else 0
    )
    return jsonify({
        "uptime_seconds": round(uptime_seconds, 1),
        "request_count": stats["request_count"],
        "avg_response_ms": round(avg_response_ms, 2),
        "error_count": stats["errors"],
        "student_count": db.students_col.count_documents({}),
        "user_count": db.users_col.count_documents({}),
        "unresolved_alerts": db.alerts_col.count_documents({"resolved": False}),
    }), 200

@admin_bp.route("/admin/stats", methods=["GET"])
@login_required(roles=["admin"])
def admin_stats():
    inst_id = (request.args.get("institution_id") or "").strip() or None
    student_filter = {"$or": [{"institution_id": inst_id}, {"school_id": inst_id}]} if inst_id else None
    summary = db.student_dashboard_summary(filter_query=student_filter)
    teachers = db.list_users_by_role("teacher", institution_id=inst_id)
    analysts = db.list_users_by_role("analyst", institution_id=inst_id)
    total_institutions = 1 if (inst_id and db.get_institution(inst_id)) else (0 if inst_id else db.institutions_col.count_documents({}))
    return jsonify({
        **summary,
        "institution_id": inst_id,
        "total_institutions": total_institutions,
        "total_teachers": len(teachers),
        "total_analysts": len(analysts),
        "unresolved_alerts": db.alerts_col.count_documents({"resolved": False}),
    }), 200

