"""
Synthetic dataset generator for EduPredict.

Generates realistic CSV and JSON datasets in the `/data` directory for:
  - students (1,000 records)
  - courses (24 records)
  - attendance (~4,000 enrollment/attendance records)
  - lms_activity (1,000 records)

Includes ~5% missing values across non-key attributes and ~8% clear
at-risk / anomaly student profiles.
"""

from __future__ import annotations

import csv
import json
import os
import random
from pathlib import Path
from typing import Any

SEED = 42
NUM_STUDENTS = 1000
AT_RISK_RATE = 0.08
MISSING_RATE = 0.05

DEPARTMENTS = [
    "Computer Science",
    "Data Science",
    "Business Administration",
    "Electrical Engineering",
    "Mechanical Engineering",
    "Psychology",
]

GENDERS = ["Male", "Female", "Non-Binary"]
GENDER_WEIGHTS = [0.48, 0.48, 0.04]

SOCIOECONOMIC_TIERS = ["Low", "Lower-Middle", "Middle", "Upper-Middle", "High"]
TIER_WEIGHTS = [0.18, 0.24, 0.30, 0.18, 0.10]

FIRST_NAMES = [
    "Aarav", "Sophia", "Liam", "Zara", "Noah", "Maya", "Ethan", "Ananya",
    "Lucas", "Olivia", "Mateo", "Priya", "Oliver", "Chloe", "Elijah", "Fatima",
    "Daniel", "Hannah", "James", "Aisha", "Benjamin", "Isabella", "Leo", "Nadia",
    "Samuel", "Grace", "Sebastian", "Elena", "Caleb", "Layla", "Owen", "Meera",
]

LAST_NAMES = [
    "Patel", "Johnson", "Kim", "Rodriguez", "Chen", "Williams", "Singh", "Brown",
    "Garcia", "Miller", "Davis", "Khan", "Martinez", "Wilson", "Anderson", "Taylor",
    "Thomas", "Moore", "Jackson", "Lee", "Ali", "Harris", "Clark", "Lewis",
    "Walker", "Hall", "Young", "Allen", "King", "Wright", "Scott", "Torres",
]

COURSE_CATALOG: list[tuple[str, str, str, str, int]] = [
    ("CS101", "Intro to Programming", "Computer Science", "Fall 2025", 180),
    ("CS201", "Data Structures & Algorithms", "Computer Science", "Fall 2025", 150),
    ("CS301", "Database Management Systems", "Computer Science", "Spring 2026", 140),
    ("CS401", "Distributed Big Data Systems", "Computer Science", "Spring 2026", 120),
    ("DS101", "Foundations of Data Science", "Data Science", "Fall 2025", 160),
    ("DS202", "Statistical Inference", "Data Science", "Fall 2025", 130),
    ("DS305", "Applied Machine Learning", "Data Science", "Spring 2026", 120),
    ("DS410", "Predictive Analytics Capstone", "Data Science", "Spring 2026", 100),
    ("BA101", "Principles of Management", "Business Administration", "Fall 2025", 180),
    ("BA204", "Financial Accounting", "Business Administration", "Fall 2025", 150),
    ("BA302", "Business Intelligence & Strategy", "Business Administration", "Spring 2026", 140),
    ("BA405", "Operations & Supply Chain", "Business Administration", "Spring 2026", 120),
    ("EE101", "Circuit Analysis", "Electrical Engineering", "Fall 2025", 150),
    ("EE203", "Digital Logic Design", "Electrical Engineering", "Fall 2025", 130),
    ("EE304", "Signals & Systems", "Electrical Engineering", "Spring 2026", 120),
    ("EE402", "Embedded Systems", "Electrical Engineering", "Spring 2026", 100),
    ("ME101", "Engineering Mechanics", "Mechanical Engineering", "Fall 2025", 150),
    ("ME202", "Thermodynamics", "Mechanical Engineering", "Fall 2025", 130),
    ("ME303", "Fluid Mechanics", "Mechanical Engineering", "Spring 2026", 120),
    ("ME404", "Robotics & Control", "Mechanical Engineering", "Spring 2026", 100),
    ("PSY101", "General Psychology", "Psychology", "Fall 2025", 180),
    ("PSY205", "Cognitive Science", "Psychology", "Fall 2025", 140),
    ("PSY301", "Research Methods in Psychology", "Psychology", "Spring 2026", 130),
    ("PSY402", "Educational Psychology", "Psychology", "Spring 2026", 110),
]


def clamp(value: float, low: float, high: float) -> float:
    """Clamp numeric value within [low, high]."""
    return max(low, min(high, value))


def generate_students(rng: random.Random) -> tuple[list[dict[str, Any]], set[str]]:
    """Generate 1,000 student records and return the set of at-risk student IDs."""
    at_risk_count = round(NUM_STUDENTS * AT_RISK_RATE)
    at_risk_indices = set(rng.sample(range(NUM_STUDENTS), at_risk_count))
    at_risk_ids: set[str] = set()
    students: list[dict[str, Any]] = []

    for idx in range(NUM_STUDENTS):
        student_id = f"STU{idx + 1:04d}"
        is_at_risk = idx in at_risk_indices
        if is_at_risk:
            at_risk_ids.add(student_id)

        first = rng.choice(FIRST_NAMES)
        last = rng.choice(LAST_NAMES)
        age = rng.choices(
            [18, 19, 20, 21, 22, 23, 24, 25, 26],
            weights=[15, 22, 22, 18, 11, 5, 3, 2, 2],
        )[0]
        gender = rng.choices(GENDERS, weights=GENDER_WEIGHTS)[0]
        department = rng.choice(DEPARTMENTS)
        enrollment_year = rng.choices([2022, 2023, 2024, 2025], weights=[20, 25, 28, 27])[0]

        if is_at_risk:
            # Mostly low GPA, with ~15% sudden-drop anomalies (decent prior GPA)
            if rng.random() < 0.15:
                gpa = round(clamp(rng.gauss(3.15, 0.25), 2.50, 3.85), 2)
            else:
                gpa = round(clamp(rng.gauss(1.52, 0.30), 0.70, 2.05), 2)
            tier = rng.choices(
                SOCIOECONOMIC_TIERS, weights=[0.35, 0.28, 0.20, 0.10, 0.07]
            )[0]
        else:
            gpa = round(clamp(rng.gauss(3.12, 0.42), 2.05, 4.00), 2)
            tier = rng.choices(SOCIOECONOMIC_TIERS, weights=TIER_WEIGHTS)[0]

        students.append(
            {
                "student_id": student_id,
                "name": f"{first} {last}",
                "age": age,
                "gender": gender,
                "department": department,
                "enrollment_year": enrollment_year,
                "gpa": gpa,
                "socioeconomic_tier": tier,
            }
        )

    return students, at_risk_ids


def generate_courses_and_attendance(
    rng: random.Random,
    students: list[dict[str, Any]],
    at_risk_ids: set[str],
) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """Generate course catalog and per-student course attendance records."""
    dept_courses: dict[str, list[str]] = {}
    all_course_ids: list[str] = []
    enrollment_counts: dict[str, int] = {}

    for cid, _, dept, _, _ in COURSE_CATALOG:
        dept_courses.setdefault(dept, []).append(cid)
        all_course_ids.append(cid)
        enrollment_counts[cid] = 0

    attendance: list[dict[str, Any]] = []

    for student in students:
        sid = student["student_id"]
        dept = student["department"]
        is_at_risk = sid in at_risk_ids

        # Pick 3-4 courses in own department + 0-1 elective from another department
        in_dept = dept_courses[dept]
        num_in_dept = rng.choice([3, 4])
        chosen = rng.sample(in_dept, k=min(num_in_dept, len(in_dept)))

        if rng.random() < 0.75:
            other_courses = [c for c in all_course_ids if c not in in_dept]
            chosen.append(rng.choice(other_courses))

        for cid in chosen:
            enrollment_counts[cid] += 1
            if is_at_risk:
                attendance_pct = round(clamp(rng.gauss(46.0, 11.0), 15.0, 65.0), 1)
                missed_streak = rng.randint(5, 14)
            else:
                attendance_pct = round(clamp(rng.gauss(87.5, 7.5), 66.0, 100.0), 1)
                missed_streak = rng.choices([0, 1, 2, 3], weights=[60, 25, 10, 5])[0]

            attendance.append(
                {
                    "student_id": sid,
                    "course_id": cid,
                    "attendance_pct": attendance_pct,
                    "missed_classes_streak": missed_streak,
                }
            )

    courses: list[dict[str, Any]] = []
    for cid, cname, dept, semester, base_cap in COURSE_CATALOG:
        enrolled = enrollment_counts[cid]
        capacity = max(base_cap, enrolled + rng.randint(10, 35))
        courses.append(
            {
                "course_id": cid,
                "course_name": cname,
                "department": dept,
                "semester": semester,
                "enrolled_count": enrolled,
                "capacity": capacity,
            }
        )

    return courses, attendance


def generate_lms_activity(
    rng: random.Random,
    students: list[dict[str, Any]],
    at_risk_ids: set[str],
) -> list[dict[str, Any]]:
    """Generate weekly LMS engagement metrics for each student."""
    records: list[dict[str, Any]] = []

    for student in students:
        sid = student["student_id"]
        is_at_risk = sid in at_risk_ids

        if is_at_risk:
            weekly_logins = rng.choices([0, 1, 2, 3], weights=[30, 35, 25, 10])[0]
            avg_session_mins = round(clamp(rng.gauss(12.0, 5.5), 2.0, 28.0), 1)
            assignments_submitted = rng.randint(1, 5)
            late_submissions = rng.randint(4, 10)
        else:
            weekly_logins = int(clamp(round(rng.gauss(11.0, 3.5)), 4, 25))
            avg_session_mins = round(clamp(rng.gauss(46.0, 12.0), 18.0, 95.0), 1)
            assignments_submitted = rng.randint(9, 15)
            late_submissions = rng.choices([0, 1, 2, 3], weights=[55, 28, 12, 5])[0]

        records.append(
            {
                "student_id": sid,
                "weekly_logins": weekly_logins,
                "avg_session_mins": avg_session_mins,
                "assignments_submitted": assignments_submitted,
                "late_submissions": late_submissions,
            }
        )

    return records


def inject_missing_values(
    rng: random.Random,
    records: list[dict[str, Any]],
    key_fields: set[str],
    rate: float = MISSING_RATE,
) -> tuple[int, int]:
    """
    Replace ~`rate` of non-key cells with None.
    Returns (missing_cells_count, total_non_key_cells).
    """
    missing_count = 0
    total_non_key = 0

    for row in records:
        for field in row:
            if field in key_fields:
                continue
            total_non_key += 1
            if rng.random() < rate:
                row[field] = None
                missing_count += 1

    return missing_count, total_non_key


def write_dataset(
    output_dir: Path,
    name: str,
    records: list[dict[str, Any]],
) -> tuple[Path, Path]:
    """Write a dataset to both CSV and JSON files."""
    if not records:
        raise ValueError(f"Cannot write empty dataset: {name}")

    fieldnames = list(records[0].keys())
    csv_path = output_dir / f"{name}.csv"
    json_path = output_dir / f"{name}.json"

    with csv_path.open("w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        for row in records:
            csv_row = {k: ("" if v is None else v) for k, v in row.items()}
            writer.writerow(csv_row)

    with json_path.open("w", encoding="utf-8") as f:
        json.dump(records, f, indent=2)

    return csv_path, json_path


def main() -> None:
    rng = random.Random(SEED)
    output_dir = Path(__file__).resolve().parent

    students, at_risk_ids = generate_students(rng)
    courses, attendance = generate_courses_and_attendance(rng, students, at_risk_ids)
    lms_activity = generate_lms_activity(rng, students, at_risk_ids)

    datasets: list[tuple[str, list[dict[str, Any]], set[str]]] = [
        ("students", students, {"student_id"}),
        ("courses", courses, {"course_id"}),
        ("attendance", attendance, {"student_id", "course_id"}),
        ("lms_activity", lms_activity, {"student_id"}),
    ]

    print(f"Generating EduPredict datasets in: {output_dir}")
    print(f"At-risk / anomaly students: {len(at_risk_ids)} / {len(students)} ({len(at_risk_ids) / len(students):.1%})")
    print("-" * 64)

    for name, records, keys in datasets:
        missing, total = inject_missing_values(rng, records, keys, rate=MISSING_RATE)
        csv_path, json_path = write_dataset(output_dir, name, records)
        pct = (missing / total * 100) if total else 0.0
        print(
            f"{name:<14} | rows={len(records):<5} | missing={missing}/{total} ({pct:.2f}%) "
            f"| files: {csv_path.name}, {json_path.name}"
        )


if __name__ == "__main__":
    main()
