import csv
import os

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INPUT_CSV = os.path.join(BASE_DIR, "data", "students_100.csv")
OUTPUT_CSV = os.path.join(BASE_DIR, "tableau", "edupredict_tableau_ready.csv")


def _attendance_band(val):
    if val >= 85:
        return "High (>=85%)"
    if val >= 70:
        return "Medium (70-84%)"
    return "Low (<70%)"


def _gpa_band(val):
    if val >= 3.0:
        return "High (>=3.0)"
    if val >= 2.0:
        return "Average (2.0-2.99)"
    return "At-Risk (<2.0)"


def export_tableau():
    with open(INPUT_CSV, "r", encoding="utf-8") as f:
        rows = list(csv.DictReader(f))

    enriched = []
    for row in rows:
        att = float(row["attendance_rate"])
        gpa = float(row["previous_semester_gpa"])
        risk = int(row["dropout_risk"])
        row["risk_tier"] = "High Risk" if risk == 1 else "Low Risk"
        row["attendance_band"] = _attendance_band(att)
        row["gpa_band"] = _gpa_band(gpa)
        enriched.append(row)

    fieldnames = list(enriched[0].keys())
    with open(OUTPUT_CSV, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(enriched)

    print(f"Exported {len(enriched)} rows -> {OUTPUT_CSV}")


if __name__ == "__main__":
    export_tableau()
