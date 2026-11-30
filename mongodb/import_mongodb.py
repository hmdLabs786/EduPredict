#!/usr/bin/env python3
"""
Python (PyMongo) importer for EduPredict MongoDB collections.

Usage:
  python3 mongodb/import_mongodb.py --uri "mongodb://localhost:27017" --db edupredict
"""

from __future__ import annotations

import argparse
import json
from datetime import datetime, timezone
from pathlib import Path
import sys

PROJECT_ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = PROJECT_ROOT / "data"
PROCESSED_DIR = DATA_DIR / "processed"


def load_json(path: Path) -> list[dict]:
    if not path.exists():
        print(f"[WARN] Missing {path}")
        return []
    with path.open("r", encoding="utf-8") as f:
        return json.load(f)


def main() -> None:
    parser = argparse.ArgumentParser(description="Import EduPredict JSON datasets into MongoDB")
    parser.add_argument("--uri", default="mongodb://localhost:27017", help="MongoDB connection URI")
    parser.add_argument("--db", default="edupredict", help="Target MongoDB database name")
    args = parser.parse_args()

    try:
        from pymongo import MongoClient
    except ImportError:
        print("[ERROR] pymongo is not installed. Install via: pip install pymongo", file=sys.stderr)
        sys.exit(1)

    client = MongoClient(args.uri, serverSelectionTimeoutMS=5000)
    db = client[args.db]

    collections = {
        "students": load_json(DATA_DIR / "students.json"),
        "courses": load_json(DATA_DIR / "courses.json"),
        "attendance": load_json(DATA_DIR / "attendance.json"),
        "lms_activity": load_json(DATA_DIR / "lms_activity.json"),
        "predictions": load_json(PROCESSED_DIR / "student_predictions.json"),
    }

    for name, docs in collections.items():
        if not docs:
            continue
        db[name].delete_many({})
        db[name].insert_many(docs)
        print(f"[IMPORTED] {name}: {len(docs)} documents")

    now_iso = datetime.now(timezone.utc).isoformat()
    users = [
        {"user_id": "USR001", "email": "admin@edupredict.edu", "full_name": "Dr. Elena Vance", "role": "admin", "department": None, "is_active": True},
        {"user_id": "USR002", "email": "advisor.cs@edupredict.edu", "full_name": "Marcus Chen", "role": "advisor", "department": "Computer Science", "is_active": True},
        {"user_id": "USR003", "email": "advisor.ds@edupredict.edu", "full_name": "Priya Nair", "role": "advisor", "department": "Data Science", "is_active": True},
        {"user_id": "USR004", "email": "faculty.cs@edupredict.edu", "full_name": "Prof. Alan Brooks", "role": "faculty", "department": "Computer Science", "is_active": True},
        {"user_id": "USR005", "email": "stu0001@edupredict.edu", "full_name": "Ethan Williams", "role": "student", "department": "Computer Science", "is_active": True},
    ]
    db["users"].delete_many({})
    db["users"].insert_many(users)
    print(f"[IMPORTED] users: {len(users)} documents")

    preds = collections["predictions"]
    high_risk = [p for p in preds if p.get("risk_tier") == "High" or p.get("is_anomaly") == 1][:25]
    alerts = [
        {
            "alert_id": f"ALT{i+1:04d}",
            "student_id": p["student_id"],
            "severity": "critical" if p.get("risk_score", 0) >= 80 else "high",
            "reason": "Anomalous engagement drop" if p.get("is_anomaly") else "High dropout risk score",
            "status": "open",
            "created_at": now_iso,
        }
        for i, p in enumerate(high_risk)
    ]
    if alerts:
        db["alerts"].delete_many({})
        db["alerts"].insert_many(alerts)
        print(f"[IMPORTED] alerts: {len(alerts)} documents")

    tickets = [
        {
            "ticket_id": "TKT0001",
            "student_id": alerts[0]["student_id"] if alerts else "STU0012",
            "assigned_advisor": "USR002",
            "category": "attendance",
            "priority": "high",
            "status": "in_progress",
            "notes": "Initial outreach scheduled with student.",
            "created_at": now_iso,
        }
    ]
    db["support_tickets"].delete_many({})
    db["support_tickets"].insert_many(tickets)
    print(f"[IMPORTED] support_tickets: {len(tickets)} documents")


if __name__ == "__main__":
    main()
