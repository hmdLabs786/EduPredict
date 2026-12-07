# Hadoop HDFS Ingestion (100-Student Cohort)

This folder uploads the clean 100-student cohort (`data/students_100.csv`) into Hadoop HDFS under `/edupredict/raw/students_100/students_100.csv` so Apache Impala and PySpark can query it.

## Usage
```bash
chmod +x hadoop/ingest_100_cohort.sh
./hadoop/ingest_100_cohort.sh
```

## Manual Verification
```bash
hdfs dfs -ls /edupredict/raw/students_100
hdfs dfs -cat /edupredict/raw/students_100/students_100.csv | wc -l
```
Expected output: `101` lines (1 header + 100 student rows).
