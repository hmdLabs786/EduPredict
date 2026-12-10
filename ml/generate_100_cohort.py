import csv
import math
import os
import random

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
N = 100

MALE_FIRST_NAMES = [
    "Ayaan", "Bilal", "Hamza", "Zain", "Usman", "Omar", "Saad", "Fawad",
    "Hassan", "Rayyan", "Taha", "Daniyal", "Arham", "Salman", "Huzaifa",
]
FEMALE_FIRST_NAMES = [
    "Zainab", "Ayesha", "Fatima", "Hira", "Sana", "Maha", "Amina", "Iqra",
    "Maryam", "Noor", "Eman", "Khadija", "Laiba", "Maham", "Zoya",
]
LAST_NAMES = [
    "Ahmed", "Khan", "Siddiqui", "Malik", "Raza", "Hussain", "Qureshi",
    "Farooq", "Chaudhry", "Sheikh", "Butt", "Tariq", "Javed", "Nawaz",
]
FATHER_FIRST_NAMES = [
    "Tariq", "Imran", "Kamran", "Shahid", "Asif", "Nadeem", "Khalid",
    "Sajid", "Faisal", "Waqar", "Rizwan", "Arshad", "Zubair", "Naveed",
]
CLASSES = ["Grade 8", "Grade 9", "Grade 10"]


def _clip(val, low, high):
    return max(low, min(high, val))


def generate_cohort(n=N, seed=42):
    """Generate a deterministic, clean 100-student school cohort with directory + ML fields."""
    rng = random.Random(seed)
    rows = []
    risk_scores = []

    for i in range(n):
        student_id = f"STU{1000 + i}"
        gender = rng.choice(["Male", "Female"])
        first = rng.choice(MALE_FIRST_NAMES if gender == "Male" else FEMALE_FIRST_NAMES)
        last = rng.choice(LAST_NAMES)
        father_first = rng.choice(FATHER_FIRST_NAMES)
        full_name = f"{first} {last}"
        father_name = f"{father_first} {last}"
        email = f"{first.lower()}.{last.lower()}{1000 + i}@edupredict.edu"
        phone = f"+92-30{rng.randint(0, 9)}-{rng.randint(1000000, 9999999)}"
        age = rng.randint(13, 17)
        class_name = rng.choice(CLASSES)

        attendance_rate = round(_clip(rng.gauss(78, 15), 20, 100), 2)
        avg_test_score = round(_clip(rng.gauss(65, 18), 0, 100), 2)
        assignments_submitted_pct = round(_clip(rng.gauss(75, 20), 0, 100), 2)
        family_income_level = rng.choices(
            ["Low", "Medium", "High"], weights=[0.35, 0.45, 0.20], k=1
        )[0]
        parental_education = rng.choices(
            ["None", "Secondary", "Graduate", "Postgraduate"],
            weights=[0.15, 0.40, 0.35, 0.10],
            k=1,
        )[0]
        study_hours_per_week = round(_clip(rng.gauss(10, 5), 0, 40), 2)
        extracurricular = rng.choices(["Yes", "No"], weights=[0.4, 0.6], k=1)[0]
        previous_semester_gpa = round(_clip(rng.gauss(2.6, 0.8), 0.0, 4.0), 2)
        lms_login_frequency_per_week = int(_clip(rng.gauss(5, 3), 0, 21))

        risk_score = (
            (100 - attendance_rate) * 0.35
            + (100 - avg_test_score) * 0.30
            + (100 - assignments_submitted_pct) * 0.15
            + (4.0 - previous_semester_gpa) * 10 * 0.15
            + (21 - lms_login_frequency_per_week) * 0.05
            + rng.gauss(0, 8)
        )
        risk_scores.append(risk_score)
        rows.append({
            "student_id": student_id,
            "full_name": full_name,
            "father_name": father_name,
            "email": email,
            "phone": phone,
            "age": age,
            "gender": gender,
            "class_name": class_name,
            "attendance_rate": attendance_rate,
            "avg_test_score": avg_test_score,
            "assignments_submitted_pct": assignments_submitted_pct,
            "family_income_level": family_income_level,
            "parental_education": parental_education,
            "study_hours_per_week": study_hours_per_week,
            "extracurricular": extracurricular,
            "previous_semester_gpa": previous_semester_gpa,
            "lms_login_frequency_per_week": lms_login_frequency_per_week,
            "dropout_risk": 0,
        })

    # Top ~9% (9 students) marked high-risk (dropout_risk = 1)
    sorted_scores = sorted(risk_scores)
    threshold = sorted_scores[math.floor(0.91 * (n - 1))]
    for row, score in zip(rows, risk_scores):
        row["dropout_risk"] = 1 if score > threshold else 0

    return rows


if __name__ == "__main__":
    rows = generate_cohort()
    out_path = os.path.join(BASE_DIR, "data", "students_100.csv")
    fieldnames = list(rows[0].keys())
    with open(out_path, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)

    high_risk = sum(r["dropout_risk"] for r in rows)
    print(f"Generated {len(rows)} rows -> {out_path}")
    print(f"High-risk (1): {high_risk}, Low-risk (0): {len(rows) - high_risk}")
