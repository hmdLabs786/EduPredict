#!/usr/bin/env bash
set -euo pipefail

# EduPredict — Upload the 100-student cohort CSV to Hadoop HDFS
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(dirname "$SCRIPT_DIR")"
LOCAL_CSV="$REPO_ROOT/data/students_100.csv"
HDFS_DIR="/edupredict/raw/students_100"
HDFS_FILE="$HDFS_DIR/students_100.csv"

if [[ ! -f "$LOCAL_CSV" ]]; then
  echo "Error: $LOCAL_CSV not found." >&2
  exit 1
fi

echo "Creating HDFS directory: $HDFS_DIR"
hdfs dfs -mkdir -p "$HDFS_DIR"

echo "Uploading $LOCAL_CSV -> $HDFS_FILE"
hdfs dfs -put -f "$LOCAL_CSV" "$HDFS_FILE"

echo "Verifying HDFS file..."
hdfs dfs -ls "$HDFS_DIR"
hdfs dfs -head "$HDFS_FILE"
