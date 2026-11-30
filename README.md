# EduPredict

> **Big Data & Predictive Analytics Platform for Educational Institutions**

[![Python 3.10+](https://img.shields.io/badge/python-3.10+-blue.svg)](https://www.python.org/downloads/)
[![Hadoop HDFS](https://img.shields.io/badge/Hadoop-HDFS%203.x-yellowgreen.svg)](https://hadoop.apache.org/)
[![Apache Impala](https://img.shields.io/badge/Apache-Impala-red.svg)](https://impala.apache.org/)
[![MongoDB](https://img.shields.io/badge/MongoDB-7.0%20%26%20Compass-green.svg)](https://www.mongodb.com/)
[![Tableau](https://img.shields.io/badge/Tableau-Desktop%20%26%20Public-orange.svg)](https://www.tableau.com/)
[![RStudio](https://img.shields.io/badge/RStudio-R%20Analytics-blue.svg)](https://posit.co/)
[![Jupyter](https://img.shields.io/badge/Jupyter-Notebook%20%2F%20Colab-orange.svg)](https://jupyter.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

EduPredict is an end-to-end Big Data & Predictive Analytics platform designed for universities and colleges. It bridges distributed data ingestion, NoSQL document storage, machine learning pipelines, statistical cohort verification, business intelligence dashboards, and a modern role-based web application.

---

## Required Technology Stack & Architecture

EduPredict is designed around a multi-tier enterprise architecture:

```text
                               [ Data Generation ]
                          python3 data/generate_data.py
                         (100 students, 24 courses, LMS)
                                       │
        ┌──────────────────────────────┼──────────────────────────────┐
        ▼                              ▼                              ▼
 [ Big Data Layer ]         [ Operational NoSQL ]           [ Analytics & ML ]
   Hadoop HDFS                MongoDB (Compass & Shell)       Jupyter / Google Colab
   Apache Impala              Collections & $jsonSchema       RStudio (R Analysis)
   (Partitioning & SQL)       (Users, Alerts, Tickets)        (ML Models & Statistics)
        │                              │                              │
        └──────────────────────────────┼──────────────────────────────┘
                                       ▼
                       [ Business Intelligence (BI) ]
                          Tableau Desktop & Public
                        (Executive & Roster Dashboards)
                                       │
                                       ▼
                    [ Web Application & Presentation ]
                          Apache HTTP Server (Port 80)
                       + Python Backend API (Port 8080)
                    (Admin, Teacher, Student, Analyst Roles)
```

| Technology | Category | Purpose in EduPredict | Primary Guide |
| :--- | :--- | :--- | :--- |
| **Hadoop & HDFS** | Big Data Storage | Distributed storage for raw CSVs, partitioned student files, and real-time LMS stream JSONL logs | [`hadoop_impala/README.md`](hadoop_impala/README.md) |
| **Apache Impala** | MPP SQL Analytics | Sub-second SQL queries over external HDFS tables without MapReduce overhead | [`hadoop_impala/README.md`](hadoop_impala/README.md) |
| **MongoDB & Compass** | Operational NoSQL | Low-latency document database for users, early-warning alerts, tickets, and Compass GUI management | [`mongodb/README.md`](mongodb/README.md) |
| **Jupyter / Colab** | Machine Learning | Interactive notebooks for feature engineering, Isolation Forest anomaly detection, and regression | [`analytics_ml/README.md`](analytics_ml/README.md) |
| **RStudio** | Statistical Modeling | Cohort comparison, ANOVA hypothesis testing, correlation analysis, and ggplot2 visualizations | [`analytics_ml/README.md`](analytics_ml/README.md) |
| **Tableau** | Business Intelligence | Interactive executive dashboards, student risk scatter plots, and course demand forecasting matrices | [`tableau/README.md`](tableau/README.md) |
| **Apache HTTP Server** | Web Server | Production virtual host hosting, static asset delivery, and reverse proxying to backend APIs | [`web_app/README.md`](web_app/README.md) |
| **VS Code / PyCharm** | Development IDEs | Python, SQL, MongoDB, and R workspace development | Root Workspace |

---

## Architecture Modes: Enterprise Production vs. Offline Helper

EduPredict supports two execution modes:

1. **Enterprise Production Mode (Primary Required Stack)**:
   * Connects to live **Hadoop HDFS** (`hdfs://...`), **Apache Impala** (`impalad`), **MongoDB** (`mongodb://localhost:27017`), **Apache2** on port 80, **JupyterLab**, and **Tableau Desktop**.
   * Provides full distributed scaling and real-time database transactions.

2. **Offline Development & Demo Helper Mode (Auxiliary Helper)**:
   * When external daemons are not running (such as on student laptops or offline evaluation environments):
   * Built-in helpers (`web_app/server.py`, `analytics_ml/edupredict_ml_helper.py`, `hadoop_impala/hdfs_pipeline.py`) seamlessly provide local partitioned staging, pure-Python ML modeling, and JSON state persistence.
   * *Note: This mode is an auxiliary convenience helper to prevent system crashes during testing; it complements rather than replaces the required enterprise tools.*

---

## Directory Layout

```text
edupredict/
├── analytics_ml/          # Jupyter/Colab notebook, RStudio script & offline ML helper
├── data/                  # 100-student synthetic datasets (CSV/JSON) & processed outputs
├── docs/                  # Project report, system architecture & printable HTML
├── hadoop_impala/         # HDFS ingestion script, partition staging & Impala SQL DDL
├── mongodb/               # MongoDB $jsonSchema validators, seed script & PyMongo importer
├── tableau/               # Tableau data prep script & denormalized export CSVs
├── web_app/               # Role-based web portal (Admin, Teacher, Student, Analyst) & Apache conf
├── README_SUBMISSION.md   # Project submission checklist & demo verification runbook
└── README.md              # Main project architecture & execution guide
```

---

## End-to-End Execution Guide

### 1. Data Generation (`/data`)
Generate the 100-student institutional cohort with ~8 at-risk anomaly profiles and ~5% missing data:
```bash
python3 data/generate_data.py
```
*Outputs: `students.csv`, `courses.csv`, `attendance.csv`, `lms_activity.csv` (and matching `.json`).*

---

### 2. Hadoop HDFS & Apache Impala (`/hadoop_impala`)

#### Ingest into HDFS:
```bash
chmod +x hadoop_impala/hdfs_ingest.sh

# Run batch ingestion and simulate real-time LMS events stream
./hadoop_impala/hdfs_ingest.sh --stream
```
*(If the `hdfs` CLI is not installed locally, the script automatically stages Hive-style partitioned CSVs under `hadoop_impala/staged_partitions/` and stream files under `hadoop_impala/stream_events/` as an offline helper).*

#### Execute Impala DDL & Analytical Queries:
On an Impala cluster node (or connecting via `impala-shell`):
```bash
# 1. Create database and external tables over HDFS
impala-shell -i localhost:21000 -f hadoop_impala/schema.sql

# 2. Run analytical benchmarks (missing-data audit, department KPIs, at-risk detection)
impala-shell -i localhost:21000 -f hadoop_impala/analytics_queries.sql
```

---

### 3. MongoDB with Compass & Shell (`/mongodb`)

#### Option A: Using MongoDB Shell (`mongosh`)
```bash
# 1. Apply $jsonSchema validation rules and build unique indexes
mongosh "mongodb://localhost:27017/edupredict" mongodb/schema_validation.js

# 2. Seed all 8 collections from project JSON datasets
mongosh "mongodb://localhost:27017/edupredict" mongodb/seed_mongodb.js
```

#### Option B: Using MongoDB Compass GUI
1. Open **MongoDB Compass** and connect to `mongodb://localhost:27017`.
2. Create database `edupredict` and import datasets (`students.json`, `courses.json`, `attendance.json`, `lms_activity.json`, `student_predictions.json`).
3. Open the **Validation** tab to review schema constraints and the **Indexes** tab to verify key lookups.

---

### 4. Machine Learning & Statistical Analytics (`/analytics_ml`)

#### Jupyter / Google Colab:
* Open `analytics_ml/edupredict_ml_pipeline.ipynb` in **JupyterLab** (`jupyter lab`) or upload to **Google Colab**.
* Executes feature engineering, Isolation Forest anomaly detection, Ridge GPA regression, and Logistic risk classification.

#### RStudio:
* Open `analytics_ml/edupredict_analysis.R` in **RStudio** (or execute via CLI: `Rscript analytics_ml/edupredict_analysis.R`).
* Generates correlation matrices, ANOVA tests, and ggplot2 visual exports in `data/processed/`.

#### Offline Python ML Helper:
* For instant offline evaluation without installing Jupyter or R:
  ```bash
  python3 analytics_ml/edupredict_ml_helper.py
  ```

---

### 5. Tableau Desktop & Public Dashboards (`/tableau`)

Generate denormalized Tableau-ready exports:
```bash
python3 tableau/prepare_tableau_data.py
```
Open **Tableau Desktop** or **Tableau Public** and connect to `tableau/exports/`:
* `tableau_overview_kpis.csv` — Executive institutional KPIs across 6 departments.
* `tableau_student_risk_master.csv` — Student risk scatter plot (`attendance` vs `GPA` colored by `risk_tier`).
* `tableau_course_demand.csv` — Course capacity vs forecasted demand matrix.
* `tableau_anomalies.csv` — Flagged sudden-drop anomalies and outlier diagnostics.

---

### 6. Web Application & Apache2 Hosting (`/web_app`)

#### Production Hosting with Apache2:
```bash
# Enable required modules & install virtual host
sudo a2enmod proxy proxy_http alias headers rewrite
sudo cp web_app/apache_edupredict.conf /etc/apache2/sites-available/edupredict.conf
sudo a2ensite edupredict.conf
sudo systemctl restart apache2

# Start backend service
python3 web_app/server.py
```
Access via **`http://localhost`** (served by Apache on port 80).

#### Standalone / Offline Mode:
```bash
python3 web_app/server.py
```
Open **`http://127.0.0.1:8080`** in your browser. Features:
* Custom SVG logo and browser tab favicon.
* Interactive SVG visual charts (Risk Tier Donut, Department Dual-Bars, Course Gauges).
* One-click demo roles: **Admin**, **Teacher**, **Student**, or **Analyst**.
* Live pipeline refresh button (**"⚡ Re-Run Data & ML Refresh"**) that re-generates data and updates views in real time.

---

## Documentation

* Full Project Report & Architecture: [`docs/EduPredict_Project_Report.md`](docs/EduPredict_Project_Report.md)
* Printable HTML / PDF Report: [`docs/EduPredict_Project_Report.html`](docs/EduPredict_Project_Report.html)
* Submission Checklist & Video Runbook: [`README_SUBMISSION.md`](README_SUBMISSION.md)
