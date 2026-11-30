# EduPredict — Tableau Desktop & Public BI Dashboards

This directory contains data preparation scripts, exported CSV datasets, and design specifications for building institutional dashboards in **Tableau Desktop** and **Tableau Public**.

---

## Required Visualizations & Dashboard Architecture

Tableau is the primary Business Intelligence tool required by EduPredict for executive decision-makers, faculty deans, and academic advisors.

```text
/data & /data/processed
          │
          ▼
python3 tableau/prepare_tableau_data.py
          │
          ▼
/tableau/exports/
├── tableau_overview_kpis.csv          -> Executive Department KPIs
├── tableau_student_risk_master.csv    -> Student Early-Warning Roster
├── tableau_course_demand.csv          -> Course Capacity & Forecast Matrix
└── tableau_anomalies.csv              -> Outlier & Engagement Drop Diagnostics
          │
          ▼
Tableau Desktop / Tableau Public Workbooks (.twbx / Cloud)
├── Dashboard 1: Executive Academic Intelligence Overview
├── Dashboard 2: Early-Warning At-Risk Student Intervention Roster
├── Dashboard 3: Course Demand Forecasting & Capacity Allocation
└── Dashboard 4: Multi-Feature Anomaly & Engagement Drop Explorer
```

---

## 1. Generating Tableau Exports

Run from the project root (`edupredict/`):
```bash
python3 tableau/prepare_tableau_data.py
```
This produces 4 clean, denormalized CSVs ready for immediate drag-and-drop ingestion into Tableau without needing complex multi-table joins:
1. **`tableau_overview_kpis.csv`** (6 rows) — Department-level aggregates: student counts, average GPA, average predicted GPA, attendance %, engagement score, high/medium/low risk counts, and anomaly counts.
2. **`tableau_student_risk_master.csv`** (100 rows) — Denormalized student-level master table unifying demographics, LMS activity, attendance, ML dropout risk score, predicted GPA, and recommended intervention actions.
3. **`tableau_course_demand.csv`** (24 rows) — Course catalog with enrolled counts, capacity, current utilization %, forecasted next-term demand, forecast utilization %, and demand status (`Over-Subscribed`, `High Demand`, `Balanced`, `Under-Enrolled`).
4. **`tableau_anomalies.csv`** (9 rows) — Flagged statistical outliers with specific diagnostic codes (`Sudden Engagement Drop (High Prior GPA)`, `Severe Attendance & LMS Disengagement`, `Multi-Feature Statistical Outlier`).

---

## 2. Connecting in Tableau Desktop / Tableau Public

### Step-by-Step Connection Instructions:
1. Open **Tableau Desktop** (or **Tableau Public**):
   * Under **Connect → To a File**, click **Text file**.
   * Browse to `edupredict/tableau/exports/` and select **`tableau_student_risk_master.csv`**.
2. **Add Related Data Sources**:
   * Click **Data → New Data Source → Text file** to add `tableau_course_demand.csv`, `tableau_overview_kpis.csv`, and `tableau_anomalies.csv`.

---

## 3. Building the 4 Institutional Dashboards

### Dashboard 1: Executive Academic Intelligence Overview
* **Target Audience**: University Provost, Academic Deans, Department Heads.
* **Worksheets & Elements**:
  * **Top KPI Scorecards**: Total Students (`100`), Average GPA (`3.05`), Average Attendance (`84.2%`), High-Risk Cohort (`8`), Flagged Anomalies (`9`).
  * **Department Comparison Bar Chart**: Clustered horizontal bar chart comparing `avg_gpa` and `avg_attendance_pct` across all 6 departments.
  * **Risk Tier Distribution Donut/Pie Chart**: Slice by `risk_tier` (`Low`, `Medium`, `High`) with percentage labels.
  * **Interactive Filters**: Department dropdown filter and Enrollment Year selector.

### Dashboard 2: Early-Warning At-Risk Student Intervention Roster
* **Target Audience**: Academic Advisors, Student Success Coaches, Faculty Mentors.
* **Worksheets & Elements**:
  * **GPA vs. Attendance Scatter Plot**:
    * X-axis: `avg_attendance_pct` (0% to 100%).
    * Y-axis: `actual_gpa` (0.00 to 4.00).
    * Color: `risk_tier` (Green for Low, Amber for Medium, Red for High).
    * Size: `risk_score` (0 to 100).
    * Tooltip: Student ID, Name, Department, Primary Risk Driver, and Recommended Action.
  * **Intervention Priority Roster Table**:
    * Columns: `student_id`, `name`, `department`, `actual_gpa`, `predicted_gpa`, `avg_attendance_pct`, `weekly_logins`, `risk_tier`, `primary_risk_driver`, `recommended_action`.
    * Filtered to show `risk_tier = 'High'` sorted by `risk_score` descending.

### Dashboard 3: Course Demand Forecasting & Capacity Allocation
* **Target Audience**: University Registrar, Academic Scheduling Committee, Resource Planners.
* **Worksheets & Elements**:
  * **Capacity vs. Forecast Demand Bullet Chart**:
    * Bars: `forecasted_next_term_demand`.
    * Reference Line: `capacity`.
    * Color Palette: `demand_status` (`Over-Subscribed` in Crimson, `High Demand` in Orange, `Balanced` in Green, `Under-Enrolled` in Blue).
  * **Department Course Utilization Heatmap**:
    * Rows: `department`, `course_id`.
    * Columns: `semester`.
    * Cell Color: `forecast_utilization_pct`.

### Dashboard 4: Outlier & Sudden-Drop Anomaly Explorer
* **Target Audience**: Institutional Researchers and Machine Learning Specialists.
* **Worksheets & Elements**:
  * **Anomaly Breakdown by Reason**: Stacked bar chart grouping students by `anomaly_reason`.
  * **GPA vs. Attendance Disconnect Plot**: Identifies students with high GPA (> 2.8) but severe sudden drops in attendance (< 60%), highlighting cases requiring emergency wellness or medical outreach.

---

## 4. Saving & Publishing
* In Tableau Desktop: Select **File → Save As → Tableau Packaged Workbook (`.twbx`)** to bundle the data and views into a single shareable file.
* In Tableau Public: Select **Server → Tableau Public → Save to Tableau Public As...** to generate a live interactive web portfolio link.
