# Tableau Public / Desktop Guide (100-Student Cohort)

[`edupredict_tableau_ready.csv`](edupredict_tableau_ready.csv) is pre-enriched with `risk_tier`, `attendance_band`, and `gpa_band` for immediate drag-and-drop in Tableau.

## Regenerate Export
```bash
python3 tableau/export_tableau_data.py
```

## Recommended Dashboard Sheets
1. **Cohort KPIs:** `COUNTD([Student Id])`, `SUM([Dropout Risk])`, `AVG([Previous Semester Gpa])`, `AVG([Attendance Rate])`
2. **Risk by Socioeconomic Factors:** Bar chart of `family_income_level` & `parental_education` colored by `risk_tier`
3. **Attendance vs. GPA Scatter:** `attendance_rate` (X) vs. `previous_semester_gpa` (Y) colored by `risk_tier`
4. **High-Risk Watchlist:** Table filtered to `risk_tier = "High Risk"` sorted by `attendance_rate` ascending
