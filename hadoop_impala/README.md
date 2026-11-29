# EduPredict — Hadoop / HDFS & Apache Impala

This folder contains batch ingestion, partitioning, stream simulation, and Impala SQL analytics for the EduPredict Big Data layer.

## Files
- `hdfs_ingest.sh` — Batch ingestion script that partitions `data/students.csv` by `(department, enrollment_year)` and uploads `/data` datasets to `/edupredict/...` in HDFS.
- `hdfs_pipeline.py` — Python helper supporting `--partition`, `--stream` (micro-batch LMS JSONL events), and `--hdfs-upload`. Runs in local staging mode if `hdfs` CLI is not installed.
- `schema.sql` — Impala DDL creating the `edupredict` database and external/partitioned tables (`students_raw`, `students_partitioned`, `courses`, `attendance`, `lms_activity`, `student_risk_predictions`).
- `analytics_queries.sql` — Impala analytical queries for missing-data audits, department KPIs, at-risk/sudden-drop detection, course utilization, and socioeconomic cohort comparisons.

## Quick Usage
```bash
# 1. Stage partitions & simulate LMS stream locally (safe without running daemons)
chmod +x hadoop_impala/hdfs_ingest.sh
./hadoop_impala/hdfs_ingest.sh --stream

# 2. On a Hadoop + Impala node:
impala-shell -f hadoop_impala/schema.sql
impala-shell -f hadoop_impala/analytics_queries.sql
```
