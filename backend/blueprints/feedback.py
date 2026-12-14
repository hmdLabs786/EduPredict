from flask import Blueprint, request, jsonify, session
from bson import ObjectId
import db
from extensions import login_required

feedback_bp = Blueprint("feedback", __name__, url_prefix="/api/feedback")


@feedback_bp.route("", methods=["POST"])
@login_required()
def submit_feedback():
    data = request.get_json(force=True)
    message = data.get("message", "").strip()
    category = data.get("category", "feedback")
    if not message:
        return jsonify({"error": "message is required"}), 400
    user = session["user"]
    feedback_id = db.create_feedback(user["username"], user["role"], category, message)
    return jsonify({"message": "Feedback submitted", "feedback_id": feedback_id}), 201


@feedback_bp.route("", methods=["GET"])
@login_required(roles=["admin"])
def list_feedback():
    status = request.args.get("status")
    items = db.list_feedback(status=status)
    return jsonify({"feedback": items, "count": len(items)}), 200


@feedback_bp.route("/<feedback_id>/resolve", methods=["POST"])
@login_required(roles=["admin"])
def resolve_feedback_route(feedback_id):
    if not ObjectId.is_valid(feedback_id):
        return jsonify({"error": "Invalid feedback id"}), 400
    existing = db.feedback_col.find_one({"_id": ObjectId(feedback_id)})
    if not db.resolve_feedback(feedback_id):
        return jsonify({"error": "Feedback not found"}), 404
    if isinstance(existing, dict) and existing.get("username"):
        subject = (existing.get("category") or "Feedback").replace("_", " ").title()
        db.create_notification(
            existing["username"],
            "Help Request Updated",
            f"Your Help Request '{subject}' was marked Resolved.",
            category="feedback",
        )
    return jsonify({"message": "Marked resolved"}), 200


@feedback_bp.route("/<feedback_id>", methods=["PATCH"])
@login_required(roles=["admin"])
def update_feedback_route(feedback_id):
    if not ObjectId.is_valid(feedback_id):
        return jsonify({"error": "Invalid feedback id"}), 400
    data = request.get_json(force=True)
    status = data.get("status")
    admin_note = data.get("admin_note") if "admin_note" in data else data.get("reply")
    if status is not None and status not in ("open", "in_progress", "resolved"):
        return jsonify({"error": "status must be open, in_progress, or resolved"}), 400
    if status is None and admin_note is None:
        return jsonify({"error": "Provide status or admin_note to update"}), 400
    existing = db.feedback_col.find_one({"_id": ObjectId(feedback_id)})
    if isinstance(existing, dict) and existing.get("status") == "resolved" and status is not None and status != "resolved":
        return jsonify({"error": "Resolved feedback status cannot be changed"}), 400
    if not db.update_feedback(feedback_id, status=status, admin_note=admin_note):
        return jsonify({"error": "Feedback not found"}), 404
    if isinstance(existing, dict) and existing.get("username"):
        subject = (existing.get("category") or "Feedback").replace("_", " ").title()
        if status == "resolved":
            msg = f"Your Help Request '{subject}' was marked Resolved"
        elif status == "in_progress":
            msg = f"Your Help Request '{subject}' is now In Progress"
        else:
            msg = f"Admin replied to your Help Request '{subject}'"
        if admin_note:
            msg += f": {admin_note}"
        db.create_notification(
            existing["username"],
            "Help Request Updated",
            msg,
            category="feedback",
        )
    return jsonify({"message": "Feedback updated"}), 200


@feedback_bp.route("/<feedback_id>", methods=["DELETE"])
@login_required(roles=["admin"])
def delete_feedback_route(feedback_id):
    if not ObjectId.is_valid(feedback_id):
        return jsonify({"error": "Invalid feedback id"}), 400
    if not db.delete_feedback(feedback_id):
        return jsonify({"error": "Feedback not found"}), 404
    return jsonify({"message": "Feedback deleted"}), 200

