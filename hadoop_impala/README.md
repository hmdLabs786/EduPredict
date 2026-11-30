# EduPredict — Hadoop HDFS & Apache Impala Distributed Analytics

This directory contains the distributed data architecture, HDFS ingestion scripts, schema definitions, and Impala analytical queries for EduPredict.

---

## Required Big Data Stack & Architecture

EduPredict uses **Hadoop Distributed File System (HDFS)** for scalable, fault-tolerant raw and partitioned storage, and **Apache Impala** as the Massively Parallel Processing (MPP) SQL query engine.

```text
/data (CSV/JSON)
      │
      ▼
Hadoop HDFS (/edupredict)
├── /raw/
│   ├── students/       (students.csv)
│   ├── courses/        (courses.csv)
│   ├── attendance/     (attendance.csv)
│   └── lms_activity/   (lms_activity.csv)
├── /staged/
│   └── students/       (partitioned by department & enrollment_year)
├── /processed/
│   └── predictions/    (student_predictions.csv)
└── /stream/
    └── lms_events/     (real-time micro-batch JSONL event logs)
      │
      ▼
Apache Impala Engine (Hive Metastore)
├── schema.sql            -> External partitioned tables over HDFS
└── analytics_queries.sql -> Multi-table aggregations, audits & KPIs
```

---

## 1. Real Hadoop & HDFS Cluster Setup & Ingestion

### Prerequisites
* Java JDK (OpenJDK 8 or 11/17/21 installed; checked: `java -version`)
* Apache Hadoop 3.x installed and configured (`$HADOOP_HOME`, `$HADOOP_CONF_DIR`)
* SSH passwordless login configured for localhost (`ssh localhost`)

### Cluster Startup
```bash
# Start HDFS daemons (NameNode and DataNode)
$HADOOP_HOME/sbin/start-dfs.sh

# Verify running daemons
jps
# Output should show: NameNode, DataNode, SecondaryNameNode
```

### Running Batch Ingestion to HDFS
The shell script **[`hdfs_ingest.sh`](hdfs_ingest.sh)** automates the entire ingestion lifecycle:
```bash
chmod +x hadoop_impala/hdfs_ingest.sh

# 1. Ingest raw datasets + partition students into HDFS
./hadoop_impala/hdfs_ingest.sh

# 2. Ingest and simulate real-time micro-batch LMS events stream
./hadoop_impala/hdfs_ingest.sh --stream
```

### Manual HDFS Verification Commands
```bash
# Check directory structure in HDFS
hdfs dfs -ls -R /edupredict

# Inspect partitioned student directories
hdfs dfs -ls /edupredict/staged/students

# Inspect simulated stream files
hdfs dfs -ls /edupredict/stream/lms_events
```

---

## 2. Apache Impala Server & SQL Analytics

Apache Impala connects to HDFS and the Hive Metastore to run sub-second interactive SQL queries without MapReduce overhead.

### Prerequisites
* Apache Impala daemon (`impalad`), StateStore (`statestored`), and Catalog (`catalogd`) running.
* `impala-shell` CLI client installed.

### Executing DDL Schema & Table Creation
Connect to the Impala daemon (default host `localhost` or custom cluster IP):
```bash
# Run DDL schema script to create database and external tables over HDFS
impala-shell -i localhost:21000 -f hadoop_impala/schema.sql
```
This registers:
1. `edupredict.students_raw` (external table mapped to `/edupredict/raw/students`)
2. `edupredict.students_partitioned` (partitioned by `department` and `enrollment_year` mapped to `/edupredict/staged/students`)
3. `edupredict.courses` (mapped to `/edupredict/raw/courses`)
4. `edupredict.attendance` (mapped to `/edupredict/raw/attendance`)
5. `edupredict.lms_activity` (mapped to `/edupredict/raw/lms_activity`)
6. `edupredict.student_risk_predictions` (mapped to `/edupredict/processed/predictions`)

### Recovering Partitions in Impala
After files are staged or uploaded to HDFS, register them in Impala's catalog:
```sql
USE edupredict;
ALTER TABLE students_partitioned RECOVER PARTITIONS;
INVALIDATE METADATA;
```

### Running Analytical SQL Queries
```bash
# Execute analytical benchmark queries
impala-shell -i localhost:21000 -f hadoop_impala/analytics_queries.sql
```
The query suite includes:
* **Query 1: Missing Data Audit** across all core student columns.
* **Query 2: Department-Level KPIs** (enrollment, average GPA, average attendance, logins).
* **Query 3: Early-Warning & Sudden-Drop At-Risk Detection** joining attendance streaks and LMS session times.
* **Query 4: Course Capacity & Utilization Analysis** identifying over-subscribed vs under-enrolled courses.
* **Query 5: Socioeconomic Tier Disparity Analysis**.

---

## 3. Offline / Local Development Helper Mode

If Hadoop daemons or Impala are not running on your local machine:
* The helper script **[`hdfs_pipeline.py`](hdfs_pipeline.py)** provides an **offline simulation mode**:
  ```bash
  python3 hadoop_impala/hdfs_pipeline.py --partition --stream --batches 3
  ```
* This stages Hive-style directory structures locally inside `hadoop_impala/staged_partitions/` (e.g. `department=Computer_Science/enrollment_year=2024/part-00000.csv`) and generates simulated stream files under `hadoop_impala/stream_events/`.
* *Note: Local staging mode is an auxiliary developer helper to allow code verification and grading on laptops without active Hadoop clusters; it complements rather than replaces the required enterprise Hadoop and Impala services.*
