from flask import Blueprint, jsonify, session
from bson import ObjectId
import db
from extensions import login_required

notifications_bp = Blueprint("notifications", __name__, url_prefix="/api/notifications")


@notifications_bp.route("", methods=["GET"])
@login_required()
def get_notifications():
    username = session["user"]["username"]
    items, unread_count = db.list_notifications(username)
    return jsonify({
        "notifications": items,
        "unread_count": unread_count,
        "count": len(items),
    }), 200


@notifications_bp.route("/<notification_id>/read", methods=["PATCH"])
@login_required()
def mark_read(notification_id):
    if not ObjectId.is_valid(notification_id):
        return jsonify({"error": "Invalid notification id"}), 400
    username = session["user"]["username"]
    if not db.mark_notification_read(notification_id, username):
        return jsonify({"error": "Notification not found"}), 404
    return jsonify({"message": "Marked as read"}), 200


@notifications_bp.route("/read-all", methods=["PATCH"])
@login_required()
def mark_all_read():
    username = session["user"]["username"]
    modified = db.mark_all_notifications_read(username)
    return jsonify({
        "message": "All notifications marked as read",
        "modified_count": modified,
    }), 200
