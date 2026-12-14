from flask import Blueprint, request, jsonify, session
from bson import ObjectId
import db
from extensions import login_required

messages_bp = Blueprint("messages", __name__, url_prefix="/api")

@messages_bp.route("/messages/conversations", methods=["GET"])
@login_required(roles=["admin", "teacher", "student", "analyst"])
def get_conversations():
    user = session["user"]
    if user["role"] == "admin":
        inst_id = (request.args.get("institution_id") or "").strip() or None
        conversations = db.list_all_direct_conversations(institution_id=inst_id)
    else:
        conversations = db.list_conversations_for(user["username"])
    return jsonify({"conversations": conversations}), 200

@messages_bp.route("/messages/users", methods=["GET"])
@login_required(roles=["admin", "teacher", "student", "analyst"])
def search_users():
    user = session["user"]
    q = (request.args.get("q") or request.args.get("search") or "").strip()
    if user["role"] == "admin":
        inst_id = (request.args.get("institution_id") or "").strip() or None
    else:
        inst_id = (user.get("institution_id") or user.get("school_id") or "").strip() or None
    users = db.search_chat_users(q, user["username"], user["role"], institution_id=inst_id)
    return jsonify({"users": users, "count": len(users)}), 200

@messages_bp.route("/messages/<other_user>", methods=["GET"])
@login_required(roles=["admin", "teacher", "student", "analyst"])
def get_conversation(other_user):
    user = session["user"]
    user_a = request.args.get("user_a") if user["role"] == "admin" else None
    target_a = user_a or user["username"]
    return jsonify({"messages": db.list_conversation(target_a, other_user)}), 200

@messages_bp.route("/messages", methods=["POST"])
@login_required(roles=["admin", "teacher", "student", "analyst"])
def post_message():
    user = session["user"]
    data = request.get_json(force=True)
    group_id = data.get("group_id")
    recipient = data.get("recipient")
    text = (data.get("text") or "").strip()

    if not text:
        return jsonify({"error": "text is required"}), 400

    if group_id:
        return _send_to_group(user, group_id, text)

    if not recipient:
        return jsonify({"error": "recipient or group_id is required"}), 400

    recipient_user = db.users_col.find_one({"username": recipient}, {"_id": 0, "role": 1})
    if not recipient_user:
        return jsonify({"error": "Recipient not found"}), 404

    if user["role"] == "teacher" and recipient_user.get("role") == "student":
        scope = db.student_scope_for_user(user["username"], user["role"])
        if not scope or not db.get_student(recipient, scope=scope):
            return jsonify({"error": "Teachers may only message students in their assigned class"}), 403

    msg_id = db.send_message(user["username"], recipient, user["role"], text[:2000])
    return jsonify({"message": "Sent", "message_id": msg_id}), 201

@messages_bp.route("/messages/<message_id>", methods=["DELETE"])
@login_required(roles=["admin", "teacher", "student", "analyst"])
def delete_message_route(message_id):
    if not ObjectId.is_valid(message_id):
        return jsonify({"error": "Invalid message id"}), 400

    msg = db.messages_col.find_one({"_id": ObjectId(message_id)})
    if not msg:
        return jsonify({"error": "Message not found"}), 404

    user = session["user"]
    role = user["role"]
    username = user["username"]

    if role == "admin":
        pass
    elif role == "teacher":
        group_id = msg.get("group_id")
        if group_id:
            group = db.get_group(group_id)
            if not group or (group.get("created_by") != username and username not in group.get("members", [])):
                return jsonify({"error": "Forbidden: you cannot delete messages in this group"}), 403
        elif msg.get("sender") != username:
            return jsonify({"error": "Forbidden: you can only delete your own messages"}), 403
    elif msg.get("sender") != username:
        return jsonify({"error": "Forbidden: you can only delete your own messages"}), 403

    db.delete_message(message_id)
    return jsonify({"message": "Message deleted"}), 200

def _send_to_group(user, group_id, text):
    group = db.get_group(group_id)
    if not group:
        return jsonify({"error": "Group not found"}), 404

    role = user["role"]
    username = user["username"]
    if group.get("blocked") and role != "admin":
        return jsonify({"error": "This group has been blocked by an administrator"}), 403
    if role != "admin" and username not in group.get("members", []):
        return jsonify({"error": "You are not a member of this group"}), 403

    msg_id = db.send_group_message(group_id, username, role, text[:2000])
    return jsonify({"message": "Sent", "message_id": msg_id}), 201

@messages_bp.route("/groups", methods=["GET"])
@login_required(roles=["admin", "teacher", "student", "analyst"])
def list_groups():
    user = session["user"]
    inst_id = (request.args.get("institution_id") or "").strip() or None
    groups = db.list_groups_for(user["username"], user["role"], institution_id=inst_id)
    return jsonify({"groups": groups, "count": len(groups)}), 200

@messages_bp.route("/groups", methods=["POST"])
@login_required(roles=["admin", "teacher"])
def create_group_route():
    user = session["user"]
    data = request.get_json(force=True)
    name = (data.get("name") or "").strip()
    if not name:
        return jsonify({"error": "Group name is required"}), 400

    institution_id = (data.get("institution_id") or user.get("institution_id") or user.get("school_id") or "").strip()
    class_name = (data.get("class_name") or user.get("class_name") or user.get("class_id") or "").strip()
    members = data.get("members") or []
    if not isinstance(members, list) or not all(isinstance(m, str) for m in members):
        return jsonify({"error": "members must be a list of usernames"}), 400

    group = db.create_group(
        name=name,
        created_by=user["username"],
        institution_id=institution_id,
        class_name=class_name,
        members=[m.strip() for m in members if m.strip()],
        group_id=(data.get("group_id") or "").strip() or None,
    )
    return jsonify({"message": "Group created", "group": group}), 201

@messages_bp.route("/groups/<group_id>/messages", methods=["GET"])
@login_required(roles=["admin", "teacher", "student", "analyst"])
def get_group_messages(group_id):
    group = db.get_group(group_id)
    if not group:
        return jsonify({"error": "Group not found"}), 404
    user = session["user"]
    if user["role"] != "admin" and user["username"] not in group.get("members", []):
        return jsonify({"error": "You are not a member of this group"}), 403
    messages = db.list_group_messages(group_id)
    return jsonify({"messages": messages, "group": group}), 200

@messages_bp.route("/groups/<group_id>/messages", methods=["POST"])
@login_required(roles=["admin", "teacher", "student", "analyst"])
def post_group_message(group_id):
    user = session["user"]
    data = request.get_json(force=True)
    text = (data.get("text") or "").strip()
    if not text:
        return jsonify({"error": "text is required"}), 400
    return _send_to_group(user, group_id, text)

@messages_bp.route("/groups/<group_id>/members", methods=["PATCH"])
@login_required(roles=["admin", "teacher"])
def update_group_members_route(group_id):
    group = db.get_group(group_id)
    if not group:
        return jsonify({"error": "Group not found"}), 404

    user = session["user"]
    if user["role"] == "teacher":
        if group.get("created_by") != user["username"]:
            return jsonify({"error": "Teachers can only manage members in their own groups"}), 403
        if group.get("blocked"):
            return jsonify({"error": "This group is locked by an administrator"}), 403

    data = request.get_json(force=True)
    add = data.get("add")
    remove = data.get("remove")
    members = data.get("members")
    updated = db.update_group_members(group_id, add=add, remove=remove, members=members)
    return jsonify({"message": "Group members updated", "group": updated}), 200

@messages_bp.route("/groups/<group_id>/block", methods=["PATCH"])
@login_required(roles=["admin"])
def block_group_route(group_id):
    group = db.get_group(group_id)
    if not group:
        return jsonify({"error": "Group not found"}), 404
    data = request.get_json(silent=True) or {}
    blocked = data["blocked"] if "blocked" in data else not group.get("blocked", False)
    db.set_group_blocked(group_id, blocked)
    db.log_action(session["user"]["username"], "admin", "block-group" if blocked else "unblock-group", target=group_id)
    return jsonify({
        "message": "Group blocked" if blocked else "Group unblocked",
        "blocked": bool(blocked),
    }), 200

@messages_bp.route("/groups/<group_id>", methods=["DELETE"])
@login_required(roles=["admin"])
def delete_group_route(group_id):
    if not db.delete_group(group_id):
        return jsonify({"error": "Group not found"}), 404
    db.log_action(session["user"]["username"], "admin", "delete-group", target=group_id)
    return jsonify({"message": "Group deleted"}), 200
