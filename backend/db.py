import math
import numbers
import os
import secrets
import hashlib
import hmac
from datetime import datetime, timedelta, timezone
from cryptography.fernet import Fernet, InvalidToken
from pymongo import MongoClient, UpdateOne
from pymongo.errors import BulkWriteError, DuplicateKeyError
from werkzeug.security import generate_password_hash, check_password_hash
from password_policy import validate_password
MONGO_URI = os.environ.get("MONGO_URI", "mongodb://localhost:27017/")
DB_NAME = os.environ.get("MONGO_DB_NAME", "edupredict")
client = MongoClient(MONGO_URI)
db = client[DB_NAME]
users_col = db["users"]
students_col = db["students"]
predictions_col = db["predictions"]
alerts_col = db["alerts"]
feedback_col = db["feedback"]
audit_col = db["audit_log"]
goals_col = db["goals"]
messages_col = db["messages"]
institutions_col = db["institutions"]
notifications_col = db["notifications"]
chat_groups_col = db["chat_groups"]

_ENCRYPTED_PREFIX = "enc:v1:"

def _secret_cipher():
    key = os.environ.get("APP_ENCRYPTION_KEY")
    if not key:
        raise RuntimeError(
            "APP_ENCRYPTION_KEY must be configured with a persistent Fernet key "
            "to store or read encrypted authentication secrets"
        )
    try:
        return Fernet(key.encode("ascii"))
    except (ValueError, UnicodeEncodeError) as error:
        raise RuntimeError("APP_ENCRYPTION_KEY must be a valid Fernet key") from error

def _encrypt_sensitive(value):
    if value is None:
        return None
    encrypted = _secret_cipher().encrypt(value.encode("utf-8")).decode("ascii")
    return _ENCRYPTED_PREFIX + encrypted

def _decrypt_sensitive(value):
    if value is None:
        return None
    if not value.startswith(_ENCRYPTED_PREFIX):
        return value
    try:
        encrypted = value[len(_ENCRYPTED_PREFIX):].encode("ascii")
        return _secret_cipher().decrypt(encrypted).decode("utf-8")
    except (InvalidToken, UnicodeEncodeError, UnicodeDecodeError) as error:
        raise RuntimeError("Unable to decrypt an authentication secret") from error

ROLES_REQUIRING_APPROVAL = {"teacher", "analyst", "student"}

STUDENT_FIELDS = {
    "student_id": str,
    "full_name": str,
    "father_name": str,
    "age": numbers.Real,
    "gender": str,
    "phone": str,
    "attendance_rate": numbers.Real,
    "avg_test_score": numbers.Real,
    "assignments_submitted_pct": numbers.Real,
    "family_income_level": str,
    "parental_education": str,
    "study_hours_per_week": numbers.Real,
    "extracurricular": str,
    "previous_semester_gpa": numbers.Real,
    "lms_login_frequency_per_week": numbers.Real,
    "dropout_risk": numbers.Real,
    "email": str,
    "student_email": str,
    "contact_email": str,
    "school_id": str,
    "class_id": str,
    "institution_id": str,
    "class_name": str,
    "teacher": str,
}

def init_indexes():
    users_col.create_index("username", unique=True)
    students_col.create_index("student_id", unique=True)
    audit_col.create_index("created_at")
    goals_col.create_index("student_id", unique=True)
    messages_col.create_index([("participants", 1), ("created_at", 1)])
    messages_col.create_index([("group_id", 1), ("created_at", 1)])
    institutions_col.create_index("institution_id", unique=True)
    notifications_col.create_index([("recipient_username", 1), ("created_at", -1)])
    chat_groups_col.create_index("group_id", unique=True)

def migrate_legacy_defaults():
    users_col.update_many(
        {"status": {"$exists": False}},
        {"$set": {"status": "approved", "approved": True}},
    )
    users_col.update_many(
        {"status": "approved", "approved": {"$exists": False}},
        {"$set": {"approved": True}},
    )
    admin_res = users_col.update_one(
        {"username": "admin"},
        {"$set": {"role": "admin", "status": "approved", "approved": True}},
    )
    if admin_res.matched_count == 0:
        users_col.insert_one({
            "username": "admin",
            "password_hash": generate_password_hash("admin123"),
            "role": "admin",
            "full_name": "System Administrator",
            "email": "admin@edupredict.edu",
            "status": "approved",
            "approved": True,
            "notification_prefs": {"email_alerts": True, "in_app_alerts": True},
            "totp_enabled": False,
            "created_at": datetime.now(timezone.utc),
        })
    students_col.update_many(
        {"school_id": {"$exists": False}},
        {"$set": {"school_id": "main-campus"}},
    )
    students_col.update_many(
        {"class_id": {"$exists": False}},
        {"$set": {"class_id": "general"}},
    )
    _migrate_legacy_auth_secrets()

def _migrate_legacy_auth_secrets():
    projection = {"totp_secret": 1, "reset_token": 1, "reset_token_hash": 1}
    for user in users_col.find({}, projection):
        updates = {}
        totp_secret = user.get("totp_secret")
        if totp_secret and not totp_secret.startswith(_ENCRYPTED_PREFIX):
            updates["totp_secret"] = _encrypt_sensitive(totp_secret)

        reset_token = user.get("reset_token")
        if reset_token and not reset_token.startswith(_ENCRYPTED_PREFIX):
            updates["reset_token"] = _encrypt_sensitive(reset_token)
            updates["reset_token_hash"] = hashlib.sha256(
                reset_token.encode("utf-8")
            ).hexdigest()

        if updates:
            users_col.update_one({"_id": user["_id"]}, {"$set": updates})

def create_user(username, password, role, full_name="", email="", extra_fields=None):
    password_error = validate_password(password)
    if password_error:
        return None, password_error
    if users_col.find_one({"username": username}):
        return None, "Username already exists"
    status = "pending" if role in ROLES_REQUIRING_APPROVAL else "approved"
    doc = {
        "username": username,
        "password_hash": generate_password_hash(password),
        "role": role,
        "full_name": full_name,
        "email": email,
        "status": status,
        "approved": status == "approved",
        "notification_prefs": {"email_alerts": True, "in_app_alerts": True},
        "totp_enabled": False,
        "created_at": datetime.now(timezone.utc),
    }
    if extra_fields:
        for k, v in extra_fields.items():
            if v is not None and k not in doc:
                doc[k] = v
    result = users_col.insert_one(doc)
    return str(result.inserted_id), None

def verify_user(username, password):
    """
    Step 1 of login: checks username/password only. Returns a dict
    with pending_2fa=True if the account has TOTP enabled (the caller
    must then call verify_totp_code before considering the user
    logged in) - see /api/auth/login and /api/auth/login/verify-2fa.
    """
    identifier = (username or "").strip()
    if not identifier:
        return None
    import re
    ci_pattern = f"^{re.escape(identifier)}$"
    user = users_col.find_one({
        "$or": [
            {"username": identifier},
            {"username": {"$regex": ci_pattern, "$options": "i"}},
            {"student_id": {"$regex": ci_pattern, "$options": "i"}},
            {"staff_id": {"$regex": ci_pattern, "$options": "i"}},
            {"full_name": {"$regex": ci_pattern, "$options": "i"}},
        ]
    })
    if not user:
        return None
    if not check_password_hash(user["password_hash"], password):
        return None
    if user.get("status") == "pending" or user.get("approved") is False:
        return {"pending_approval": True}
    return {
        "id": str(user["_id"]),
        "username": user["username"],
        "role": user["role"],
        "full_name": user.get("full_name", ""),
        "student_id": user.get("student_id"),
        "staff_id": user.get("staff_id"),
        "school_id": user.get("school_id") or user.get("institution_id"),
        "class_id": user.get("class_id") or user.get("class_name"),
        "institution_id": user.get("institution_id") or user.get("school_id"),
        "class_name": user.get("class_name") or user.get("class_id"),
        "approved": user.get("approved", True),
        "totp_enabled": user.get("totp_enabled", False),
    }

def list_pending_users():
    unassigned_staff = [
        {
            "status": "approved",
            "role": "teacher",
            "$or": [
                {"school_id": {"$in": [None, ""]}},
                {"class_id": {"$in": [None, ""]}},
            ],
        },
        {
            "status": "approved",
            "role": "analyst",
            "school_id": {"$in": [None, ""]},
        },
    ]
    items = list(users_col.find(
        {"$or": [{"status": "pending"}, *unassigned_staff]},
        {"password_hash": 0, "totp_secret": 0, "reset_token": 0, "reset_token_hash": 0},
    ))
    for it in items:
        it["_id"] = str(it["_id"])
        if it.get("status") == "approved":
            it["needs_scope_assignment"] = True
    return items

def approve_user(username, school_id=None, class_id=None, institution_id=None, class_name=None):
    fields = {"status": "approved", "approved": True}
    eff_inst = institution_id or school_id
    eff_class = class_name or class_id
    if eff_inst is not None:
        fields["school_id"] = eff_inst
        fields["institution_id"] = eff_inst
    if eff_class is not None:
        fields["class_id"] = eff_class
        fields["class_name"] = eff_class
    users_col.update_one({"username": username}, {"$set": fields})

def reject_user(username):
    users_col.delete_one({"username": username, "status": "pending"})

def list_users_by_role(role, institution_id=None):
    query = {"role": role, "status": "approved"}
    if institution_id:
        query["$or"] = [{"institution_id": institution_id}, {"school_id": institution_id}]
    projection = {
        "password_hash": 0,
        "totp_secret": 0,
        "reset_token": 0,
        "reset_token_hash": 0,
        "reset_token_expires": 0,
    }
    items = list(users_col.find(query, projection).sort("created_at", -1))
    for it in items:
        it["_id"] = str(it["_id"])
    return items

def delete_user_account(username):
    result = users_col.delete_one({"username": username})
    return result.deleted_count > 0

def find_teacher_for_class(institution_id, class_name):
    if not institution_id or not class_name:
        return None
    return users_col.find_one(
        {
            "role": "teacher",
            "status": "approved",
            "$and": [
                {"$or": [{"institution_id": institution_id}, {"school_id": institution_id}]},
                {"$or": [{"class_name": class_name}, {"class_id": class_name}]},
            ],
        },
        {"password_hash": 0, "totp_secret": 0, "reset_token": 0, "reset_token_hash": 0},
    )

def remove_student_from_class(student_id, scope=None):
    query = {"student_id": student_id}
    if scope:
        query.update(scope)
    result = students_col.update_one(
        query,
        {"$set": {"class_name": None, "class_id": None, "teacher": None}},
    )
    if result.matched_count:
        return True
    if scope and students_col.find_one({"student_id": student_id}, {"_id": 1}):
        raise PermissionError("Student is outside your assigned class or school")
    return False

def student_scope_for_user(username, role):
    if role == "admin":
        return {}

    user = users_col.find_one(
        {"username": username},
        {"_id": 0, "role": 1, "school_id": 1, "class_id": 1},
    )
    if not user or user.get("role") != role:
        return None

    school_id = user.get("school_id")
    if not isinstance(school_id, str) or not school_id.strip():
        return None
    scope = {"school_id": school_id}
    if role == "teacher":
        class_id = user.get("class_id")
        if not isinstance(class_id, str) or not class_id.strip():
            return None
        scope["class_id"] = class_id
    elif role != "analyst":
        return None
    return scope

def validate_student(student_doc):
    if not isinstance(student_doc, dict):
        raise ValueError("Student record must be an object")

    unknown_fields = set(student_doc) - STUDENT_FIELDS.keys()
    if unknown_fields:
        fields = ", ".join(sorted(unknown_fields, key=str))
        raise ValueError(f"Unsupported student field(s): {fields}")

    student_id = student_doc.get("student_id")
    if not isinstance(student_id, str) or not student_id.strip():
        raise ValueError("student_id must be a non-empty string")

    for field, value in student_doc.items():
        if value is None:
            continue
        expected_type = STUDENT_FIELDS[field]
        if expected_type is numbers.Real:
            try:
                is_finite = math.isfinite(value)
            except (OverflowError, TypeError):
                is_finite = False
            if isinstance(value, bool) or not isinstance(value, numbers.Real) or not is_finite:
                raise ValueError(f"{field} must be a finite number")
        elif not isinstance(value, expected_type):
            raise ValueError(f"{field} must be a string")

def upsert_student(student_doc, scope=None):
    validate_student(student_doc)

    student_id = student_doc["student_id"]
    query = {"student_id": student_id}
    if scope:
        query.update(scope)
    try:
        students_col.update_one(query, {"$set": student_doc}, upsert=True)
    except DuplicateKeyError as error:
        if scope:
            raise PermissionError("Student is outside your assigned class or school") from error
        raise

def bulk_upsert_students(student_docs, scope=None):
    for student_doc in student_docs:
        validate_student(student_doc)

    inserted = 0
    errors = []
    for batch_start in range(0, len(student_docs), 1000):
        batch = student_docs[batch_start:batch_start + 1000]
        operations = []
        for student_doc in batch:
            query = {"student_id": student_doc["student_id"]}
            if scope:
                query.update(scope)
            operations.append(UpdateOne(
                query,
                {"$set": student_doc},
                upsert=True,
            ))

        try:
            result = students_col.bulk_write(operations, ordered=False)
        except BulkWriteError as error:
            details = error.details or {}
            write_errors = details.get("writeErrors", [])
            scoped_duplicate_errors = [
                write_error for write_error in write_errors
                if scope and write_error.get("code") == 11000
            ]
            if (
                not scope
                or len(scoped_duplicate_errors) != len(write_errors)
                or details.get("writeConcernErrors")
            ):
                raise

            inserted += details.get("nMatched", 0) + details.get("nUpserted", 0)
            errors.extend(
                (
                    batch_start + write_error["index"],
                    "Student is outside your assigned class or school",
                )
                for write_error in scoped_duplicate_errors
            )
        else:
            inserted += result.matched_count + result.upserted_count

    return inserted, errors

def get_student(student_id, scope=None):
    import re
    query = {"student_id": student_id}
    if scope:
        query.update(scope)
    student = students_col.find_one(query, {"_id": 0})
    if not student and isinstance(student_id, str) and student_id.strip():
        ci_query = {"student_id": {"$regex": f"^{re.escape(student_id.strip())}$", "$options": "i"}}
        if scope:
            ci_query.update(scope)
        student = students_col.find_one(ci_query, {"_id": 0})
    return student

def enrich_student_profile(student):
    if not student:
        return None
    enriched = dict(student)
    inst_id = enriched.get("institution_id") or enriched.get("school_id")
    if inst_id:
        enriched.setdefault("institution_id", inst_id)
        inst = get_institution(inst_id)
        if inst:
            enriched["institution_name"] = inst.get("name", inst_id)
    cls_name = enriched.get("class_name") or enriched.get("class_id")
    if cls_name:
        enriched.setdefault("class_name", cls_name)
    teacher_username = enriched.get("teacher") or enriched.get("teacher_username")
    teacher_doc = None
    if teacher_username:
        teacher_doc = users_col.find_one(
            {"username": teacher_username},
            {"_id": 0, "username": 1, "full_name": 1},
        )
    elif inst_id and cls_name:
        teacher_doc = find_teacher_for_class(inst_id, cls_name)
    if teacher_doc:
        enriched["teacher"] = teacher_doc.get("username")
        enriched["teacher_name"] = teacher_doc.get("full_name") or teacher_doc.get("username")
    return enriched

def delete_student(student_id, scope=None):
    query = {"student_id": student_id}
    if scope:
        query.update(scope)
    result = students_col.delete_one(query)
    if result.deleted_count:
        return {
            "predictions": predictions_col.delete_many({"student_id": student_id}).deleted_count,
            "alerts": alerts_col.delete_many({"student_id": student_id}).deleted_count,
            "goals": goals_col.delete_many({"student_id": student_id}).deleted_count,
        }
    if scope and students_col.find_one({"student_id": student_id}, {"_id": 1}):
        raise PermissionError("Student is outside your assigned class or school")
    return False

def roster_email(student_record):
    """Email on file for a roster row, if the institution stored one."""
    if not student_record:
        return ""
    for key in ("email", "student_email", "contact_email"):
        val = str(student_record.get(key) or "").strip()
        if val:
            return val.lower()
    return ""

def list_students(filter_query=None, limit=10):
    filter_query = filter_query or {}
    cursor = students_col.find(filter_query, {"_id": 0})
    if filter_query and (limit is None or limit == 0):
        return list(cursor)
    if filter_query:
        return list(cursor)
    if limit is None or limit == 0:
        return list(cursor)
    return list(cursor.limit(limit))

def student_dashboard_summary(filter_query=None):
    pipeline = []
    if filter_query:
        pipeline.append({"$match": filter_query})
    pipeline.extend([
        {"$group": {
            "_id": None,
            "total": {"$sum": 1},
            "high_risk": {
                "$sum": {"$cond": [{"$eq": ["$dropout_risk", 1]}, 1, 0]}
            },
            "attendance_sum": {"$sum": {"$ifNull": ["$attendance_rate", 0]}},
            "score_sum": {"$sum": {"$ifNull": ["$avg_test_score", 0]}},
            "attendance_under_40": {
                "$sum": {"$cond": [{"$lt": [{"$ifNull": ["$attendance_rate", 0]}, 40]}, 1, 0]}
            },
            "attendance_40_60": {
                "$sum": {"$cond": [
                    {"$and": [
                        {"$gte": [{"$ifNull": ["$attendance_rate", 0]}, 40]},
                        {"$lt": [{"$ifNull": ["$attendance_rate", 0]}, 60]},
                    ]},
                    1,
                    0,
                ]}
            },
            "attendance_60_80": {
                "$sum": {"$cond": [
                    {"$and": [
                        {"$gte": [{"$ifNull": ["$attendance_rate", 0]}, 60]},
                        {"$lt": [{"$ifNull": ["$attendance_rate", 0]}, 80]},
                    ]},
                    1,
                    0,
                ]}
            },
            "attendance_80_plus": {
                "$sum": {"$cond": [{"$gte": [{"$ifNull": ["$attendance_rate", 0]}, 80]}, 1, 0]}
            },
        }},
        {"$project": {
            "_id": 0,
            "total_students": "$total",
            "high_risk_count": "$high_risk",
            "safe_count": {"$subtract": ["$total", "$high_risk"]},
            "avg_attendance": {
                "$round": [{"$divide": ["$attendance_sum", "$total"]}, 2]
            },
            "avg_score": {
                "$round": [{"$divide": ["$score_sum", "$total"]}, 2]
            },
            "attendance_under_40": 1,
            "attendance_40_60": 1,
            "attendance_60_80": 1,
            "attendance_80_plus": 1,
        }},
    ])
    return next(iter(students_col.aggregate(pipeline)), {
        "total_students": 0,
        "high_risk_count": 0,
        "safe_count": 0,
        "avg_attendance": 0,
        "avg_score": 0,
        "attendance_under_40": 0,
        "attendance_40_60": 0,
        "attendance_60_80": 0,
        "attendance_80_plus": 0,
    })

def student_feature_correlations(feature_fields):
    group = {"_id": None, "total": {"$sum": 1}}
    for field in feature_fields:
        if field == "dropout_risk":
            continue
        valid_pair = {
            "$and": [{"$isNumber": f"${field}"}, {"$isNumber": "$dropout_risk"}]
        }

        def sum_for(expression):
            return {"$sum": {"$cond": [valid_pair, expression, 0]}}

        group[f"{field}_count"] = sum_for(1)
        group[f"{field}_x"] = sum_for(f"${field}")
        group[f"{field}_y"] = sum_for("$dropout_risk")
        group[f"{field}_xx"] = sum_for({"$multiply": [f"${field}", f"${field}"]})
        group[f"{field}_yy"] = sum_for({"$multiply": ["$dropout_risk", "$dropout_risk"]})
        group[f"{field}_xy"] = sum_for({"$multiply": [f"${field}", "$dropout_risk"]})

    correlations = {}
    for field in feature_fields:
        if field == "dropout_risk":
            continue
        count = "$" + field + "_count"
        x = "$" + field + "_x"
        y = "$" + field + "_y"
        xx = "$" + field + "_xx"
        yy = "$" + field + "_yy"
        xy = "$" + field + "_xy"
        x_variance = {"$subtract": [
            {"$multiply": ["$$n", "$$xx"]},
            {"$multiply": ["$$x", "$$x"]},
        ]}
        y_variance = {"$subtract": [
            {"$multiply": ["$$n", "$$yy"]},
            {"$multiply": ["$$y", "$$y"]},
        ]}
        denominator = {"$sqrt": {"$multiply": ["$$x_variance", "$$y_variance"]}}
        numerator = {"$subtract": [
            {"$multiply": ["$$n", "$$xy"]},
            {"$multiply": ["$$x", "$$y"]},
        ]}
        correlations[field] = {
            "count": count,
            "value": {
                "$let": {
                    "vars": {
                        "n": count,
                        "x": x,
                        "y": y,
                        "xx": xx,
                        "yy": yy,
                        "xy": xy,
                    },
                    "in": {
                        "$let": {
                            "vars": {
                                "x_variance": x_variance,
                                "y_variance": y_variance,
                            },
                            "in": {
                                "$cond": [
                                    {"$and": [
                                        {"$gte": ["$$n", 2]},
                                        {"$gt": [
                                            {"$multiply": [
                                                "$$x_variance",
                                                "$$y_variance",
                                            ]},
                                            0,
                                        ]},
                                    ]},
                                    {"$round": [
                                        {"$divide": [numerator, denominator]},
                                        4,
                                    ]},
                                    None,
                                ]
                            },
                        }
                    },
                }
            },
        }

    pipeline = [
        {"$group": group},
        {"$project": {
            "_id": 0,
            "total": 1,
            "correlations": correlations,
        }},
    ]
    result = next(iter(students_col.aggregate(pipeline)), None)
    if not result or result["total"] < 2:
        return {}
    return {
        field: stats["value"]
        for field, stats in result["correlations"].items()
        if stats["count"] > 0
    }

def student_risk_trend(bucket_size=100, filter_query=None):
    pipeline = []
    if filter_query:
        pipeline.append({"$match": filter_query})
    pipeline.extend([
        {"$setWindowFields": {
            "sortBy": {"_id": 1},
            "output": {"row_number": {"$documentNumber": {}}},
        }},
        {"$addFields": {
            "bucket": {"$floor": {
                "$divide": [{"$subtract": ["$row_number", 1]}, bucket_size]
            }}
        }},
        {"$group": {
            "_id": "$bucket",
            "count": {"$sum": 1},
            "risk_sum": {
                "$sum": {"$cond": [{"$isNumber": "$dropout_risk"}, "$dropout_risk", 0]}
            },
            "risk_count": {
                "$sum": {"$cond": [{"$isNumber": "$dropout_risk"}, 1, 0]}
            },
        }},
        {"$sort": {"_id": 1}},
        {"$project": {
            "_id": 0,
            "cohort": {"$concat": [
                {"$toString": {"$multiply": ["$_id", bucket_size]}},
                "-",
                {"$toString": {
                    "$add": [{"$multiply": ["$_id", bucket_size]}, "$count"]
                }},
            ]},
            "high_risk_rate": {
                "$cond": [
                    {"$gt": ["$risk_count", 0]},
                    {"$round": [{"$divide": ["$risk_sum", "$risk_count"]}, 4]},
                    None,
                ]
            },
        }},
    ])
    return list(students_col.aggregate(pipeline))

def compare_student_cohorts(filter_a, filter_b):
    def summary_pipeline(filter_query):
        return [
            {"$match": filter_query},
            {"$group": {
                "_id": None,
                "count": {"$sum": 1},
                "high_risk": {
                    "$sum": {"$cond": [{"$eq": ["$dropout_risk", 1]}, 1, 0]}
                },
                "attendance_sum": {
                    "$sum": {"$ifNull": ["$attendance_rate", 0]}
                },
                "score_sum": {"$sum": {"$ifNull": ["$avg_test_score", 0]}},
                "gpa_sum": {
                    "$sum": {"$ifNull": ["$previous_semester_gpa", 0]}
                },
            }},
            {"$project": {
                "_id": 0,
                "count": 1,
                "avg_attendance": {
                    "$round": [{"$divide": ["$attendance_sum", "$count"]}, 2]
                },
                "avg_score": {
                    "$round": [{"$divide": ["$score_sum", "$count"]}, 2]
                },
                "avg_gpa": {
                    "$round": [{"$divide": ["$gpa_sum", "$count"]}, 2]
                },
                "high_risk_pct": {
                    "$round": [{
                        "$multiply": [
                            {"$divide": ["$high_risk", "$count"]},
                            100,
                        ]
                    }, 1]
                },
            }},
        ]

    result = next(iter(students_col.aggregate([{
        "$facet": {
            "group_a": summary_pipeline(filter_a),
            "group_b": summary_pipeline(filter_b),
        }
    }])), {})

    def cohort_value(key):
        return (result.get(key) or [{"count": 0}])[0]

    return {"group_a": cohort_value("group_a"), "group_b": cohort_value("group_b")}

def save_prediction(student_id, risk_label, risk_probability, features_used):
    predictions_col.insert_one({
        "student_id": student_id,
        "risk_label": risk_label,
        "risk_probability": risk_probability,
        "features_used": features_used,
        "predicted_at": datetime.now(timezone.utc),
    })

def create_alert(student_id, message, severity="high"):
    alerts_col.insert_one({
        "student_id": student_id,
        "message": message,
        "severity": severity,
        "created_at": datetime.now(timezone.utc),
        "resolved": False,
    })

def has_unresolved_alert(student_id):
    return alerts_col.find_one({"student_id": student_id, "resolved": False}) is not None

def list_alerts(resolved=False, limit=100):
    alerts = list(alerts_col.find({"resolved": resolved}).limit(limit))
    for alert in alerts:
        alert["id"] = str(alert.pop("_id"))
    return alerts

def resolve_alert(alert_id):
    from bson import ObjectId
    if not ObjectId.is_valid(alert_id):
        return False
    result = alerts_col.update_one(
        {"_id": ObjectId(alert_id)},
        {"$set": {"resolved": True}},
    )
    return result.matched_count > 0

def create_feedback(username, role, category, message):
    doc = {
        "username": username,
        "role": role,
        "category": category,
        "message": message,
        "status": "open",
        "created_at": datetime.now(timezone.utc),
    }
    result = feedback_col.insert_one(doc)
    return str(result.inserted_id)

def list_feedback(status=None, limit=100):
    query = {"status": status} if status else {}
    items = list(feedback_col.find(query).sort("created_at", -1).limit(limit))
    for it in items:
        it["_id"] = str(it["_id"])
    return items

def resolve_feedback(feedback_id):
    from bson import ObjectId
    result = feedback_col.update_one(
        {"_id": ObjectId(feedback_id)}, {"$set": {"status": "resolved"}}
    )
    return result.matched_count > 0

def update_feedback(feedback_id, status=None, admin_note=None):
    from bson import ObjectId
    updates = {"updated_at": datetime.now(timezone.utc)}
    if status is not None:
        updates["status"] = status
    if admin_note is not None:
        updates["admin_note"] = admin_note
    result = feedback_col.update_one({"_id": ObjectId(feedback_id)}, {"$set": updates})
    return result.matched_count > 0

def delete_feedback(feedback_id):
    from bson import ObjectId
    result = feedback_col.delete_one({"_id": ObjectId(feedback_id)})
    return result.deleted_count > 0

def set_totp_secret(username, secret):
    """Stores a pending TOTP secret encrypted and only when none is configured."""
    result = users_col.update_one(
        {
            "username": username,
            "totp_enabled": {"$ne": True},
            "totp_secret": {"$in": [None, ""]},
        },
        {"$set": {
            "totp_secret": _encrypt_sensitive(secret),
            "totp_enabled": False,
        }},
    )
    return result.matched_count > 0

def confirm_totp(username):
    users_col.update_one({"username": username}, {"$set": {"totp_enabled": True}})

def disable_totp(username):
    users_col.update_one({"username": username}, {"$set": {"totp_enabled": False, "totp_secret": None}})

def get_totp_secret(username):
    user = users_col.find_one({"username": username}, {"totp_secret": 1})
    if not user:
        return None
    secret = user.get("totp_secret")
    if secret and not secret.startswith(_ENCRYPTED_PREFIX):
        users_col.update_one(
            {"_id": user["_id"], "totp_secret": secret},
            {"$set": {"totp_secret": _encrypt_sensitive(secret)}},
        )
    return _decrypt_sensitive(secret)

def create_reset_token(username):
    if not users_col.find_one({"username": username}):
        return None
    token = secrets.token_urlsafe(32)
    users_col.update_one(
        {"username": username},
        {"$set": {
            "reset_token": _encrypt_sensitive(token),
            "reset_token_hash": hashlib.sha256(token.encode("utf-8")).hexdigest(),
            "reset_token_expires": datetime.now(timezone.utc) + timedelta(minutes=30),
        }},
    )
    return token

def reset_password_with_token(token, new_password):
    if not isinstance(token, str) or validate_password(new_password):
        return False
    token_hash = hashlib.sha256(token.encode("utf-8")).hexdigest()
    user = users_col.find_one({
        "$or": [
            {"reset_token_hash": token_hash},
            {"reset_token": token},
        ],
    })
    now = datetime.now(timezone.utc)
    expires_at = user.get("reset_token_expires") if user else None
    if expires_at is not None and expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if not user or not expires_at or expires_at < now:
        return False
    stored_token_hash = user.get("reset_token_hash")
    has_matching_hash = (
        isinstance(stored_token_hash, str)
        and hmac.compare_digest(stored_token_hash, token_hash)
    )
    token_query = (
        {"reset_token_hash": token_hash}
        if has_matching_hash
        else {"reset_token": token}
    )
    result = users_col.update_one(
        {
            "_id": user["_id"],
            **token_query,
            "reset_token_expires": {"$gte": now},
        },
        {
            "$set": {"password_hash": generate_password_hash(new_password)},
            "$unset": {
                "reset_token": "",
                "reset_token_hash": "",
                "reset_token_expires": "",
            },
        },
    )
    return result.modified_count == 1

def set_user_password(username, new_password):
    if validate_password(new_password):
        return False
    result = users_col.update_one(
        {"username": username},
        {"$set": {"password_hash": generate_password_hash(new_password)}},
    )
    return result.matched_count == 1

def get_notification_prefs(username):
    user = users_col.find_one({"username": username})
    return (user or {}).get("notification_prefs", {"email_alerts": True, "in_app_alerts": True})

def update_notification_prefs(username, prefs):
    users_col.update_one({"username": username}, {"$set": {"notification_prefs": prefs}})

def get_user_email_and_prefs(username):
    """Used when deciding whether to send an email for an alert."""
    user = users_col.find_one({"username": username})
    if not user:
        return None, {}
    return user.get("email") or None, user.get("notification_prefs", {})

def list_alert_recipient_emails():
    """Admin/Teacher emails who have opted in to email alerts."""
    users = users_col.find({
        "role": {"$in": ["admin", "teacher"]},
        "notification_prefs.email_alerts": True,
        "email": {"$nin": [None, ""]},
    })
    return [u["email"] for u in users]

def log_action(actor_username, actor_role, action, target="", details=""):
    audit_col.insert_one({
        "actor_username": actor_username,
        "actor_role": actor_role,
        "action": action,
        "target": target,
        "details": details,
        "created_at": datetime.now(timezone.utc),
    })

def list_audit_log(limit=10, offset=0):
    items = list(
        audit_col.find({}, {"_id": 0})
        .sort("created_at", -1)
        .skip(offset)
        .limit(limit)
    )
    return items

def count_audit_log():
    return audit_col.count_documents({})

def set_goal(student_id, goal_type, target_value):
    goals_col.update_one(
        {"student_id": student_id},
        {"$set": {"student_id": student_id, "goal_type": goal_type, "target_value": target_value, "updated_at": datetime.now(timezone.utc)}},
        upsert=True,
    )

def get_goal(student_id):
    return goals_col.find_one({"student_id": student_id}, {"_id": 0})

def create_institution(institution_id, name, inst_type, city="", address="", contact_email="", classes=None):
    doc = {
        "institution_id": institution_id,
        "name": name,
        "type": inst_type,
        "city": city,
        "address": address,
        "contact_email": contact_email,
        "classes": classes or [],
        "created_at": datetime.now(timezone.utc),
    }
    institutions_col.insert_one(doc)
    doc.pop("_id", None)
    return doc

def get_institution(institution_id):
    return institutions_col.find_one({"institution_id": institution_id}, {"_id": 0})

def list_institutions(search_query=""):
    query = {}
    if search_query:
        import re
        safe = re.escape(search_query[:100])
        query = {"$or": [
            {"institution_id": {"$regex": safe, "$options": "i"}},
            {"name": {"$regex": safe, "$options": "i"}},
        ]}
    return list(institutions_col.find(query, {"_id": 0}).sort("institution_id", 1))

def update_institution(institution_id, updates):
    allowed = {"name", "type", "city", "address", "contact_email", "classes"}
    clean = {k: v for k, v in updates.items() if k in allowed}
    if not clean:
        return get_institution(institution_id)
    clean["updated_at"] = datetime.now(timezone.utc)
    result = institutions_col.update_one({"institution_id": institution_id}, {"$set": clean})
    if result.matched_count == 0:
        return None
    return get_institution(institution_id)

def delete_institution(institution_id):
    result = institutions_col.delete_one({"institution_id": institution_id})
    return result.deleted_count > 0

def create_notification(recipient_username, title, message, category="general"):
    now = datetime.now(timezone.utc)
    cutoff = now - timedelta(seconds=60)
    existing = notifications_col.find_one(
        {
            "recipient_username": recipient_username,
            "title": title,
            "message": message,
            "created_at": {"$gte": cutoff},
        },
        {"_id": 1},
    )
    if existing:
        return str(existing["_id"])
    doc = {
        "recipient_username": recipient_username,
        "title": title,
        "message": message,
        "category": category,
        "is_read": False,
        "created_at": now,
    }
    result = notifications_col.insert_one(doc)
    return str(result.inserted_id)

def search_chat_users(query, current_username, role, institution_id=None, limit=20):
    import re
    conditions = [
        {"username": {"$ne": current_username}},
        {"$or": [{"status": "approved"}, {"approved": True}]},
        {"approved": {"$ne": False}},
        {"status": {"$nin": ["pending", "rejected"]}},
    ]
    if role == "admin":
        if institution_id:
            conditions.append({"$or": [{"institution_id": institution_id}, {"school_id": institution_id}]})
    else:
        inst_filter = [{"role": "admin"}]
        if institution_id:
            inst_filter.append({"$or": [{"institution_id": institution_id}, {"school_id": institution_id}]})
        conditions.append({"$or": inst_filter})

    q = (query or "").strip()
    if q:
        safe = re.escape(q[:100])
        conditions.append({"$or": [
            {"full_name": {"$regex": safe, "$options": "i"}},
            {"username": {"$regex": safe, "$options": "i"}},
            {"student_id": {"$regex": safe, "$options": "i"}},
            {"staff_id": {"$regex": safe, "$options": "i"}},
            {"email": {"$regex": safe, "$options": "i"}},
            {"role": {"$regex": safe, "$options": "i"}},
        ]})

    projection = {
        "_id": 0,
        "username": 1,
        "full_name": 1,
        "role": 1,
        "student_id": 1,
        "staff_id": 1,
        "email": 1,
        "class_name": 1,
        "class_id": 1,
        "institution_id": 1,
        "school_id": 1,
    }
    items = list(users_col.find({"$and": conditions}, projection).sort("full_name", 1).limit(limit))
    for it in items:
        it["institution_id"] = it.get("institution_id") or it.get("school_id")
        it["class_name"] = it.get("class_name") or it.get("class_id")
    return items

def list_notifications(recipient_username, limit=50):
    items = list(
        notifications_col.find({"recipient_username": recipient_username})
        .sort("created_at", -1)
        .limit(limit)
    )
    for it in items:
        it["_id"] = str(it["_id"])
    unread_count = notifications_col.count_documents({
        "recipient_username": recipient_username,
        "is_read": False,
    })
    return items, unread_count

def mark_notification_read(notification_id, recipient_username):
    from bson import ObjectId
    result = notifications_col.update_one(
        {"_id": ObjectId(notification_id), "recipient_username": recipient_username},
        {"$set": {"is_read": True}},
    )
    return result.matched_count > 0

def mark_all_notifications_read(recipient_username):
    result = notifications_col.update_many(
        {"recipient_username": recipient_username, "is_read": False},
        {"$set": {"is_read": True}},
    )
    return result.modified_count

def send_message(sender, recipient, sender_role, text):
    participants = sorted([sender, recipient])
    result = messages_col.insert_one({
        "participants": participants,
        "sender": sender,
        "sender_role": sender_role,
        "recipient": recipient,
        "text": text,
        "read": False,
        "created_at": datetime.now(timezone.utc),
    })
    return str(result.inserted_id)

def list_conversation(user_a, user_b, limit=100):
    participants = sorted([user_a, user_b])
    items = list(
        messages_col.find({"participants": participants, "group_id": {"$exists": False}})
        .sort("created_at", 1)
        .limit(limit)
    )
    for it in items:
        it["_id"] = str(it["_id"])
    return items

def list_conversations_for(username, limit=50):
    """Returns the most recent direct message with each person this user has messaged."""
    items = list(
        messages_col.find({"participants": username, "group_id": {"$exists": False}})
        .sort("created_at", -1)
        .limit(limit)
    )
    seen = {}
    for m in items:
        m["_id"] = str(m["_id"])
        other = m["recipient"] if m["sender"] == username else m["sender"]
        if other not in seen:
            seen[other] = m
    return list(seen.values())

def list_all_direct_conversations(limit=100, institution_id=None):
    """Admin view: most recent message for every direct conversation pair."""
    query = {"group_id": {"$exists": False}}
    if institution_id:
        inst_users = [
            u["username"]
            for u in users_col.find(
                {"$or": [{"institution_id": institution_id}, {"school_id": institution_id}]},
                {"_id": 0, "username": 1},
            )
        ]
        if not inst_users:
            return []
        query["participants"] = {"$in": inst_users}
    items = list(
        messages_col.find(query)
        .sort("created_at", -1)
        .limit(limit * 3)
    )
    seen = {}
    for m in items:
        m["_id"] = str(m["_id"])
        key = tuple(m.get("participants") or sorted([m.get("sender", ""), m.get("recipient", "")]))
        if key not in seen:
            seen[key] = m
            if len(seen) >= limit:
                break
    return list(seen.values())

def create_group(name, created_by, institution_id="", class_name="", members=None, group_id=None):
    gid = group_id or f"GRP-{secrets.token_hex(4).upper()}"
    unique_members = list(dict.fromkeys([created_by, *(members or [])]))
    doc = {
        "group_id": gid,
        "name": name,
        "institution_id": institution_id,
        "class_name": class_name,
        "created_by": created_by,
        "members": unique_members,
        "blocked": False,
        "created_at": datetime.now(timezone.utc),
    }
    chat_groups_col.insert_one(doc)
    doc.pop("_id", None)
    return doc

def get_group(group_id):
    return chat_groups_col.find_one({"group_id": group_id}, {"_id": 0})

def list_groups_for(username, role, institution_id=None):
    if role == "admin":
        query = {"institution_id": institution_id} if institution_id else {}
    else:
        query = {"$or": [{"members": username}, {"created_by": username}]}
    return list(chat_groups_col.find(query, {"_id": 0}).sort("created_at", -1))

def update_group_members(group_id, add=None, remove=None, members=None):
    group = get_group(group_id)
    if not group:
        return None
    if members is not None:
        new_members = list(dict.fromkeys(members))
    else:
        current = list(group.get("members", []))
        for u in (add or []):
            if u not in current:
                current.append(u)
        remove_set = set(remove or [])
        new_members = [u for u in current if u not in remove_set or u == group["created_by"]]
    chat_groups_col.update_one({"group_id": group_id}, {"$set": {"members": new_members}})
    group["members"] = new_members
    return group

def set_group_blocked(group_id, blocked):
    result = chat_groups_col.update_one({"group_id": group_id}, {"$set": {"blocked": bool(blocked)}})
    return result.matched_count > 0

def delete_group(group_id):
    result = chat_groups_col.delete_one({"group_id": group_id})
    if result.deleted_count:
        messages_col.delete_many({"group_id": group_id})
        return True
    return False

def send_group_message(group_id, sender, sender_role, text):
    result = messages_col.insert_one({
        "group_id": group_id,
        "sender": sender,
        "sender_role": sender_role,
        "text": text,
        "created_at": datetime.now(timezone.utc),
    })
    return str(result.inserted_id)

def list_group_messages(group_id, limit=100):
    items = list(messages_col.find({"group_id": group_id}).sort("created_at", 1).limit(limit))
    for it in items:
        it["_id"] = str(it["_id"])
    return items

def delete_message(message_id):
    from bson import ObjectId
    result = messages_col.delete_one({"_id": ObjectId(message_id)})
    return result.deleted_count > 0

