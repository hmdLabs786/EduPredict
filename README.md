# EduPredict

> **Big Data & Predictive Analytics Platform for Educational Institutions**

[![Python 3.10+](https://img.shields.io/badge/python-3.10+-blue.svg)](https://www.python.org/downloads/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

EduPredict is an end-to-end Big Data & Predictive Analytics platform designed for educational institutions. It unifies distributed data ingestion, NoSQL storage, machine learning pipelines, business intelligence dashboards, and a role-based web application.

---

## Architecture & Technology Stack

- **Web & Application Server**: Apache2 (`mod_proxy`, `mod_alias`) + Lightweight Python 3 `ThreadingHTTPServer` + Responsive HTML5/CSS3/Vanilla JS (`/web_app`)
- **Big Data & Storage**: Hadoop HDFS (batch ingestion, partitioned staging, real-time stream simulation) & Apache Impala SQL analytics (`/hadoop_impala`)
- **Operational Database**: MongoDB with Compass GUI & `mongosh` schema validation (`$jsonSchema`) + PyMongo importer (`/mongodb`)
- **Analytics & Machine Learning**: Python standard library ML engine, Google Colab / Jupyter Notebooks, RStudio statistical scripts (`/analytics_ml`)
- **Visualization**: Tableau Desktop / Public denormalized data exports (`/tableau`)
- **Documentation & Reports**: Architecture DFDs (Level 0, Level 1), flowcharts, user and developer manuals (`/docs`)

---

## Directory Layout

```text
edupredict/
├── analytics_ml/          # ML pipeline, Jupyter/Colab notebook & R scripts
├── data/                  # Synthetic datasets (CSV/JSON) & processed outputs
├── docs/                  # Project report (Markdown & printable HTML)
├── hadoop_impala/         # HDFS ingestion, stream simulator & Impala SQL
├── mongodb/               # MongoDB schema validation, seed & import scripts
├── tableau/               # Tableau data preparation script & exported CSVs
├── web_app/               # Role-based web portal (Admin, Teacher, Student, Analyst)
├── README_SUBMISSION.md   # Project assumptions, runbook & submission checklist
└── README.md              # Main project overview & quickstart
```

---

## Quickstart Guide

### 1. Generate Synthetic Data
```bash
python3 data/generate_data.py
```

### 2. Stage HDFS Partitions & Stream Simulation
```bash
chmod +x hadoop_impala/hdfs_ingest.sh
./hadoop_impala/hdfs_ingest.sh --stream
```

### 3. Run Predictive ML Pipeline
```bash
python3 analytics_ml/edupredict_ml_helper.py
```

### 4. Prepare Tableau Datasets
```bash
python3 tableau/prepare_tableau_data.py
```

### 5. Start Web Portal
```bash
python3 web_app/server.py
```
Open **`http://127.0.0.1:8080`** in your browser. Features a modern, colorful UI with custom SVG branding, interactive visual charts (Donut, Dual-Bar, Gauges), Student Demo Mode (100 students, ~8 at-risk cases), and live one-click pipeline data refresh. Test with the 4 demo roles: **Admin**, **Teacher**, **Student**, or **Analyst**.

---

## Documentation

- Full Project Report & Architecture: [`docs/EduPredict_Project_Report.md`](docs/EduPredict_Project_Report.md)
- Printable HTML / PDF Report: [`docs/EduPredict_Project_Report.html`](docs/EduPredict_Project_Report.html)
- Submission & Verification Checklist: [`README_SUBMISSION.md`](README_SUBMISSION.md)
