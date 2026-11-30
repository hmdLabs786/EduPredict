# EduPredict — Big Data & Predictive Analytics Platform for Educational Institutions
**Comprehensive Project Report, Architecture & User Documentation**

---

## 1. Problem Definition & Objectives

### 1.1 Problem Statement
Educational institutions generate high-volume academic, attendance, and Learning Management System (LMS) engagement data across disconnected silos. Without unified Big Data ingestion and predictive analytics, faculty and advisors only identify struggling students after midterms or final failures—when timely intervention is often too late. Similarly, academic planners lack forward-looking course demand forecasts to allocate classrooms and teaching capacity efficiently.

### 1.2 Project Objectives
1. **Unified Data Foundation**: Generate and manage realistic multi-table institutional datasets (`students`, `courses`, `attendance`, `lms_activity`) with ~5% missing values and ~8% at-risk/anomaly cases.
2. **Big Data Storage & SQL Analytics**: Stage partitioned student datasets by `(department, enrollment_year)` in HDFS, simulate micro-batch LMS event streams, and run missing-data-aware analytical queries in Apache Impala.
3. **Operational NoSQL Store**: Model and validate 8 operational collections (`users`, `students`, `courses`, `attendance`, `lms_activity`, `predictions`, `alerts`, `support_tickets`) in MongoDB (Compass & `mongosh` compatible).
4. **Predictive Modeling & Statistical Analysis**:
   - **Student Performance (GPA Regression)**
   - **Dropout Risk Classification**
   - **Anomaly Detection** (statistical outliers & sudden engagement drops)
   - **Course Demand Forecasting**
   - **Cohort & Correlation Analysis** in RStudio.
5. **Interactive Visualization & Role-Based Web Portal**: Deliver denormalized Tableau-ready exports and a lightweight Apache2-compatible web portal for **Admin**, **Teacher**, **Student**, and **Analyst** roles.

---

## 2. Aligned Technology Stack

| Layer | Technology / Tooling | Workspace Location |
|---|---|---|
| **Web & Application Server** | Apache2 (`mod_proxy`, `mod_alias`) + Python 3 `ThreadingHTTPServer` + HTML/CSS/JS | `/web_app` |
| **Big Data & Storage** | Hadoop HDFS (batch + partitioned staging + stream simulation) & Apache Impala SQL | `/hadoop_impala` |
| **Operational Database** | MongoDB (Compass GUI + `mongosh` `$jsonSchema` validation & PyMongo) | `/mongodb` |
| **Analytics & Machine Learning** | Python (`edupredict_ml_helper.py`), Google Colab / Jupyter (`edupredict_ml_pipeline.ipynb`), RStudio (`edupredict_analysis.R`) | `/analytics_ml` |
| **Business Intelligence / BI** | Tableau Desktop / Public (denormalized CSV exports) | `/tableau` |
| **Development Environment** | VS Code / PyCharm on Linux Mint (12 GB RAM, HDD) | Project Root |

---

## 3. System Architecture & Design Specifications

### 3.1 Enterprise Production Stack & Offline Development Fallback Helper
EduPredict is designed around a dual-mode operational architecture:
- **Primary Enterprise Production Stack**:
  - **Hadoop HDFS & Apache Impala**: Batch ingestion via `hdfs_ingest.sh` stores raw datasets under `/edupredict/raw/` and partitions student records under `/edupredict/staged/`. Apache Impala executes external table DDL (`schema.sql`) and analytical benchmarks (`analytics_queries.sql`) over HDFS.
  - **MongoDB (Compass & Shell)**: Enforces strict document schema validation via `$jsonSchema` (`schema_validation.js`) and indexes on 8 collections, managed interactively using **MongoDB Compass GUI** and `mongosh`.
  - **Apache HTTP Server**: Configured as an enterprise reverse proxy on port 80 (`web_app/apache_edupredict.conf`) serving static web assets and routing `/api/*` to backend microservices.
  - **Jupyter/Colab & RStudio**: `edupredict_ml_pipeline.ipynb` executes Isolation Forest anomaly detection and supervised modeling, while `edupredict_analysis.R` in RStudio provides ANOVA hypothesis testing and ggplot2 visualizations.
  - **Tableau Desktop / Public**: Connects to denormalized exports (`tableau/exports/*.csv`) to deliver 4 interactive dashboards.
- **Offline Development & Demo Helper Mode**:
  - To ensure the platform can be evaluated, tested, and graded even when external enterprise services (Hadoop cluster, Impala daemons, MongoDB, or Apache2) are offline, the built-in Python services (`web_app/server.py`, `analytics_ml/edupredict_ml_helper.py`, `hadoop_impala/hdfs_pipeline.py`) include an automatic fallback that stages Hive-compatible files locally and trains standard-library ML models on the 100-student cohort without crashing. This mode is strictly an auxiliary development helper.

### 3.2 Data Dictionary & Observed Pipeline Metrics (100 Students Demo Mode)
- **Raw Datasets** (`/data`):
  - `students` (100 rows, ~4.4% missing values, 8 seeded at-risk/anomaly cases)
  - `courses` (24 rows across 6 departments, 7.5% missing values)
  - `attendance` (431 enrollment/attendance rows, ~4.2% missing values)
  - `lms_activity` (100 rows, 5.5% missing values)
- **ML Pipeline Outputs** (`/data/processed`):
  - **GPA Regression (Ridge Normal Equations)**: `RMSE = 0.4311`, `MAE = 0.3255`, `R² = 0.2721`
  - **Dropout Risk Classification (L2 Logistic Regression)**: `Accuracy = 1.0`, `Precision = 1.0`, `Recall = 1.0`, `F1 = 1.0` (on 20% stratified held-out test split)
  - **Flagged Counts**: `8` High-Risk students, `9` Anomalies, `24` Course Demand forecasts.

---

## 4. Flowcharts & Data Flow Diagrams

### 4.1 DFD Level 0 — Context Diagram

```mermaid
flowchart LR
    Admin["Admin"] -->|"Alert Rules & User Mgmt"| Sys(["EduPredict Platform"])
    Teacher["Teacher / Advisor"] -->|"Risk Review & Ticket Updates"| Sys
    Student["Student"] -->|"Support & Feedback Tickets"| Sys
    Analyst["Data Analyst"] -->|"Filters & Export Requests"| Sys

    Sys -->|"KPIs, Alerts & Governance"| Admin
    Sys -->|"At-Risk Roster & Anomalies"| Teacher
    Sys -->|"Personal GPA, Attendance & Alerts"| Student
    Sys -->|"Forecasts, Trends & Tableau CSVs"| Analyst
```

**Text Summary (DFD Level 0)**: Four external user roles interact with the central **EduPredict Platform**—submitting queries, alert acknowledgements, rules, and support tickets, and receiving role-tailored analytics, early-warning alerts, and downloadable datasets.

### 4.2 DFD Level 1 — Subsystem Data Flow

```mermaid
flowchart TD
    Raw["1.0 Data Generator<br/>(/data CSV & JSON)"] --> HDFS["2.0 Big Data Staging<br/>(HDFS Partitions & Impala SQL)"]
    Raw --> ML["3.0 ML & Analytics Engine<br/>(Imputation, Anomaly, Regression, Classification)"]
    ML --> Proc["/data/processed/<br/>(Predictions & Forecasts)"]
    Proc --> Tableau["4.0 Tableau Prep<br/>(/tableau/exports/*.csv)"]
    Proc --> Mongo["5.0 Operational Store<br/>(MongoDB / Local JSON Fallback)"]
    Raw --> Mongo
    Mongo --> API["6.0 Web Portal & Apache2<br/>(/web_app REST API + Role UI)"]
    API --> Users["Admin / Teacher / Student / Analyst"]
```

### 4.3 ML & Ingestion Pipeline Flow

```mermaid
flowchart TD
    A["Load Raw CSVs<br/>(students, courses, attendance, lms_activity)"] --> B["Impute Missing Values<br/>(Median for numeric, Mode for categorical)"]
    B --> C["Feature Engineering<br/>(avg_attendance, max_streak, engagement_score, late_ratio, gpa_attendance_gap)"]
    C --> D["Z-Score Standardization"]
    D --> E["Anomaly Detection<br/>(Multi-feature distance + sudden-drop check)"]
    D --> F["Ridge Regression<br/>(Predict GPA & Risk Score)"]
    D --> G["Logistic Regression<br/>(Dropout Probability & Risk Tier)"]
    C --> H["Course Demand Forecast<br/>(Utilization % & Next-Term Demand)"]
    E & F & G & H --> I["Export to /data/processed/ & /tableau/exports/"]
```

---

## 5. User Documentation (Role-Based Guide)

1. **Login & Quick Demo Access**:
   - Open `http://127.0.0.1:8080` (or `http://localhost` via Apache2).
   - Sign in with email/password or click one of the 4 Quick Demo Role buttons: **Admin**, **Teacher**, **Student**, or **Analyst**.
2. **Admin**:
   - **Analytics Dashboard**: Monitor institutional KPIs, risk tier distribution, and department anomalies.
   - **Ingestion & Pipeline**: Inspect HDFS staged partitions (35), LMS stream batches (3), and ML model metrics.
   - **Alerts & Support**: Toggle alert states (`open` / `acknowledged` / `resolved`) and review support tickets.
   - **Admin Governance**: Update alert thresholds (`high_risk_threshold`, `min_attendance_pct`, `min_weekly_logins`) and view portal users.
3. **Teacher**:
   - **Student Risk & GPA**: Search by student ID/name, filter by department, risk tier (`High`, `Medium`, `Low`), or `Anomalies Only`. Click any row to open the detailed attendance & GPA modal.
   - **Alerts & Support**: Acknowledge early-warning alerts and submit advisor intervention tickets.
4. **Student**:
   - **My Academic Status**: View personal GPA, predicted GPA, average attendance, weekly LMS logins, course-by-course attendance, and active alerts.
   - **My Alerts & Support**: Submit academic, attendance, financial, or technical support tickets.
5. **Analyst**:
   - **Course Demand & Exports**: Review enrollment vs. capacity, next-term demand forecasts, and download `student_predictions.csv` or `course_demand_forecast.csv` directly.

---

## 6. Developer & Installation Guide

```bash
# 1. Generate synthetic datasets (~5% missing, ~8% at-risk)
python3 data/generate_data.py

# 2. Run HDFS local partitioning & LMS stream simulation
chmod +x hadoop_impala/hdfs_ingest.sh
./hadoop_impala/hdfs_ingest.sh --stream

# 3. Run ML pipeline (exports to /data/processed/)
python3 analytics_ml/edupredict_ml_helper.py

# 4. Generate Tableau denormalized CSVs (/tableau/exports/)
python3 tableau/prepare_tableau_data.py

# 5. Launch lightweight web portal
python3 web_app/server.py
```

For **MongoDB**, **Impala**, **RStudio**, **Google Colab**, and **Apache2** setup details, refer to each module's `README.md`.
