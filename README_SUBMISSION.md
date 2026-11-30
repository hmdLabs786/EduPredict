# EduPredict — Submission Guide & Verification Checklist

## 1. Project Assumptions
- **Synthetic Institutional Data**: `data/generate_data.py` generates reproducible (`SEED = 42`) records for **100 students**, **24 courses**, **~430 attendance rows**, and **100 LMS activity rows**, with ~5% missing values and ~8% (8) seeded at-risk/anomaly cases.
- **Lightweight Execution (Linux Mint, 12 GB RAM, HDD)**: Core Python scripts (`generate_data.py`, `edupredict_ml_helper.py`, `prepare_tableau_data.py`, `web_app/server.py`) use Python 3's standard library so they run reliably without heavy daemons or external package dependencies.
- **Graceful Service Fallback & Live Refresh**:
  - `web_app/server.py` connects to MongoDB (`mongodb://localhost:27017`) when available and automatically falls back to `/data` + `/data/processed/` + `web_app/local_state.json`. Features a one-click live pipeline refresh endpoint (`POST /api/pipeline/refresh`).
  - `hadoop_impala/hdfs_ingest.sh` stages Hive/Impala partitions and LMS JSONL stream batches locally when `hdfs` CLI is absent, and uploads to HDFS automatically on a Hadoop node.

---

## 2. How to Run Each Layer

### Step A — Data Generation (`/data`)
```bash
python3 data/generate_data.py
```

### Step B — Hadoop / HDFS & Impala (`/hadoop_impala`)
```bash
chmod +x hadoop_impala/hdfs_ingest.sh
./hadoop_impala/hdfs_ingest.sh --stream
# On a Hadoop + Impala cluster:
# impala-shell -f hadoop_impala/schema.sql
# impala-shell -f hadoop_impala/analytics_queries.sql
```

### Step C — Analytics & ML (`/analytics_ml`)
```bash
# Local Python ML pipeline (exports to /data/processed/)
python3 analytics_ml/edupredict_ml_helper.py
```
- **Google Colab / Jupyter**: Open `analytics_ml/edupredict_ml_pipeline.ipynb`.
- **RStudio**: Open and run `analytics_ml/edupredict_analysis.R`.

### Step D — Tableau Data Prep (`/tableau`)
```bash
python3 tableau/prepare_tableau_data.py
```
Connect Tableau Desktop / Public to `tableau/exports/*.csv`.

### Step E — MongoDB (`/mongodb`)
```bash
mongosh "mongodb://localhost:27017/edupredict" mongodb/schema_validation.js
mongosh "mongodb://localhost:27017/edupredict" mongodb/seed_mongodb.js
```
Or import `/data/*.json` via **MongoDB Compass** (see `mongodb/README.md`).

### Step F — Web Application & Apache2 (`/web_app`)
```bash
python3 web_app/server.py
```
Open `http://127.0.0.1:8080` (or `http://localhost` if configured with `web_app/apache_edupredict.conf` under Apache2).

---

## 3. Final `.zip` & Demo Video Checklist

### Submission `.zip` Package Checklist
- [ ] `/data` contains `generate_data.py`, raw CSV/JSON files, and `/data/processed/` outputs
- [ ] `/hadoop_impala` contains `hdfs_ingest.sh`, `hdfs_pipeline.py`, `schema.sql`, `analytics_queries.sql`, `README.md`
- [ ] `/mongodb` contains `schema_validation.js`, `seed_mongodb.js`, `import_mongodb.py`, `README.md`
- [ ] `/analytics_ml` contains `edupredict_ml_helper.py`, `edupredict_ml_pipeline.ipynb`, `edupredict_analysis.R`
- [ ] `/tableau` contains `prepare_tableau_data.py`, `README.md`, and `/tableau/exports/*.csv`
- [ ] `/web_app` contains `server.py`, `apache_edupredict.conf`, `README.md`, and `/web_app/static/*`
- [ ] `/docs` contains `EduPredict_Project_Report.md` and `EduPredict_Project_Report.html` (or exported PDF)
- [ ] Root contains `README_SUBMISSION.md`
- [ ] Create clean archive (excluding transient caches):
  ```bash
  cd .. && zip -r edupredict_submission.zip edupredict -x "*/__pycache__/*" "*.pyc"
  ```

### Demo Video Walkthrough Checklist (3–5 Minutes)
- [ ] **1. Data & Pipeline**: Show `python3 data/generate_data.py` & `python3 analytics_ml/edupredict_ml_helper.py` terminal output
- [ ] **2. Big Data & DB**: Briefly show `hadoop_impala/schema.sql`, `analytics_queries.sql`, and `mongodb/schema_validation.js` (or Compass)
- [ ] **3. Analytics & Tableau**: Show `edupredict_ml_pipeline.ipynb` / `edupredict_analysis.R` and `tableau/exports/` CSVs
- [ ] **4. Live Web Portal**: Start `python3 web_app/server.py`, demonstrate **Admin**, **Teacher** (search/filter + student modal), **Student** (personal status + ticket submission), and **Analyst** (course demand + CSV export)
