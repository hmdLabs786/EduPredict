import unittest
from unittest.mock import patch

from bson import ObjectId
from flask import Flask

from blueprints.notifications import notifications_bp
from blueprints.messages import messages_bp


class NotificationsAndMessagingTests(unittest.TestCase):
    def setUp(self):
        app = Flask(__name__)
        app.secret_key = "test-secret"
        app.config["TESTING"] = True
        app.register_blueprint(notifications_bp)
        app.register_blueprint(messages_bp)
        self.client = app.test_client()

    def login_as(self, role, username):
        with self.client.session_transaction() as sess:
            sess["user"] = {"username": username, "role": role}

    @patch("blueprints.notifications.db.mark_all_notifications_read", return_value=3)
    @patch("blueprints.notifications.db.mark_notification_read", return_value=True)
    @patch("blueprints.notifications.db.list_notifications")
    def test_notifications_list_and_mark_read(self, list_notif, mark_read, mark_all):
        list_notif.return_value = ([{"_id": "n1", "title": "Approved", "is_read": False}], 1)
        self.login_as("student", "STU1000")

        res = self.client.get("/api/notifications")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.get_json()["unread_count"], 1)

        nid = str(ObjectId())
        r1 = self.client.patch(f"/api/notifications/{nid}/read")
        self.assertEqual(r1.status_code, 200)
        mark_read.assert_called_once_with(nid, "STU1000")

        r_all = self.client.patch("/api/notifications/read-all")
        self.assertEqual(r_all.status_code, 200)
        self.assertEqual(r_all.get_json()["modified_count"], 3)

    @patch("blueprints.messages.db.create_group")
    def test_teacher_creates_group_and_student_cannot(self, create_grp):
        self.login_as("student", "STU1000")
        denied = self.client.post("/api/groups", json={"name": "Grade 9 Study"})
        self.assertEqual(denied.status_code, 403)

        self.login_as("teacher", "teacher_g9")
        create_grp.return_value = {
            "group_id": "GRP-1234",
            "name": "Grade 9 Study",
            "created_by": "teacher_g9",
            "members": ["teacher_g9", "STU1000"],
            "blocked": False,
        }
        ok = self.client.post("/api/groups", json={"name": "Grade 9 Study", "members": ["STU1000"]})
        self.assertEqual(ok.status_code, 201)
        self.assertEqual(ok.get_json()["group"]["group_id"], "GRP-1234")

    @patch("blueprints.messages.db.send_group_message", return_value="msg-1")
    @patch("blueprints.messages.db.get_group")
    def test_blocked_group_rejects_non_admin_messages(self, get_grp, send_grp):
        get_grp.return_value = {
            "group_id": "GRP-1234",
            "created_by": "teacher_g9",
            "members": ["teacher_g9", "STU1000"],
            "blocked": True,
        }
        self.login_as("student", "STU1000")
        blocked = self.client.post("/api/groups/GRP-1234/messages", json={"text": "Hello"})
        self.assertEqual(blocked.status_code, 403)

        self.login_as("admin", "admin")
        admin_ok = self.client.post("/api/groups/GRP-1234/messages", json={"text": "Admin notice"})
        self.assertEqual(admin_ok.status_code, 201)

    @patch("blueprints.messages.db.log_action")
    @patch("blueprints.messages.db.delete_group", return_value=True)
    @patch("blueprints.messages.db.set_group_blocked", return_value=True)
    @patch("blueprints.messages.db.get_group")
    def test_only_admin_can_block_or_delete_group(self, get_grp, set_blocked, del_grp, log_action):
        get_grp.return_value = {"group_id": "GRP-1234", "blocked": False}
        self.login_as("teacher", "teacher_g9")
        self.assertEqual(self.client.patch("/api/groups/GRP-1234/block").status_code, 403)
        self.assertEqual(self.client.delete("/api/groups/GRP-1234").status_code, 403)

        self.login_as("admin", "admin")
        self.assertEqual(self.client.patch("/api/groups/GRP-1234/block", json={"blocked": True}).status_code, 200)
        self.assertEqual(self.client.delete("/api/groups/GRP-1234").status_code, 200)

    @patch("blueprints.messages.db.delete_message", return_value=True)
    @patch("blueprints.messages.db.messages_col.find_one")
    def test_admin_can_delete_any_message_and_student_only_own(self, find_msg, del_msg):
        mid = str(ObjectId())
        find_msg.return_value = {"_id": ObjectId(mid), "sender": "STU1001", "text": "hi"}

        self.login_as("student", "STU1000")
        self.assertEqual(self.client.delete(f"/api/messages/{mid}").status_code, 403)

        self.login_as("admin", "admin")
        self.assertEqual(self.client.delete(f"/api/messages/{mid}").status_code, 200)


if __name__ == "__main__":
    unittest.main()
