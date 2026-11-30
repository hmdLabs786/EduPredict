# EduPredict — Submission Guide & Technology Stack Verification

This document provides the submission checklist, technology verification steps, and execution runbook for the semester-end EduPredict project.

---

## 1. Required Technology Stack & Execution Matrix

| Requirement | Enterprise Production Mode (Live Services) | Offline Development / Demo Helper Mode |
| :--- | :--- | :--- |
| **Hadoop & HDFS** | NameNode/DataNode daemons running; files stored under `/edupredict/...` in HDFS | `hdfs_pipeline.py` stages Hive-style partitioned CSVs and stream JSONL logs locally |
| **Apache Impala** | `impalad` daemon running; `impala-shell` executes `schema.sql` and `analytics_queries.sql` | SQL scripts verified and ready to execute on any live Impala / Hive cluster |
| **Apache Web Server** | Apache2 service running on port 80 with `mod_proxy` reverse-proxying to backend | Built-in Python `ThreadingHTTPServer` serves static files and API directly on port 8080 |
| **MongoDB (Compass & Shell)** | `mongod` service active on port 27017; `$jsonSchema` validation via `mongosh` & Compass GUI | In-memory DataStore falls back to `/data/*.csv` and persists alerts in `local_state.json` |
| **Jupyter / Anaconda / Colab** | `edupredict_ml_pipeline.ipynb` executed in JupyterLab or Google Colab | `analytics_ml/edupredict_ml_helper.py` runs pure-Python ML without external dependencies |
| **RStudio** | `analytics_ml/edupredict_analysis.R` executed in RStudio Desktop / Server | Produces correlation matrices and ggplot2 scatter plots in `data/processed/` |
| **Tableau Desktop / Public** | Connects to `tableau/exports/*.csv` to build 4 interactive institutional dashboards | Export script `prepare_tableau_data.py` denormalizes data ready for drag-and-drop |
| **VS Code / PyCharm** | Workspace configured with Python, Jupyter, MongoDB, and R extensions | Standard repository layout fully compatible with VS Code (`code .`) & PyCharm |

---

## 2. Step-by-Step Execution Runbook

### Step A — Synthetic Data Generation (`/data`)
```bash
python3 data/generate_data.py
```
*Generates 100 students, 24 courses, ~430 attendance records, and 100 LMS activity rows (~8 at-risk cases, ~5% missing values).*

---

### Step B — Hadoop / HDFS & Apache Impala (`/hadoop_impala`)

#### 1. Ingestion to HDFS:
```bash
chmod +x hadoop_impala/hdfs_ingest.sh

# Batch ingest and stream simulation
./hadoop_impala/hdfs_ingest.sh --stream
```
*Uploads raw and partitioned data to HDFS `/edupredict/...` when Hadoop is running; otherwise stages files locally in `hadoop_impala/staged_partitions/` and `hadoop_impala/stream_events/`.*

#### 2. Apache Impala DDL & Analytics:
On an Impala cluster node (or connecting via `impala-shell`):
```bash
# Register database and external tables over HDFS
impala-shell -i localhost:21000 -f hadoop_impala/schema.sql

# Execute analytical queries
impala-shell -i localhost:21000 -f hadoop_impala/analytics_queries.sql
```

---

### Step C — MongoDB with Compass & Shell (`/mongodb`)

#### 1. MongoDB Shell (`mongosh`):
```bash
# Apply schema validation rules ($jsonSchema) and build indexes
mongosh "mongodb://localhost:27017/edupredict" mongodb/schema_validation.js

# Seed all 8 collections directly
mongosh "mongodb://localhost:27017/edupredict" mongodb/seed_mongodb.js
```

#### 2. MongoDB Compass (GUI):
1. Launch **MongoDB Compass** and connect to `mongodb://localhost:27017`.
2. Inspect the `edupredict` database and its 8 collections (`users`, `students`, `courses`, `attendance`, `lms_activity`, `predictions`, `alerts`, `support_tickets`).
3. Click the **Validation** tab to review schema constraints and the **Indexes** tab to verify unique keys (`student_id`, `email`, `course_id`).

---

### Step D — Analytics, Machine Learning & RStudio (`/analytics_ml`)

#### 1. Jupyter Notebook / Google Colab:
* Open `analytics_ml/edupredict_ml_pipeline.ipynb` in **JupyterLab** (`jupyter lab`) or upload to **Google Colab**.
* Run all cells to execute feature engineering, Isolation Forest anomaly detection, Ridge GPA regression, and Logistic dropout classification.

#### 2. RStudio:
* Open `analytics_ml/edupredict_analysis.R` in **RStudio** (or execute: `Rscript analytics_ml/edupredict_analysis.R`).
* Generates correlation matrices, ANOVA tests, and ggplot2 visual exports in `data/processed/`.

#### 3. Standalone Python ML Helper:
```bash
python3 analytics_ml/edupredict_ml_helper.py
```
*Trains Ridge Regression and Logistic Classification on 100 students using Python standard library and exports predictions to `data/processed/`.*

---

### Step E — Tableau Desktop & Public Dashboards (`/tableau`)

Generate denormalized Tableau exports:
```bash
python3 tableau/prepare_tableau_data.py
```
Open **Tableau Desktop** or **Tableau Public** and load `tableau/exports/tableau_student_risk_master.csv` along with the other 3 CSVs:
1. **Executive Overview Dashboard**: Scorecards, Department GPA vs Attendance, and Risk Tier distribution.
2. **At-Risk Student Intervention Roster**: Scatter plot (`attendance` vs `GPA` colored by `risk_tier`) and action roster.
3. **Course Demand Matrix**: Capacity vs forecasted next-term demand.
4. **Outlier Diagnostics**: Flagged anomalies grouped by reason codes.

---

### Step F — Web Application & Apache2 Hosting (`/web_app`)

#### 1. Production Apache2 Hosting:
```bash
sudo a2enmod proxy proxy_http alias headers rewrite
sudo cp web_app/apache_edupredict.conf /etc/apache2/sites-available/edupredict.conf
sudo a2ensite edupredict.conf
sudo systemctl restart apache2
python3 web_app/server.py
```
Access via **`http://localhost`** (port 80).

#### 2. Standalone / Offline Demo Mode:
```bash
python3 web_app/server.py
```
Open **`http://127.0.0.1:8080`** in your browser. Test with demo roles: **Admin**, **Teacher**, **Student**, or **Analyst**. Use the **"⚡ Re-Run Data & ML Refresh (Live)"** button to trigger instant live pipeline re-training and UI updates.

---

## 3. Final Submission Package & Video Checklist

### Submission Package Checklist
- [x] `/data` contains `generate_data.py`, raw CSV/JSON files, and `/data/processed/` outputs (100 students)
- [x] `/hadoop_impala` contains `hdfs_ingest.sh`, `hdfs_pipeline.py`, `schema.sql`, `analytics_queries.sql`, `README.md`
- [x] `/mongodb` contains `schema_validation.js`, `seed_mongodb.js`, `import_mongodb.py`, `README.md`
- [x] `/analytics_ml` contains `edupredict_ml_pipeline.ipynb`, `edupredict_analysis.R`, `edupredict_ml_helper.py`, `README.md`
- [x] `/tableau` contains `prepare_tableau_data.py`, `README.md`, and `/tableau/exports/*.csv`
- [x] `/web_app` contains `server.py`, `apache_edupredict.conf`, `README.md`, custom SVG logo & favicon, and static UI assets
- [x] `/docs` contains `EduPredict_Project_Report.md` and `EduPredict_Project_Report.html`
- [x] Root contains `README.md` and `README_SUBMISSION.md`

### Demo Video Walkthrough Guide (3–5 Minutes)
1. **Introduction & Stack Overview**: Briefly present the architecture slide covering Hadoop HDFS, Impala, MongoDB Compass, Tableau, Jupyter/RStudio, and Apache.
2. **Data & ML Pipeline**: Demonstrate `python3 data/generate_data.py` (100 students) and `python3 analytics_ml/edupredict_ml_helper.py`. Show the Jupyter notebook `edupredict_ml_pipeline.ipynb` and R script `edupredict_analysis.R`.
3. **Big Data & NoSQL Storage**: Showcase `hadoop_impala/schema.sql`, `analytics_queries.sql`, and `mongodb/schema_validation.js` / MongoDB Compass collections.
4. **Tableau Dashboards**: Display the exported CSVs and the 4 interactive dashboards.
5. **Live Web Portal**: Launch `python3 web_app/server.py`, demonstrate Admin, Teacher (search/filter + student modal), Student (`STU0001` Ethan Williams), Analyst (CSV downloads), and click **"⚡ Re-Run Data & ML Refresh"** to demonstrate live end-to-end re-training.
