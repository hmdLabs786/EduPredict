# EduPredict — Tableau Data Prep & Dashboard Guide

## Generate Tableau-Ready CSVs
Run from the project root (`edupredict/`):
```bash
python3 tableau/prepare_tableau_data.py
```

This generates 4 clean, denormalized CSVs inside `tableau/exports/`:
1. `tableau_overview_kpis.csv` — Department-level KPIs (enrollment, avg GPA, attendance, engagement, risk counts).
2. `tableau_student_risk_master.csv` — Student-level denormalized table (demographics + attendance + LMS + ML predictions).
3. `tableau_course_demand.csv` — Course catalog with current utilization and next-term forecasted demand.
4. `tableau_anomalies.csv` — Flagged statistical outliers and sudden-drop anomalies with `anomaly_reason`.

## Connecting in Tableau Desktop / Tableau Public
1. Open Tableau → **Connect → To a File → Text file**.
2. Load `tableau/exports/tableau_student_risk_master.csv` and add `tableau_course_demand.csv`, `tableau_overview_kpis.csv`, and `tableau_anomalies.csv` as data sources.
3. Recommended Dashboard Views:
   - **Executive Overview**: KPI cards (`total_students`, `avg_gpa`, `high_risk_count`), Department bar chart, Risk Tier donut.
   - **At-Risk Students**: Scatter plot (`avg_attendance_pct` vs. `actual_gpa` colored by `risk_tier`), searchable watchlist table filtered by `risk_tier = "High"`.
   - **Course Demand Forecasting**: Bullet/bar chart comparing `enrolled_count`, `forecasted_next_term_demand`, and `capacity` colored by `demand_status`.
   - **Anomalies**: Outlier table + scatter (`engagement_score` vs. `risk_score`) grouped by `anomaly_reason`.
