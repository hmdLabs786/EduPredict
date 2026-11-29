#!/usr/bin/env bash
# =============================================================================
# EduPredict - HDFS Batch Ingestion & Stream Simulation Script
# =============================================================================
# Usage:
#   ./hadoop_impala/hdfs_ingest.sh              # Batch ingest + partition
#   ./hadoop_impala/hdfs_ingest.sh --stream     # Also simulate LMS event stream
# =============================================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"
DATA_DIR="$PROJECT_ROOT/data"
HDFS_BASE="/edupredict"

SIMULATE_STREAM=false
if [[ "${1:-}" == "--stream" ]]; then
  SIMULATE_STREAM=true
fi

echo "[1/4] Preparing partitioned staging data locally..."
python3 "$SCRIPT_DIR/hdfs_pipeline.py" --partition

if [[ "$SIMULATE_STREAM" == "true" ]]; then
  echo "[2/4] Simulating micro-batch LMS stream events..."
  python3 "$SCRIPT_DIR/hdfs_pipeline.py" --stream --batches 3
else
  echo "[2/4] Skipping stream simulation (pass --stream to enable)."
fi

if ! command -v hdfs >/dev/null 2>&1; then
  echo "[WARN] 'hdfs' CLI not found. Local staging is ready at:"
  echo "       - $SCRIPT_DIR/staged_partitions"
  echo "       Run this script on a Hadoop/HDFS node to push to $HDFS_BASE."
  exit 0
fi

echo "[3/4] Creating HDFS directory hierarchy under $HDFS_BASE..."
hdfs dfs -mkdir -p \
  "$HDFS_BASE/raw/students" \
  "$HDFS_BASE/raw/courses" \
  "$HDFS_BASE/raw/attendance" \
  "$HDFS_BASE/raw/lms_activity" \
  "$HDFS_BASE/staged/students" \
  "$HDFS_BASE/processed/predictions" \
  "$HDFS_BASE/stream/lms_events"

echo "[4/4] Uploading raw datasets and partitioned student files to HDFS..."
hdfs dfs -put -f "$DATA_DIR/students.csv" "$HDFS_BASE/raw/students/"
hdfs dfs -put -f "$DATA_DIR/courses.csv" "$HDFS_BASE/raw/courses/"
hdfs dfs -put -f "$DATA_DIR/attendance.csv" "$HDFS_BASE/raw/attendance/"
hdfs dfs -put -f "$DATA_DIR/lms_activity.csv" "$HDFS_BASE/raw/lms_activity/"
hdfs dfs -put -f "$SCRIPT_DIR/staged_partitions/"* "$HDFS_BASE/staged/students/"

if [[ "$SIMULATE_STREAM" == "true" && -d "$SCRIPT_DIR/stream_events" ]]; then
  hdfs dfs -put -f "$SCRIPT_DIR/stream_events/"*.jsonl "$HDFS_BASE/stream/lms_events/"
fi

if [[ -f "$DATA_DIR/processed/student_predictions.csv" ]]; then
  hdfs dfs -put -f "$DATA_DIR/processed/student_predictions.csv" "$HDFS_BASE/processed/predictions/"
fi

echo "[DONE] HDFS ingestion complete. Run Impala DDL: impala-shell -f $SCRIPT_DIR/schema.sql"
