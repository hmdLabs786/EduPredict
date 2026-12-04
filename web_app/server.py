#!/usr/bin/env python3
"""
EduPredict - Lightweight Web Portal & REST API Server.

Designed for Linux Mint (low RAM/CPU footprint) using Python's built-in
ThreadingHTTPServer with zero external dependencies.
Reads /data and /data/processed datasets (with optional MongoDB support
if pymongo + MongoDB service are running, falling back to local JSON/CSV).
"""

from __future__ import annotations

import csv
import json
import mimetypes
import os
import subprocess
import sys
from datetime import datetime, timezone
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any
from urllib.parse import parse_qs, urlparse

WEB_APP_DIR = Path(__file__).resolve().parent
STATIC_DIR = WEB_APP_DIR / "static"
PROJECT_ROOT = WEB_APP_DIR.parent
DATA_DIR = PROJECT_ROOT / "data"
PROCESSED_DIR = DATA_DIR / "processed"
HADOOP_DIR = PROJECT_ROOT / "hadoop_impala"
STATE_FILE = WEB_APP_DIR / "local_state.json"
FLAGS_FILE = WEB_APP_DIR / "feature_flags.json"

HOST = os.environ.get("EDUPREDICT_HOST", "127.0.0.1")
PORT = int(os.environ.get("EDUPREDICT_PORT", "8080"))
MONGO_URI = os.environ.get("EDUPREDICT_MONGO_URI", "mongodb://localhost:27017")
MONGO_DB = os.environ.get("EDUPREDICT_MONGO_DB", "edupredict")

DEMO_USERS: dict[str, dict[str, Any]] = {
    "admin": {
        "user_id": "USR001",
        "email": "admin@edupredict.edu",
        "full_name": "Dr. Elena Vance",
        "role": "admin",
        "department": "All Departments",
    },
    "teacher": {
        "user_id": "USR004",
        "email": "faculty.cs@edupredict.edu",
        "full_name": "Prof. Alan Brooks",
        "role": "teacher",
        "department": "Computer Science",
    },
    "student": {
        "user_id": "USR005",
        "email": "stu0001@edupredict.edu",
        "full_name": "Ethan Williams",
        "role": "student",
        "student_id": "STU0001",
        "department": "Computer Science",
    },
    "analyst": {
        "user_id": "USR006",
        "email": "analyst@edupredict.edu",
        "full_name": "Priya Nair",
        "role": "analyst",
        "department": "Institutional Research",
    },
}


class DataStore:
    """Loads EduPredict datasets with optional MongoDB & local JSON persistence."""

    def __init__(self) -> None:
        self.mongo_client: Any = None
        self.mongo_db: Any = None
        self.flags: dict[str, bool] = self._load_flags()
        self.source_mode = "local_json_csv"
        self.students: list[dict[str, Any]] = []
        self.predictions: list[dict[str, Any]] = []
        self.courses: list[dict[str, Any]] = []
        self.attendance: list[dict[str, Any]] = []
        self.lms: dict[str, dict[str, Any]] = {}
        self.model_metrics: dict[str, Any] = {}
        self.state: dict[str, Any] = {}
        self.reload()

    def _load_flags(self) -> dict[str, bool]:
        defaults = {
            "live_mongodb_sync": True,
            "ml_explanations": True,
            "course_demand_forecasting": True,
            "hdfs_stream_simulation": True,
        }
        loaded = self._read_json(FLAGS_FILE, {})
        if isinstance(loaded, dict):
            defaults.update({k: bool(v) for k, v in loaded.items()})
        return defaults

    def _save_flags(self) -> None:
        with FLAGS_FILE.open("w", encoding="utf-8") as f:
            json.dump(self.flags, f, indent=2)

    def _connect_mongo(self) -> Any:
        try:
            from pymongo import MongoClient
            client = MongoClient(MONGO_URI, serverSelectionTimeoutMS=800)
            client.admin.command("ping")
            self.mongo_client = client
            return client[MONGO_DB]
        except Exception:
            self.mongo_client = None
            return None

    def _check_mongo_live(self) -> bool:
        """Actively ping MongoDB so start/stop changes are detected live."""
        if not self.flags.get("live_mongodb_sync", True):
            self.mongo_db = None
            self.source_mode = "local_json_csv"
            return False
        if self.mongo_client is not None:
            try:
                self.mongo_client.admin.command("ping")
                self.mongo_db = self.mongo_client[MONGO_DB]
                self.source_mode = "mongodb"
                return True
            except Exception:
                self.mongo_client = None
                self.mongo_db = None
        self.mongo_db = self._connect_mongo()
        self.source_mode = "mongodb" if self.mongo_db is not None else "local_json_csv"
        return self.mongo_db is not None

    def _read_csv(self, path: Path) -> list[dict[str, str]]:
        if not path.exists():
            return []
        with path.open("r", encoding="utf-8", newline="") as f:
            return list(csv.DictReader(f))

    def _read_json(self, path: Path, default: Any) -> Any:
        if not path.exists():
            return default
        with path.open("r", encoding="utf-8") as f:
            return json.load(f)

    def _save_state(self) -> None:
        with STATE_FILE.open("w", encoding="utf-8") as f:
            json.dump(self.state, f, indent=2)

    def reload(self, reset_alerts: bool = False) -> None:
        # Actively check live MongoDB connectivity on every reload
        self._check_mongo_live()

        # Load baseline from local files
        self.students = self._read_csv(DATA_DIR / "students.csv")
        self.predictions = self._read_json(PROCESSED_DIR / "student_predictions.json", [])
        self.courses = self._read_json(PROCESSED_DIR / "course_demand_forecast.json", [])
        self.attendance = self._read_csv(DATA_DIR / "attendance.csv")
        self.lms = {r["student_id"]: r for r in self._read_csv(DATA_DIR / "lms_activity.csv")}
        self.model_metrics = self._read_json(PROCESSED_DIR / "model_metrics.json", {})

        # If MongoDB is connected and seeded, override datasets directly from collections
        if self.mongo_db is not None:
            try:
                db_preds = list(self.mongo_db.predictions.find({}, {"_id": 0}))
                if db_preds:
                    self.predictions = db_preds
                db_students = list(self.mongo_db.students.find({}, {"_id": 0}))
                if db_students:
                    self.students = db_students
                db_courses = list(self.mongo_db.courses.find({}, {"_id": 0}))
                if db_courses:
                    forecast_by_id = {c["course_id"]: c for c in self.courses if "course_id" in c}
                    merged_courses = []
                    for c in db_courses:
                        fc = forecast_by_id.get(c.get("course_id"), {})
                        merged = {**fc, **c}
                        for key in ("utilization_pct", "forecasted_next_term_demand", "forecast_utilization_pct", "demand_status", "avg_course_attendance"):
                            if merged.get(key) is None and key in fc:
                                merged[key] = fc[key]
                        merged_courses.append(merged)
                    self.courses = merged_courses
                db_attendance = list(self.mongo_db.attendance.find({}, {"_id": 0}))
                if db_attendance:
                    self.attendance = db_attendance
                db_lms = list(self.mongo_db.lms_activity.find({}, {"_id": 0}))
                if db_lms:
                    self.lms = {r["student_id"]: r for r in db_lms}
            except Exception:
                pass

        default_alerts = self._build_initial_alerts()
        default_state = {
            "alerts": default_alerts,
            "tickets": [
                {
                    "ticket_id": "TKT0001",
                    "student_id": default_alerts[0]["student_id"] if default_alerts else "STU0004",
                    "submitted_by": "Prof. Alan Brooks (teacher)",
                    "category": "attendance",
                    "priority": "high",
                    "status": "in_progress",
                    "subject": "Consecutive missed lectures follow-up",
                    "notes": "Advisor outreach scheduled for this week.",
                    "created_at": datetime.now(timezone.utc).isoformat(),
                },
                {
                    "ticket_id": "TKT0002",
                    "student_id": "STU0001",
                    "submitted_by": "Ethan Williams (student)",
                    "category": "academic",
                    "priority": "medium",
                    "status": "open",
                    "subject": "Requesting tutoring for CS301",
                    "notes": "Would like weekly study group details.",
                    "created_at": datetime.now(timezone.utc).isoformat(),
                },
            ],
            "alert_rules": {
                "high_risk_threshold": 65.0,
                "min_attendance_pct": 62.0,
                "min_weekly_logins": 3,
                "anomaly_auto_alert": True,
            },
        }
        if reset_alerts:
            existing_rules = self.state.get("alert_rules") if isinstance(self.state, dict) else default_state["alert_rules"]
            self.state = {
                "alerts": default_alerts,
                "tickets": default_state["tickets"],
                "alert_rules": existing_rules or default_state["alert_rules"],
            }
            self._save_state()
        elif STATE_FILE.exists():
            self.state = self._read_json(STATE_FILE, default_state)
        else:
            self.state = default_state
            self._save_state()

    def _build_initial_alerts(self) -> list[dict[str, Any]]:
        now_iso = datetime.now(timezone.utc).isoformat()
        flagged = [p for p in self.predictions if p.get("risk_tier") == "High" or p.get("is_anomaly") == 1][:20]
        alerts: list[dict[str, Any]] = []
        for idx, p in enumerate(flagged, start=1):
            is_anom = p.get("is_anomaly") == 1
            reason = (
                f"Sudden-drop / statistical anomaly (score {p.get('anomaly_score')})"
                if is_anom
                else f"High dropout risk ({round(float(p.get('dropout_probability', 0)) * 100, 1)}%)"
            )
            alerts.append({
                "alert_id": f"ALT{idx:04d}",
                "student_id": p["student_id"],
                "student_name": p["name"],
                "department": p["department"],
                "severity": "critical" if float(p.get("risk_score", 0)) >= 80 else "high",
                "reason": reason,
                "status": "acknowledged" if idx % 4 == 0 else "open",
                "created_at": now_iso,
            })
        return alerts


STORE = DataStore()


class EduPredictHandler(BaseHTTPRequestHandler):
    """HTTP request handler serving static assets and JSON REST APIs."""

    server_version = "EduPredict/1.0"

    def log_message(self, format: str, *args: Any) -> None:
        # Compact single-line request logging
        sys.stdout.write(f"[{datetime.now().strftime('%H:%M:%S')}] {self.address_string()} - {format % args}\n")

    def _send_json(self, payload: Any, status: int = HTTPStatus.OK) -> None:
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def _send_file(self, path: Path, download_name: str | None = None) -> None:
        if not path.exists() or not path.is_file():
            self._send_json({"error": "File not found"}, HTTPStatus.NOT_FOUND)
            return
        mime, _ = mimetypes.guess_type(str(path))
        content_type = mime or "application/octet-stream"
        if content_type.startswith("text/") or content_type == "application/javascript":
            content_type += "; charset=utf-8"
        data = path.read_bytes()
        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(data)))
        if download_name:
            self.send_header("Content-Disposition", f'attachment; filename="{download_name}"')
        self.end_headers()
        self.wfile.write(data)

    def _read_body_json(self) -> dict[str, Any]:
        length = int(self.headers.get("Content-Length", "0"))
        if length <= 0:
            return {}
        raw = self.rfile.read(length).decode("utf-8")
        return json.loads(raw) if raw else {}

    def do_GET(self) -> None:
        parsed = urlparse(self.path)
        path = parsed.path
        qs = parse_qs(parsed.query)

        # Static routes
        if path in ("/", "/index.html"):
            return self._send_file(STATIC_DIR / "index.html")
        if path.startswith("/static/"):
            rel = path.removeprefix("/static/").lstrip("/")
            target = (STATIC_DIR / rel).resolve()
            if STATIC_DIR in target.parents:
                return self._send_file(target)
            return self._send_json({"error": "Forbidden"}, HTTPStatus.FORBIDDEN)

        # API routes
        if path == "/api/health":
            STORE._check_mongo_live()
            return self._send_json({
                "status": "ok",
                "data_source": STORE.source_mode,
                "students_count": len(STORE.predictions) or len(STORE.students),
                "courses_count": len(STORE.courses),
                "alerts_open": sum(1 for a in STORE.state["alerts"] if a["status"] == "open"),
                "tickets_open": sum(1 for t in STORE.state["tickets"] if t["status"] != "closed"),
                "feature_flags": STORE.flags,
            })

        if path == "/api/overview":
            preds = STORE.predictions
            n = len(preds) or 1
            dept_map: dict[str, list[dict[str, Any]]] = {}
            for p in preds:
                dept_map.setdefault(p["department"], []).append(p)

            dept_stats = []
            for dept, rows in sorted(dept_map.items()):
                m = len(rows)
                dept_stats.append({
                    "department": dept,
                    "students": m,
                    "avg_gpa": round(sum(float(r["actual_gpa"]) for r in rows) / m, 2),
                    "avg_attendance": round(sum(float(r["avg_attendance_pct"]) for r in rows) / m, 1),
                    "high_risk": sum(1 for r in rows if r["risk_tier"] == "High"),
                    "anomalies": sum(1 for r in rows if r["is_anomaly"] == 1),
                })

            risk_counts = {
                "Low": sum(1 for p in preds if p["risk_tier"] == "Low"),
                "Medium": sum(1 for p in preds if p["risk_tier"] == "Medium"),
                "High": sum(1 for p in preds if p["risk_tier"] == "High"),
            }
            return self._send_json({
                "kpis": {
                    "total_students": len(preds),
                    "avg_gpa": round(sum(float(p["actual_gpa"]) for p in preds) / n, 2),
                    "avg_attendance_pct": round(sum(float(p["avg_attendance_pct"]) for p in preds) / n, 1),
                    "high_risk_students": risk_counts["High"],
                    "anomalies_flagged": sum(1 for p in preds if p["is_anomaly"] == 1),
                    "courses_tracked": len(STORE.courses),
                    "open_alerts": sum(1 for a in STORE.state["alerts"] if a["status"] == "open"),
                },
                "risk_distribution": risk_counts,
                "department_stats": dept_stats,
                "model_metrics": STORE.model_metrics,
            })

        if path == "/api/students":
            search = (qs.get("search", [""])[0]).strip().lower()
            dept = (qs.get("department", [""])[0]).strip()
            risk = (qs.get("risk_tier", [""])[0]).strip()
            anom_only = (qs.get("anomaly_only", ["false"])[0]).lower() == "true"
            limit = min(int(qs.get("limit", ["100"])[0]), 500)

            filtered = []
            for p in STORE.predictions:
                if search and search not in p["student_id"].lower() and search not in p["name"].lower():
                    continue
                if dept and dept != "All" and p["department"] != dept:
                    continue
                if risk and risk != "All" and p["risk_tier"] != risk:
                    continue
                if anom_only and p["is_anomaly"] != 1:
                    continue
                filtered.append(p)

            return self._send_json({
                "total": len(filtered),
                "students": filtered[:limit],
            })

        if path.startswith("/api/student/"):
            sid = path.removeprefix("/api/student/").strip()
            pred = next((p for p in STORE.predictions if p["student_id"] == sid), None)
            if not pred:
                return self._send_json({"error": f"Student {sid} not found"}, HTTPStatus.NOT_FOUND)
            att = [a for a in STORE.attendance if a["student_id"] == sid]
            lms = STORE.lms.get(sid, {})
            alerts = [a for a in STORE.state["alerts"] if a["student_id"] == sid]
            return self._send_json({
                "profile": pred,
                "attendance_records": att,
                "lms_activity": lms,
                "alerts": alerts,
            })

        if path == "/api/courses":
            return self._send_json({"courses": STORE.courses})

        if path == "/api/pipeline":
            staged_dir = HADOOP_DIR / "staged_partitions"
            stream_dir = HADOOP_DIR / "stream_events"
            part_count = sum(1 for _ in staged_dir.glob("department=*/enrollment_year=*")) if staged_dir.exists() else 0
            stream_files = sorted(f.name for f in stream_dir.glob("*.jsonl")) if stream_dir.exists() else []
            return self._send_json({
                "data_source": STORE.source_mode,
                "hdfs_partitions_staged": part_count,
                "stream_batches": len(stream_files),
                "recent_stream_files": stream_files[-5:],
                "processed_ready": (PROCESSED_DIR / "student_predictions.csv").exists(),
                "model_metrics": STORE.model_metrics,
                "recent_anomalies": [a for a in STORE.state["alerts"] if "anomaly" in a["reason"].lower()][:8],
            })

        if path == "/api/alerts":
            return self._send_json({"alerts": STORE.state["alerts"]})

        if path == "/api/tickets":
            return self._send_json({"tickets": STORE.state["tickets"]})

        if path == "/api/admin/users":
            return self._send_json({"users": list(DEMO_USERS.values())})

        if path == "/api/admin/rules":
            return self._send_json({"rules": STORE.state["alert_rules"]})

        if path == "/api/admin/flags":
            return self._send_json({"flags": STORE.flags})

        if path == "/api/export/students":
            return self._send_file(PROCESSED_DIR / "student_predictions.csv", "student_predictions.csv")

        if path == "/api/export/courses":
            return self._send_file(PROCESSED_DIR / "course_demand_forecast.csv", "course_demand_forecast.csv")

        if path == "/api/export/anomalies":
            return self._send_file(PROJECT_ROOT / "tableau" / "exports" / "tableau_anomalies.csv", "tableau_anomalies.csv")

        if path == "/api/export/overview":
            return self._send_file(PROJECT_ROOT / "tableau" / "exports" / "tableau_overview_kpis.csv", "tableau_overview_kpis.csv")

        if path == "/api/export/master":
            return self._send_file(PROJECT_ROOT / "tableau" / "exports" / "tableau_student_risk_master.csv", "tableau_student_risk_master.csv")

        return self._send_json({"error": "Not found"}, HTTPStatus.NOT_FOUND)

    def do_POST(self) -> None:
        path = urlparse(self.path).path
        body = self._read_body_json()

        if path == "/api/login":
            role = (body.get("role") or "").strip().lower()
            email = (body.get("email") or "").strip().lower()
            user = DEMO_USERS.get(role)
            if not user and email:
                user = next((u for u in DEMO_USERS.values() if u["email"].lower() == email), None)
            if not user:
                return self._send_json({"error": "Invalid credentials or role"}, HTTPStatus.UNAUTHORIZED)
            return self._send_json({"user": user})

        if path.startswith("/api/alerts/") and path.endswith("/ack"):
            alert_id = path.removeprefix("/api/alerts/").removesuffix("/ack").strip("/")
            for a in STORE.state["alerts"]:
                if a["alert_id"] == alert_id:
                    a["status"] = "resolved" if a["status"] == "acknowledged" else "acknowledged"
                    STORE._save_state()
                    return self._send_json({"alert": a})
            return self._send_json({"error": "Alert not found"}, HTTPStatus.NOT_FOUND)

        if path == "/api/tickets":
            tickets = STORE.state["tickets"]
            new_ticket = {
                "ticket_id": f"TKT{len(tickets) + 1:04d}",
                "student_id": (body.get("student_id") or "STU0001").strip(),
                "submitted_by": (body.get("submitted_by") or "Portal User").strip(),
                "category": (body.get("category") or "academic").strip(),
                "priority": (body.get("priority") or "medium").strip(),
                "status": "open",
                "subject": (body.get("subject") or "Support Request").strip(),
                "notes": (body.get("notes") or "").strip(),
                "created_at": datetime.now(timezone.utc).isoformat(),
            }
            tickets.insert(0, new_ticket)
            STORE._save_state()
            return self._send_json({"ticket": new_ticket}, HTTPStatus.CREATED)

        if path.startswith("/api/tickets/") and path.endswith("/status"):
            ticket_id = path.removeprefix("/api/tickets/").removesuffix("/status").strip("/")
            new_status = (body.get("status") or "in_progress").strip()
            for t in STORE.state["tickets"]:
                if t["ticket_id"] == ticket_id:
                    t["status"] = new_status
                    STORE._save_state()
                    return self._send_json({"ticket": t})
            return self._send_json({"error": "Ticket not found"}, HTTPStatus.NOT_FOUND)

        if path == "/api/admin/rules":
            rules = STORE.state["alert_rules"]
            for k in ("high_risk_threshold", "min_attendance_pct", "min_weekly_logins", "anomaly_auto_alert"):
                if k in body:
                    rules[k] = body[k]
            STORE._save_state()
            return self._send_json({"rules": rules})

        if path == "/api/admin/flags":
            for k, v in body.items():
                if k in STORE.flags:
                    STORE.flags[k] = bool(v)
            STORE._save_flags()
            if "live_mongodb_sync" in body:
                STORE.reload()
            return self._send_json({"flags": STORE.flags, "data_source": STORE.source_mode})

        if path == "/api/pipeline/refresh":
            try:
                # 1. Regenerate raw synthetic data
                subprocess.run([sys.executable, str(DATA_DIR / "generate_data.py")], check=True)
                # 2. Re-run ML analytics pipeline
                subprocess.run([sys.executable, str(PROJECT_ROOT / "analytics_ml" / "edupredict_ml_helper.py")], check=True)
                # 3. Re-run Tableau exports
                subprocess.run([sys.executable, str(PROJECT_ROOT / "tableau" / "prepare_tableau_data.py")], check=True)
                # 4. Re-run partition staging & stream simulation
                subprocess.run([sys.executable, str(HADOOP_DIR / "hdfs_pipeline.py"), "--partition", "--stream", "--batches", "3"], check=True)
                # 5. Sync updated datasets to MongoDB if active
                if STORE.mongo_db is not None:
                    for col_name, file_path in [
                        ("students", DATA_DIR / "students.json"),
                        ("courses", DATA_DIR / "courses.json"),
                        ("attendance", DATA_DIR / "attendance.json"),
                        ("lms_activity", DATA_DIR / "lms_activity.json"),
                        ("predictions", PROCESSED_DIR / "student_predictions.json"),
                    ]:
                        docs = STORE._read_json(file_path, [])
                        if docs:
                            STORE.mongo_db[col_name].delete_many({})
                            STORE.mongo_db[col_name].insert_many(docs)
                # 6. Reload datastore and state
                STORE.reload(reset_alerts=True)

                return self._send_json({
                    "success": True,
                    "message": "Pipeline refreshed successfully: 100 students generated, ML models re-evaluated, and datasets updated live.",
                    "timestamp": datetime.now(timezone.utc).isoformat(),
                    "students_count": len(STORE.predictions),
                    "high_risk_count": sum(1 for p in STORE.predictions if p.get("risk_tier") == "High"),
                    "anomalies_count": sum(1 for p in STORE.predictions if p.get("is_anomaly") == 1),
                    "model_metrics": STORE.model_metrics,
                })
            except Exception as ex:
                return self._send_json({"error": f"Pipeline refresh failed: {str(ex)}"}, HTTPStatus.INTERNAL_SERVER_ERROR)

        return self._send_json({"error": "Not found"}, HTTPStatus.NOT_FOUND)


def main() -> None:
    server = ThreadingHTTPServer((HOST, PORT), EduPredictHandler)
    print(f"EduPredict Web App running at http://{HOST}:{PORT} (source={STORE.source_mode})")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down EduPredict server.")
        server.server_close()


if __name__ == "__main__":
    main()
