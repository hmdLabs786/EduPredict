import unittest
from unittest.mock import patch, MagicMock

from bson import ObjectId
from flask import Flask
from pymongo.errors import DuplicateKeyError

from blueprints.institutions import institutions_bp
from blueprints.auth import auth_bp
from blueprints.admin import admin_bp
from blueprints.students import students_bp
from blueprints.feedback import feedback_bp


class InstitutionsAndOnboardingTests(unittest.TestCase):
    def setUp(self):
        app = Flask(__name__)
        app.secret_key = "test-secret"
        app.config["TESTING"] = True
        app.register_blueprint(institutions_bp)
        app.register_blueprint(auth_bp)
        app.register_blueprint(admin_bp)
        app.register_blueprint(students_bp)
        app.register_blueprint(feedback_bp)
        self.client = app.test_client()

        from extensions import _rate_limit_hits
        _rate_limit_hits.clear()

    def login_as(self, role, username="admin"):
        with self.client.session_transaction() as sess:
            sess["user"] = {"username": username, "role": role}

    @patch("blueprints.institutions.db.list_institutions")
    def test_public_can_search_institutions(self, list_inst):
        list_inst.return_value = [
            {"institution_id": "INST-101", "name": "Karachi Model Collegiate", "type": "College"}
        ]
        res = self.client.get("/api/institutions?search=Karachi")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.get_json()["count"], 1)
        list_inst.assert_called_once_with(search_query="Karachi")

    @patch("blueprints.institutions.db.log_action")
    @patch("blueprints.institutions.db.create_institution")
    def test_admin_can_create_and_non_admin_is_forbidden(self, create_inst, log_action):
        payload = {
            "institution_id": "INST-201",
            "name": "Beaconhouse",
            "type": "School",
            "city": "Islamabad",
            "classes": ["Grade 8", "Grade 9"],
        }
        self.login_as("teacher", "t1")
        forbidden = self.client.post("/api/institutions", json=payload)
        self.assertEqual(forbidden.status_code, 403)

        self.login_as("admin")
        create_inst.return_value = payload
        created = self.client.post("/api/institutions", json=payload)
        self.assertEqual(created.status_code, 201)
        self.assertEqual(created.get_json()["institution"]["institution_id"], "INST-201")

        create_inst.side_effect = DuplicateKeyError("dup")
        dup = self.client.post("/api/institutions", json=payload)
        self.assertEqual(dup.status_code, 409)

    @patch("blueprints.institutions.db.log_action")
    @patch("blueprints.institutions.db.delete_institution", return_value=True)
    def test_admin_can_delete_institution(self, del_inst, log_action):
        self.login_as("admin")
        res = self.client.delete("/api/institutions/INST-201")
        self.assertEqual(res.status_code, 200)
        del_inst.assert_called_once_with("INST-201")

    @patch("blueprints.auth.db.create_notification")
    @patch("blueprints.auth.db.log_action")
    @patch("blueprints.auth.db.create_user", return_value=("uid-1", None))
    @patch("blueprints.auth.db.students_col.find_one", return_value=None)
    @patch("blueprints.auth.db.users_col.find_one", return_value=None)
    def test_student_registration_binds_institution_and_notifies_admin(
        self, user_find, stu_find, create_user, log_action, create_notif
    ):
        res = self.client.post("/api/auth/register", json={
            "role": "student",
            "student_id": "STU2001",
            "full_name": "Zainab Ali",
            "father_name": "Tariq Ali",
            "email": "zainab@kmc.edu.pk",
            "phone": "+92-300-1112233",
            "age": 15,
            "gender": "Female",
            "institution_id": "INST-101",
            "class_name": "Grade 9",
            "password": "Password123",
        })
        self.assertEqual(res.status_code, 201)
        extra = create_user.call_args.kwargs["extra_fields"]
        self.assertEqual(extra["institution_id"], "INST-101")
        self.assertEqual(extra["class_name"], "Grade 9")
        self.assertEqual(extra["student_id"], "STU2001")
        create_notif.assert_called_once()
        self.assertEqual(create_notif.call_args.args[0], "admin")

    @patch("blueprints.admin.db.log_action")
    @patch("blueprints.admin.db.create_notification")
    @patch("blueprints.admin.db.students_col.insert_one")
    @patch("blueprints.admin.db.students_col.find_one", return_value=None)
    @patch("blueprints.admin.db.find_teacher_for_class", return_value={"username": "teacher_g9"})
    @patch("blueprints.admin.db.approve_user")
    @patch("blueprints.admin.db.users_col.find_one", return_value={
        "username": "STU2001",
        "student_id": "STU2001",
        "full_name": "Zainab Ali",
        "father_name": "Tariq Ali",
        "email": "zainab@kmc.edu.pk",
        "role": "student",
        "status": "pending",
        "institution_id": "INST-101",
        "class_name": "Grade 9",
    })
    def test_approve_student_links_teacher_creates_record_and_notifies_both(
        self, find_user, approve_user, find_teacher, stu_find, stu_insert, create_notif, log_action
    ):
        self.login_as("admin")
        res = self.client.post("/api/admin/approve/STU2001", json={})
        self.assertEqual(res.status_code, 200)
        stu_insert.assert_called_once()
        inserted = stu_insert.call_args.args[0]
        self.assertEqual(inserted["teacher"], "teacher_g9")
        self.assertEqual(inserted["institution_id"], "INST-101")
        self.assertEqual(inserted["class_name"], "Grade 9")
        recipients = [call.args[0] for call in create_notif.call_args_list]
        self.assertEqual(recipients, ["teacher_g9", "STU2001"])

    @patch("blueprints.admin.db.list_users_by_role")
    def test_admin_can_list_teachers_and_analysts(self, list_by_role):
        list_by_role.return_value = [{"username": "t1", "role": "teacher"}]
        self.login_as("admin")
        t_res = self.client.get("/api/admin/teachers?institution_id=INST-101")
        self.assertEqual(t_res.status_code, 200)
        self.assertEqual(t_res.get_json()["count"], 1)
        list_by_role.assert_called_with("teacher", institution_id="INST-101")

        a_res = self.client.get("/api/admin/analysts")
        self.assertEqual(a_res.status_code, 200)
        list_by_role.assert_called_with("analyst", institution_id=None)

    @patch("blueprints.admin.db.log_action")
    @patch("blueprints.admin.db.delete_user_account", return_value=True)
    def test_admin_can_delete_user_but_not_admin(self, del_user, log_action):
        self.login_as("admin")
        bad = self.client.delete("/api/admin/users/admin")
        self.assertEqual(bad.status_code, 400)
        ok = self.client.delete("/api/admin/users/teacher1")
        self.assertEqual(ok.status_code, 200)

    @patch("blueprints.students.db.remove_student_from_class", return_value=True)
    def test_admin_can_remove_student_from_class(self, remove_cls):
        self.login_as("admin")
        res = self.client.patch("/api/students/STU1000/remove-class")
        self.assertEqual(res.status_code, 200)
        remove_cls.assert_called_once_with("STU1000", scope=None)

    @patch("blueprints.feedback.db.delete_feedback", return_value=True)
    @patch("blueprints.feedback.db.update_feedback", return_value=True)
    def test_admin_feedback_patch_and_delete(self, update_fb, delete_fb):
        self.login_as("admin")
        fid = str(ObjectId())
        patch_res = self.client.patch(
            f"/api/feedback/{fid}",
            json={"status": "in_progress", "admin_note": "Investigating"},
        )
        self.assertEqual(patch_res.status_code, 200)
        update_fb.assert_called_once_with(fid, status="in_progress", admin_note="Investigating")

        del_res = self.client.delete(f"/api/feedback/{fid}")
        self.assertEqual(del_res.status_code, 200)
        delete_fb.assert_called_once_with(fid)

    @patch("blueprints.institutions.db.log_action")
    @patch("blueprints.institutions.db.update_institution")
    def test_admin_can_patch_institution(self, update_inst, log_action):
        self.login_as("admin")
        update_inst.return_value = {"institution_id": "INST-101", "name": "Updated KMC"}
        res = self.client.patch("/api/institutions/INST-101", json={"name": "Updated KMC", "city": "Karachi"})
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.get_json()["institution"]["name"], "Updated KMC")
        update_inst.assert_called_once_with("INST-101", {"name": "Updated KMC", "city": "Karachi"})

    @patch("blueprints.students.db.list_students", return_value=[{"student_id": "STU1000"}])
    def test_admin_students_list_supports_institution_id_filter(self, list_stu):
        self.login_as("admin")
        res = self.client.get("/api/students?institution_id=INST-101")
        self.assertEqual(res.status_code, 200)
        list_stu.assert_called_once_with(
            filter_query={"$or": [{"institution_id": "INST-101"}, {"school_id": "INST-101"}]},
            limit=None,
        )

    @patch("blueprints.admin.db.alerts_col.count_documents", return_value=2)
    @patch("blueprints.admin.db.get_institution", return_value={"institution_id": "INST-101"})
    @patch("blueprints.admin.db.list_users_by_role")
    @patch("blueprints.admin.db.student_dashboard_summary", return_value={"total_students": 50, "high_risk_count": 4})
    def test_admin_stats_supports_institution_id_filter(self, summary_fn, list_role, get_inst, alerts_cnt):
        list_role.side_effect = [[{"username": "tch100"}], [{"username": "anl100"}]]
        self.login_as("admin")
        res = self.client.get("/api/admin/stats?institution_id=INST-101")
        self.assertEqual(res.status_code, 200)
        body = res.get_json()
        self.assertEqual(body["total_students"], 50)
        self.assertEqual(body["total_institutions"], 1)
        self.assertEqual(body["total_teachers"], 1)
        self.assertEqual(body["total_analysts"], 1)


if __name__ == "__main__":
    unittest.main()
