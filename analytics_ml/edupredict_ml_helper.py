#!/usr/bin/env python3
"""
EduPredict - Pure-Python ML & Analytics Pipeline Helper.

Runs end-to-end without third-party dependencies:
  1. Loads raw CSVs from /data
  2. Imputes missing values gracefully (median/mode) and tracks missingness
  3. Engineers student engagement, attendance, and anomaly features
  4. Runs multi-feature anomaly detection (Z-score + sudden-drop divergence)
  5. Trains & evaluates:
       (a) Student Performance (GPA Regression via Ridge Normal Equations)
       (b) Dropout Risk Classification (L2 Logistic Regression)
       (c) Course Demand Forecasting (Capacity & Utilization Forecast)
  6. Exports clean prediction outputs to /data/processed/
"""

from __future__ import annotations

import csv
import json
import math
import random
import statistics
from collections import Counter
from pathlib import Path
from typing import Any

PROJECT_ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = PROJECT_ROOT / "data"
PROCESSED_DIR = DATA_DIR / "processed"

SEED = 42


def load_csv(path: Path) -> list[dict[str, str]]:
    """Load CSV into a list of raw string dictionaries."""
    with path.open("r", encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def parse_float(val: str | None) -> float | None:
    if val is None or val.strip() == "":
        return None
    return float(val)


def parse_int(val: str | None) -> int | None:
    if val is None or val.strip() == "":
        return None
    return int(float(val))


def impute_numeric(rows: list[dict[str, Any]], col: str) -> float:
    """Impute missing numeric values in-place with column median."""
    valid = [r[col] for r in rows if r[col] is not None]
    med = statistics.median(valid) if valid else 0.0
    for r in rows:
        if r[col] is None:
            r[col] = med
    return med


def impute_categorical(rows: list[dict[str, Any]], col: str) -> str:
    """Impute missing categorical values in-place with column mode."""
    valid = [r[col] for r in rows if r[col] not in (None, "")]
    mode_val = Counter(valid).most_common(1)[0][0] if valid else "Unknown"
    for r in rows:
        if r[col] in (None, ""):
            r[col] = mode_val
    return mode_val


def standardize_matrix(X: list[list[float]]) -> tuple[list[list[float]], list[float], list[float]]:
    """Z-score standardize columns of X."""
    n = len(X)
    m = len(X[0])
    means = [sum(X[i][j] for i in range(n)) / n for j in range(m)]
    stds = []
    for j in range(m):
        var = sum((X[i][j] - means[j]) ** 2 for i in range(n)) / max(n, 1)
        stds.append(math.sqrt(var) or 1.0)
    Z = [[(X[i][j] - means[j]) / stds[j] for j in range(m)] for i in range(n)]
    return Z, means, stds


def solve_linear_system(A: list[list[float]], b: list[float]) -> list[float]:
    """Solve Ax = b via Gaussian elimination with partial pivoting."""
    n = len(b)
    M = [row[:] + [b[i]] for i, row in enumerate(A)]
    for col in range(n):
        pivot = max(range(col, n), key=lambda r: abs(M[r][col]))
        M[col], M[pivot] = M[pivot], M[col]
        denom = M[col][col] if abs(M[col][col]) > 1e-12 else 1e-12
        for j in range(col, n + 1):
            M[col][j] /= denom
        for r in range(n):
            if r != col and abs(M[r][col]) > 1e-12:
                factor = M[r][col]
                for j in range(col, n + 1):
                    M[r][j] -= factor * M[col][j]
    return [M[i][n] for i in range(n)]


def fit_ridge_regression(X: list[list[float]], y: list[float], alpha: float = 1.0) -> list[float]:
    """Fit linear regression with L2 penalty (intercept unpenalized)."""
    n = len(X)
    m = len(X[0]) + 1
    Xb = [[1.0] + row for row in X]
    XtX = [[0.0] * m for _ in range(m)]
    Xty = [0.0] * m
    for i in range(n):
        for j in range(m):
            Xty[j] += Xb[i][j] * y[i]
            for k in range(m):
                XtX[j][k] += Xb[i][j] * Xb[i][k]
    for j in range(1, m):
        XtX[j][j] += alpha
    return solve_linear_system(XtX, Xty)


def predict_linear(X: list[list[float]], weights: list[float]) -> list[float]:
    return [weights[0] + sum(w * x for w, x in zip(weights[1:], row)) for row in X]


def sigmoid(z: float) -> float:
    z = max(-35.0, min(35.0, z))
    return 1.0 / (1.0 + math.exp(-z))


def fit_logistic_regression(
    X: list[list[float]], y: list[int], lr: float = 0.15, epochs: int = 400, l2: float = 0.01
) -> list[float]:
    """Fit binary logistic regression using batch gradient descent."""
    n = len(X)
    m = len(X[0]) + 1
    w = [0.0] * m
    for _ in range(epochs):
        grad = [0.0] * m
        for i in range(n):
            z = w[0] + sum(w[j + 1] * X[i][j] for j in range(m - 1))
            err = sigmoid(z) - y[i]
            grad[0] += err
            for j in range(m - 1):
                grad[j + 1] += err * X[i][j]
        w[0] -= lr * (grad[0] / n)
        for j in range(1, m):
            w[j] -= lr * (grad[j] / n + l2 * w[j])
    return w


def predict_proba(X: list[list[float]], weights: list[float]) -> list[float]:
    return [sigmoid(weights[0] + sum(w * x for w, x in zip(weights[1:], row))) for row in X]


def regression_metrics(y_true: list[float], y_pred: list[float]) -> dict[str, float]:
    n = len(y_true)
    mean_y = sum(y_true) / n
    ss_res = sum((yt - yp) ** 2 for yt, yp in zip(y_true, y_pred))
    ss_tot = sum((yt - mean_y) ** 2 for yt in y_true) or 1e-9
    rmse = math.sqrt(ss_res / n)
    mae = sum(abs(yt - yp) for yt, yp in zip(y_true, y_pred)) / n
    r2 = 1.0 - (ss_res / ss_tot)
    return {"rmse": round(rmse, 4), "mae": round(mae, 4), "r2": round(r2, 4)}


def classification_metrics(y_true: list[int], y_prob: list[float], thresh: float = 0.5) -> dict[str, float]:
    y_pred = [1 if p >= thresh else 0 for p in y_prob]
    tp = sum(1 for yt, yp in zip(y_true, y_pred) if yt == 1 and yp == 1)
    fp = sum(1 for yt, yp in zip(y_true, y_pred) if yt == 0 and yp == 1)
    fn = sum(1 for yt, yp in zip(y_true, y_pred) if yt == 1 and yp == 0)
    tn = sum(1 for yt, yp in zip(y_true, y_pred) if yt == 0 and yp == 0)
    acc = (tp + tn) / max(len(y_true), 1)
    prec = tp / max(tp + fp, 1)
    rec = tp / max(tp + fn, 1)
    f1 = (2 * prec * rec / (prec + rec)) if (prec + rec) > 0 else 0.0
    return {
        "accuracy": round(acc, 4),
        "precision": round(prec, 4),
        "recall": round(rec, 4),
        "f1_score": round(f1, 4),
    }


def run_pipeline() -> dict[str, Any]:
    PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    rng = random.Random(SEED)

    # 1. Load raw CSVs
    raw_students = load_csv(DATA_DIR / "students.csv")
    raw_courses = load_csv(DATA_DIR / "courses.csv")
    raw_attendance = load_csv(DATA_DIR / "attendance.csv")
    raw_lms = load_csv(DATA_DIR / "lms_activity.csv")

    # 2. Parse & impute missing values
    students: list[dict[str, Any]] = []
    for r in raw_students:
        missing_ct = sum(1 for k, v in r.items() if k != "student_id" and (v is None or v.strip() == ""))
        students.append({
            "student_id": r["student_id"],
            "name": r["name"].strip() if r["name"] else "",
            "age": parse_int(r["age"]),
            "gender": r["gender"].strip() if r["gender"] else "",
            "department": r["department"].strip() if r["department"] else "",
            "enrollment_year": parse_int(r["enrollment_year"]),
            "gpa": parse_float(r["gpa"]),
            "socioeconomic_tier": r["socioeconomic_tier"].strip() if r["socioeconomic_tier"] else "",
            "missing_fields_count": missing_ct,
        })

    for col in ["age", "enrollment_year", "gpa"]:
        impute_numeric(students, col)
    for col in ["name", "gender", "department", "socioeconomic_tier"]:
        impute_categorical(students, col)

    attendance = [
        {
            "student_id": r["student_id"],
            "course_id": r["course_id"],
            "attendance_pct": parse_float(r["attendance_pct"]),
            "missed_classes_streak": parse_int(r["missed_classes_streak"]),
        }
        for r in raw_attendance
    ]
    impute_numeric(attendance, "attendance_pct")
    impute_numeric(attendance, "missed_classes_streak")

    lms = [
        {
            "student_id": r["student_id"],
            "weekly_logins": parse_int(r["weekly_logins"]),
            "avg_session_mins": parse_float(r["avg_session_mins"]),
            "assignments_submitted": parse_int(r["assignments_submitted"]),
            "late_submissions": parse_int(r["late_submissions"]),
        }
        for r in raw_lms
    ]
    for col in ["weekly_logins", "avg_session_mins", "assignments_submitted", "late_submissions"]:
        impute_numeric(lms, col)

    courses = [
        {
            "course_id": r["course_id"],
            "course_name": r["course_name"].strip() if r["course_name"] else "",
            "department": r["department"].strip() if r["department"] else "",
            "semester": r["semester"].strip() if r["semester"] else "",
            "enrolled_count": parse_int(r["enrolled_count"]),
            "capacity": parse_int(r["capacity"]),
        }
        for r in raw_courses
    ]
    impute_numeric(courses, "enrolled_count")
    impute_numeric(courses, "capacity")
    for col in ["course_name", "department", "semester"]:
        impute_categorical(courses, col)

    # 3. Aggregate attendance & LMS per student + engineer features
    att_by_student: dict[str, list[dict[str, Any]]] = {}
    att_by_course: dict[str, list[dict[str, Any]]] = {}
    for row in attendance:
        att_by_student.setdefault(row["student_id"], []).append(row)
        att_by_course.setdefault(row["course_id"], []).append(row)

    lms_by_student = {row["student_id"]: row for row in lms}

    enriched: list[dict[str, Any]] = []
    for s in students:
        sid = s["student_id"]
        s_att = att_by_student.get(sid, [])
        avg_att = sum(a["attendance_pct"] for a in s_att) / len(s_att) if s_att else 85.0
        max_streak = max((a["missed_classes_streak"] for a in s_att), default=0)
        l_row = lms_by_student.get(sid, {"weekly_logins": 10, "avg_session_mins": 40.0, "assignments_submitted": 10, "late_submissions": 1})

        logins = float(l_row["weekly_logins"])
        sess = float(l_row["avg_session_mins"])
        subs = float(l_row["assignments_submitted"])
        lates = float(l_row["late_submissions"])

        engagement_score = round(logins * sess / 10.0, 2)
        late_ratio = round(lates / max(subs + lates, 1.0), 3)
        gpa_attendance_gap = round((s["gpa"] / 4.0) * 100.0 - avg_att, 2)

        # Ground-truth proxy label for supervised dropout-risk training
        is_high_risk_label = 1 if (avg_att < 62.0 or (s["gpa"] < 2.05 and logins <= 3) or max_streak >= 5) else 0

        enriched.append({
            **s,
            "enrolled_courses": len(s_att),
            "avg_attendance_pct": round(avg_att, 2),
            "max_missed_streak": int(max_streak),
            "weekly_logins": round(logins, 1),
            "avg_session_mins": round(sess, 1),
            "assignments_submitted": round(subs, 1),
            "late_submissions": round(lates, 1),
            "engagement_score": engagement_score,
            "late_ratio": late_ratio,
            "gpa_attendance_gap": gpa_attendance_gap,
            "is_high_risk_label": is_high_risk_label,
        })

    # Feature matrix for models
    feature_cols = [
        "avg_attendance_pct",
        "max_missed_streak",
        "weekly_logins",
        "avg_session_mins",
        "assignments_submitted",
        "late_submissions",
        "engagement_score",
        "late_ratio",
    ]
    X_raw = [[row[c] for c in feature_cols] for row in enriched]
    Z, _, _ = standardize_matrix(X_raw)

    # 4. Anomaly Detection (standardized distance + sudden-drop divergence)
    distances = [math.sqrt(sum(val ** 2 for val in z_row) / len(z_row)) for z_row in Z]
    sorted_dist = sorted(distances)
    anomaly_threshold = sorted_dist[int(0.91 * len(sorted_dist))]  # top ~9%

    # 5. Stratified train/test split (80/20) preserving risk class distribution
    pos_idx = [i for i, r in enumerate(enriched) if r["is_high_risk_label"] == 1]
    neg_idx = [i for i, r in enumerate(enriched) if r["is_high_risk_label"] == 0]
    rng_split = random.Random(123)
    rng_split.shuffle(pos_idx)
    rng_split.shuffle(neg_idx)
    n_train_pos = max(1, int(0.8 * len(pos_idx)))
    n_train_neg = int(0.8 * len(neg_idx))
    train_idx = pos_idx[:n_train_pos] + neg_idx[:n_train_neg]
    test_idx = pos_idx[n_train_pos:] + neg_idx[n_train_neg:]

    # (a) Student Performance (GPA Regression)
    y_gpa = [row["gpa"] for row in enriched]
    w_gpa = fit_ridge_regression([Z[i] for i in train_idx], [y_gpa[i] for i in train_idx], alpha=2.0)
    gpa_test_pred = predict_linear([Z[i] for i in test_idx], w_gpa)
    gpa_metrics = regression_metrics([y_gpa[i] for i in test_idx], gpa_test_pred)
    all_gpa_pred = predict_linear(Z, w_gpa)

    # (b) Dropout Risk Classification
    y_risk = [row["is_high_risk_label"] for row in enriched]
    w_risk = fit_logistic_regression([Z[i] for i in train_idx], [y_risk[i] for i in train_idx])
    risk_test_prob = predict_proba([Z[i] for i in test_idx], w_risk)
    risk_metrics = classification_metrics([y_risk[i] for i in test_idx], risk_test_prob)
    all_risk_prob = predict_proba(Z, w_risk)

    student_predictions: list[dict[str, Any]] = []
    for i, row in enumerate(enriched):
        pred_gpa = round(max(0.0, min(4.0, all_gpa_pred[i])), 2)
        prob = round(all_risk_prob[i], 4)
        anom_score = round(distances[i], 3)
        is_anom = 1 if (distances[i] >= anomaly_threshold or row["gpa_attendance_gap"] >= 28.0) else 0
        risk_score = round(min(100.0, max(0.0, prob * 80.0 + (1.0 - pred_gpa / 4.0) * 20.0)), 1)
        if prob >= 0.60 or risk_score >= 65.0:
            tier = "High"
        elif prob >= 0.30 or risk_score >= 40.0:
            tier = "Medium"
        else:
            tier = "Low"

        # Determine anomaly reason if flagged
        if is_anom:
            if row["gpa"] >= 2.5 and row["avg_attendance_pct"] < 65.0:
                anomaly_reason = "Sudden Engagement Drop (High Prior GPA)"
            elif row["avg_attendance_pct"] < 55.0 and row["weekly_logins"] <= 2:
                anomaly_reason = "Severe Attendance & LMS Disengagement"
            else:
                anomaly_reason = "Multi-Feature Statistical Outlier"
        else:
            anomaly_reason = "Normal"

        # Determine primary risk driver
        if row["avg_attendance_pct"] < 62.0 or row["max_missed_streak"] >= 5:
            primary_risk_driver = "Low Attendance & High Streak"
        elif row["weekly_logins"] <= 3 or row["late_ratio"] >= 0.35:
            primary_risk_driver = "Low LMS Engagement & Late Tasks"
        elif pred_gpa < 2.05 or row["gpa"] < 2.05:
            primary_risk_driver = "Academic Performance (GPA < 2.05)"
        elif tier == "Medium":
            primary_risk_driver = "Moderate Engagement Disconnect"
        else:
            primary_risk_driver = "Consistent Engagement & Grades"

        # Actionable intervention recommendation
        if tier == "High" or is_anom:
            if "Attendance" in primary_risk_driver or "Sudden" in anomaly_reason:
                recommended_action = "Urgent advisor outreach regarding missed lectures and attendance recovery plan."
            elif "LMS" in primary_risk_driver:
                recommended_action = "Contact student regarding LMS accessibility and provide assignment timeline assistance."
            else:
                recommended_action = "Recommend department academic tutoring and faculty office hour check-in."
        elif tier == "Medium":
            recommended_action = "Monitor weekly logins and attendance; provide peer study group info."
        else:
            recommended_action = "On track; recognize positive academic progress."

        student_predictions.append({
            "student_id": row["student_id"],
            "name": row["name"],
            "department": row["department"],
            "enrollment_year": int(row["enrollment_year"]),
            "actual_gpa": round(row["gpa"], 2),
            "predicted_gpa": pred_gpa,
            "avg_attendance_pct": row["avg_attendance_pct"],
            "max_missed_streak": row["max_missed_streak"],
            "weekly_logins": row["weekly_logins"],
            "engagement_score": row["engagement_score"],
            "risk_score": risk_score,
            "dropout_probability": prob,
            "risk_tier": tier,
            "primary_risk_driver": primary_risk_driver,
            "anomaly_score": anom_score,
            "is_anomaly": is_anom,
            "anomaly_reason": anomaly_reason,
            "recommended_action": recommended_action,
        })

    # (c) Course Demand Forecasting
    course_forecasts: list[dict[str, Any]] = []
    for c in courses:
        cid = c["course_id"]
        c_att = att_by_course.get(cid, [])
        avg_c_att = sum(a["attendance_pct"] for a in c_att) / len(c_att) if c_att else 85.0
        enrolled = int(c["enrolled_count"])
        cap = int(c["capacity"])
        util_pct = round(100.0 * enrolled / max(cap, 1), 1)
        # Forecast next-term demand using department momentum + attendance health
        growth_factor = 1.08 if util_pct >= 85.0 else (1.03 if avg_c_att >= 82.0 else 0.97)
        forecasted = int(round(enrolled * growth_factor))
        forecast_util = round(100.0 * forecasted / max(cap, 1), 1)
        if forecast_util >= 98.0:
            demand_status = "Over-Subscribed"
        elif forecast_util >= 80.0:
            demand_status = "High Demand"
        elif forecast_util >= 55.0:
            demand_status = "Balanced"
        else:
            demand_status = "Under-Enrolled"

        course_forecasts.append({
            "course_id": cid,
            "course_name": c["course_name"],
            "department": c["department"],
            "semester": c["semester"],
            "enrolled_count": enrolled,
            "capacity": cap,
            "utilization_pct": util_pct,
            "avg_course_attendance": round(avg_c_att, 1),
            "forecasted_next_term_demand": forecasted,
            "forecast_utilization_pct": forecast_util,
            "demand_status": demand_status,
        })

    # 6. Export to /data/processed/
    def write_outputs(stem: str, records: list[dict[str, Any]]) -> None:
        csv_path = PROCESSED_DIR / f"{stem}.csv"
        json_path = PROCESSED_DIR / f"{stem}.json"
        with csv_path.open("w", newline="", encoding="utf-8") as f:
            writer = csv.DictWriter(f, fieldnames=list(records[0].keys()))
            writer.writeheader()
            writer.writerows(records)
        with json_path.open("w", encoding="utf-8") as f:
            json.dump(records, f, indent=2)

    write_outputs("student_predictions", student_predictions)
    write_outputs("course_demand_forecast", course_forecasts)

    high_risk_ct = sum(1 for p in student_predictions if p["risk_tier"] == "High")
    anom_ct = sum(1 for p in student_predictions if p["is_anomaly"] == 1)
    summary = {
        "students_processed": len(student_predictions),
        "courses_forecasted": len(course_forecasts),
        "high_risk_students": high_risk_ct,
        "anomalies_flagged": anom_ct,
        "gpa_regression_metrics": gpa_metrics,
        "dropout_classification_metrics": risk_metrics,
    }
    with (PROCESSED_DIR / "model_metrics.json").open("w", encoding="utf-8") as f:
        json.dump(summary, f, indent=2)

    print("[DONE] EduPredict ML Pipeline Complete")
    print(json.dumps(summary, indent=2))
    return summary


if __name__ == "__main__":
    run_pipeline()
