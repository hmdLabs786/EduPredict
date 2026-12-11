"""Seed a clean, full multi-institution demo dataset into MongoDB (`edupredict`).

Seeds:
  - 2 institutions (INST-101: Karachi Model Collegiate, INST-102: Apex Science Academy)
  - 1 admin (admin / admin123)
  - 10 approved teachers (TCH100..TCH109 / teacher123)
  - 3 approved analysts (ANL100..ANL102 / analyst123)
  - 100 students (STU1000..STU1099 / student123) split 50/50 across INST-101 and INST-102

Usage:
  .venv/bin/python ml/seed_full_demo.py
"""
import csv
import os
from datetime import datetime, timezone
from pymongo import MongoClient
from werkzeug.security import generate_password_hash

MONGO_URI = os.environ.get("MONGO_URI", "mongodb://localhost:27017/")
DB_NAME = os.environ.get("MONGO_DB_NAME", "edupredict")

INSTITUTIONS = [
    {
        "institution_id": "INST-101",
        "name": "Karachi Model Collegiate",
        "type": "College",
        "city": "Karachi",
        "address": "Block 6, PECHS, Karachi",
        "contact_email": "info@kmc.edu.pk",
        "classes": ["Grade 8", "Grade 9", "Grade 10"],
    },
    {
        "institution_id": "INST-102",
        "name": "Apex Science Academy",
        "type": "School",
        "city": "Karachi",
        "address": "Gulshan-e-Iqbal, Block 13-D, Karachi",
        "contact_email": "admin@apexacademy.edu.pk",
        "classes": ["Grade 8", "Grade 9", "Grade 10"],
    },
]

TEACHERS = [
    ("TCH100", "Sadia Siddiqui", "sadia.siddiqui@kmc.edu.pk", "INST-101", "Grade 8"),
    ("TCH101", "Kamran Qureshi", "kamran.qureshi@kmc.edu.pk", "INST-101", "Grade 9"),
    ("TCH102", "Nadia Farooq", "nadia.farooq@kmc.edu.pk", "INST-101", "Grade 10"),
    ("TCH103", "Imran Malik", "imran.malik@kmc.edu.pk", "INST-101", "Grade 8"),
    ("TCH104", "Farah Jabeen", "farah.jabeen@kmc.edu.pk", "INST-101", "Grade 9"),
    ("TCH105", "Tariq Mahmood", "tariq.mahmood@apexacademy.edu.pk", "INST-102", "Grade 8"),
    ("TCH106", "Ayesha Rehman", "ayesha.rehman@apexacademy.edu.pk", "INST-102", "Grade 9"),
    ("TCH107", "Bilal Ahmed", "bilal.ahmed@apexacademy.edu.pk", "INST-102", "Grade 10"),
    ("TCH108", "Hina Raza", "hina.raza@apexacademy.edu.pk", "INST-102", "Grade 8"),
    ("TCH109", "Usman Tariq", "usman.tariq@apexacademy.edu.pk", "INST-102", "Grade 10"),
]

ANALYSTS = [
    ("ANL100", "Saad Hussain", "saad.hussain@kmc.edu.pk", "INST-101"),
    ("ANL101", "Mariam Zahid", "mariam.zahid@kmc.edu.pk", "INST-101"),
    ("ANL102", "Faisal Karim", "faisal.karim@apexacademy.edu.pk", "INST-102"),
]

INT_FIELDS = {"age", "lms_login_frequency_per_week", "dropout_risk"}
FLOAT_FIELDS = {
    "attendance_rate",
    "avg_test_score",
    "assignments_submitted_pct",
    "study_hours_per_week",
    "previous_semester_gpa",
}


def main():
    now = datetime.now(timezone.utc)
    client = MongoClient(MONGO_URI)
    database = client[DB_NAME]

    institutions_col = database["institutions"]
    users_col = database["users"]
    students_col = database["students"]

    institutions_col.create_index("institution_id", unique=True)
    users_col.create_index("username", unique=True)
    students_col.create_index("student_id", unique=True)

    # Clear target collections for a clean deterministic re-seed
    institutions_col.delete_many({})
    users_col.delete_many({})
    students_col.delete_many({})

    # 1. Seed 2 institutions
    inst_docs = [{**inst, "created_at": now} for inst in INSTITUTIONS]
    institutions_col.insert_many(inst_docs)

    # Pre-compute hashes once per role password for fast seeding
    admin_hash = generate_password_hash("admin123")
    teacher_hash = generate_password_hash("teacher123")
    analyst_hash = generate_password_hash("analyst123")
    student_hash = generate_password_hash("student123")

    user_docs = [
        {
            "username": "admin",
            "password_hash": admin_hash,
            "role": "admin",
            "full_name": "System Administrator",
            "email": "admin@edupredict.edu",
            "status": "approved",
            "approved": True,
            "notification_prefs": {"email_alerts": True, "in_app_alerts": True},
            "totp_enabled": False,
            "created_at": now,
        }
    ]

    # Map (institution_id, class_name) -> primary teacher username
    class_teacher_map = {}
    for staff_id, full_name, email, inst_id, cls_name in TEACHERS:
        uname = staff_id.lower()
        class_teacher_map.setdefault((inst_id, cls_name), uname)
        user_docs.append({
            "username": uname,
            "staff_id": staff_id,
            "password_hash": teacher_hash,
            "role": "teacher",
            "full_name": full_name,
            "email": email,
            "institution_id": inst_id,
            "school_id": inst_id,
            "class_name": cls_name,
            "class_id": cls_name,
            "status": "approved",
            "approved": True,
            "notification_prefs": {"email_alerts": True, "in_app_alerts": True},
            "totp_enabled": False,
            "created_at": now,
        })

    for staff_id, full_name, email, inst_id in ANALYSTS:
        uname = staff_id.lower()
        user_docs.append({
            "username": uname,
            "staff_id": staff_id,
            "password_hash": analyst_hash,
            "role": "analyst",
            "full_name": full_name,
            "email": email,
            "institution_id": inst_id,
            "school_id": inst_id,
            "status": "approved",
            "approved": True,
            "notification_prefs": {"email_alerts": True, "in_app_alerts": True},
            "totp_enabled": False,
            "created_at": now,
        })

    # 2. Load 100 students from data/students_100.csv and split 50/50
    csv_path = os.path.join(
        os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
        "data",
        "students_100.csv",
    )
    student_docs = []
    with open(csv_path, "r", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for idx, row in enumerate(reader):
            doc = {}
            for key, val in row.items():
                if key in INT_FIELDS:
                    doc[key] = int(val)
                elif key in FLOAT_FIELDS:
                    doc[key] = float(val)
                else:
                    doc[key] = val

            inst_id = "INST-101" if idx < 50 else "INST-102"
            cls_name = doc.get("class_name") or "Grade 9"
            teacher_uname = class_teacher_map.get((inst_id, cls_name))

            doc["institution_id"] = inst_id
            doc["school_id"] = inst_id
            doc["class_name"] = cls_name
            doc["class_id"] = cls_name
            if teacher_uname:
                doc["teacher"] = teacher_uname
                doc["teacher_username"] = teacher_uname
            student_docs.append(doc)

            stu_id = doc["student_id"]
            user_docs.append({
                "username": stu_id.lower(),
                "student_id": stu_id,
                "password_hash": student_hash,
                "role": "student",
                "full_name": doc.get("full_name", ""),
                "father_name": doc.get("father_name", ""),
                "email": doc.get("email", ""),
                "phone": doc.get("phone", ""),
                "age": doc.get("age"),
                "gender": doc.get("gender", ""),
                "institution_id": inst_id,
                "school_id": inst_id,
                "class_name": cls_name,
                "class_id": cls_name,
                "teacher": teacher_uname,
                "status": "approved",
                "approved": True,
                "notification_prefs": {"email_alerts": True, "in_app_alerts": True},
                "totp_enabled": False,
                "created_at": now,
            })

    students_col.insert_many(student_docs)
    users_col.insert_many(user_docs)

    print(f"Institutions: {institutions_col.count_documents({})}")
    print(f"Users total:  {users_col.count_documents({})}")
    for role in ("admin", "teacher", "analyst", "student"):
        print(f"  - {role}: {users_col.count_documents({'role': role})}")
    print(f"Students:     {students_col.count_documents({})}")
    for inst_id in ("INST-101", "INST-102"):
        print(f"  - {inst_id}: {students_col.count_documents({'institution_id': inst_id})}")


if __name__ == "__main__":
    main()
