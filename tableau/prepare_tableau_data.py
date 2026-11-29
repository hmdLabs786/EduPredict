#!/usr/bin/env python3
"""
EduPredict - Tableau Data Preparation Script.

Produces clean, denormalized CSVs in /tableau/exports/ ready for Tableau Desktop / Public:
  1. tableau_overview_kpis.csv       (department KPIs & risk breakdown)
  2. tableau_student_risk_master.csv (denormalized student + LMS + attendance + ML risk)
  3. tableau_course_demand.csv       (course capacity vs. forecasted demand)
  4. tableau_anomalies.csv           (flagged anomalies with reason codes)
"""

from __future__ import annotations

import csv
import sys
from collections import defaultdict
from pathlib import Path
from typing import Any

PROJECT_ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = PROJECT_ROOT / "data"
PROCESSED_DIR = DATA_DIR / "processed"
EXPORTS_DIR = Path(__file__).resolve().parent / "exports"


def read_csv(path: Path) -> list[dict[str, str]]:
    with path.open("r", encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def write_csv(path: Path, rows: list[dict[str, Any]], fieldnames: list[str] | None = None) -> None:
    if not rows:
        return
    cols = fieldnames or list(rows[0].keys())
    with path.open("w", encoding="utf-8", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=cols)
        writer.writeheader()
        writer.writerows(rows)


def ensure_processed_data() -> None:
    pred_file = PROCESSED_DIR / "student_predictions.csv"
    course_file = PROCESSED_DIR / "course_demand_forecast.csv"
    if pred_file.exists() and course_file.exists():
        return
    sys.path.insert(0, str(PROJECT_ROOT / "analytics_ml"))
    from edupredict_ml_helper import run_pipeline
    run_pipeline()


def main() -> None:
    ensure_processed_data()
    EXPORTS_DIR.mkdir(parents=True, exist_ok=True)

    raw_students = {r["student_id"]: r for r in read_csv(DATA_DIR / "students.csv")}
    raw_lms = {r["student_id"]: r for r in read_csv(DATA_DIR / "lms_activity.csv")}
    predictions = read_csv(PROCESSED_DIR / "student_predictions.csv")
    course_demand = read_csv(PROCESSED_DIR / "course_demand_forecast.csv")

    # 1. Denormalized Student Risk Master
    student_master: list[dict[str, Any]] = []
    anomalies: list[dict[str, Any]] = []
    dept_buckets: dict[str, list[dict[str, Any]]] = defaultdict(list)

    for p in predictions:
        sid = p["student_id"]
        s = raw_students.get(sid, {})
        l = raw_lms.get(sid, {})
        dept = p["department"]

        row = {
            "student_id": sid,
            "name": p["name"],
            "department": dept,
            "enrollment_year": p["enrollment_year"],
            "age": s.get("age") or "",
            "gender": s.get("gender") or "Unknown",
            "socioeconomic_tier": s.get("socioeconomic_tier") or "Unknown",
            "actual_gpa": float(p["actual_gpa"]),
            "predicted_gpa": float(p["predicted_gpa"]),
            "avg_attendance_pct": float(p["avg_attendance_pct"]),
            "max_missed_streak": int(p["max_missed_streak"]),
            "weekly_logins": float(p["weekly_logins"]),
            "avg_session_mins": float(l["avg_session_mins"]) if l.get("avg_session_mins") else "",
            "assignments_submitted": int(float(l["assignments_submitted"])) if l.get("assignments_submitted") else "",
            "late_submissions": int(float(l["late_submissions"])) if l.get("late_submissions") else "",
            "engagement_score": float(p["engagement_score"]),
            "risk_score": float(p["risk_score"]),
            "dropout_probability": float(p["dropout_probability"]),
            "risk_tier": p["risk_tier"],
            "primary_risk_driver": p.get("primary_risk_driver", "Normal"),
            "anomaly_score": float(p["anomaly_score"]),
            "is_anomaly": int(p["is_anomaly"]),
            "anomaly_reason": p.get("anomaly_reason", "Normal"),
            "recommended_action": p.get("recommended_action", "On track"),
        }
        student_master.append(row)
        dept_buckets[dept].append(row)

        if row["is_anomaly"] == 1:
            reason = row["anomaly_reason"]
            if reason == "Normal":
                if row["actual_gpa"] >= 2.5 and row["avg_attendance_pct"] < 65.0:
                    reason = "Sudden Engagement Drop (High Prior GPA)"
                elif row["avg_attendance_pct"] < 55.0 and row["weekly_logins"] <= 2:
                    reason = "Severe Attendance & LMS Disengagement"
                else:
                    reason = "Multi-Feature Statistical Outlier"
            anomalies.append({
                "student_id": row["student_id"],
                "name": row["name"],
                "department": row["department"],
                "actual_gpa": row["actual_gpa"],
                "avg_attendance_pct": row["avg_attendance_pct"],
                "max_missed_streak": row["max_missed_streak"],
                "weekly_logins": row["weekly_logins"],
                "risk_score": row["risk_score"],
                "risk_tier": row["risk_tier"],
                "anomaly_score": row["anomaly_score"],
                "anomaly_reason": reason,
            })

    # 2. Overview KPIs by Department
    overview_kpis: list[dict[str, Any]] = []
    for dept, rows in sorted(dept_buckets.items()):
        n = len(rows)
        overview_kpis.append({
            "department": dept,
            "total_students": n,
            "avg_gpa": round(sum(r["actual_gpa"] for r in rows) / n, 2),
            "avg_predicted_gpa": round(sum(r["predicted_gpa"] for r in rows) / n, 2),
            "avg_attendance_pct": round(sum(r["avg_attendance_pct"] for r in rows) / n, 1),
            "avg_engagement_score": round(sum(r["engagement_score"] for r in rows) / n, 1),
            "high_risk_count": sum(1 for r in rows if r["risk_tier"] == "High"),
            "medium_risk_count": sum(1 for r in rows if r["risk_tier"] == "Medium"),
            "low_risk_count": sum(1 for r in rows if r["risk_tier"] == "Low"),
            "anomaly_count": sum(1 for r in rows if r["is_anomaly"] == 1),
        })

    # 3. Write all 4 Tableau CSVs
    write_csv(EXPORTS_DIR / "tableau_overview_kpis.csv", overview_kpis)
    write_csv(EXPORTS_DIR / "tableau_student_risk_master.csv", student_master)
    write_csv(EXPORTS_DIR / "tableau_course_demand.csv", course_demand)
    write_csv(EXPORTS_DIR / "tableau_anomalies.csv", anomalies)

    print(f"[DONE] Exported Tableau CSVs to {EXPORTS_DIR}:")
    print(f"  - tableau_overview_kpis.csv ({len(overview_kpis)} rows)")
    print(f"  - tableau_student_risk_master.csv ({len(student_master)} rows)")
    print(f"  - tableau_course_demand.csv ({len(course_demand)} rows)")
    print(f"  - tableau_anomalies.csv ({len(anomalies)} rows)")


if __name__ == "__main__":
    main()
