#!/usr/bin/env python3
"""
HDFS Ingestion & Partitioning Helper for EduPredict.

Prepares Hive/Impala-compatible partitioned CSV files by (department, enrollment_year)
and simulates micro-batch/real-time LMS event streaming.

Supports --local-only mode (default if `hdfs` CLI is unavailable) so the pipeline
can be tested without starting heavy Hadoop daemons.
"""

from __future__ import annotations

import argparse
import csv
import json
import os
import random
import shutil
import subprocess
import time
from datetime import datetime, timezone
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = PROJECT_ROOT / "data"
STAGED_DIR = Path(__file__).resolve().parent / "staged_partitions"
STREAM_DIR = Path(__file__).resolve().parent / "stream_events"


def sanitize_partition_value(val: str | None) -> str:
    """Convert missing or spaced values into safe HDFS partition directory names."""
    if not val or not val.strip():
        return "UNKNOWN"
    return val.strip().replace(" ", "_")


def partition_students(data_dir: Path, staged_dir: Path) -> dict[str, int]:
    """Partition students.csv by department and enrollment_year."""
    students_csv = data_dir / "students.csv"
    if not students_csv.exists():
        raise FileNotFoundError(f"Missing {students_csv}. Run data/generate_data.py first.")

    if staged_dir.exists():
        shutil.rmtree(staged_dir)
    staged_dir.mkdir(parents=True, exist_ok=True)

    buckets: dict[tuple[str, str], list[dict[str, str]]] = {}
    with students_csv.open("r", encoding="utf-8", newline="") as f:
        reader = csv.DictReader(f)
        fieldnames = reader.fieldnames or []
        for row in reader:
            dept = sanitize_partition_value(row.get("department"))
            year = sanitize_partition_value(row.get("enrollment_year"))
            buckets.setdefault((dept, year), []).append(row)

    # Write partitioned CSVs (excluding partition columns or keeping full schema for raw)
    partition_counts: dict[str, int] = {}
    for (dept, year), rows in sorted(buckets.items()):
        part_path = staged_dir / f"department={dept}" / f"enrollment_year={year}"
        part_path.mkdir(parents=True, exist_ok=True)
        out_file = part_path / "part-00000.csv"
        with out_file.open("w", encoding="utf-8", newline="") as f:
            writer = csv.DictWriter(f, fieldnames=fieldnames)
            writer.writeheader()
            writer.writerows(rows)
        partition_counts[f"department={dept}/enrollment_year={year}"] = len(rows)

    return partition_counts


def push_to_hdfs(local_dir: Path, hdfs_target: str) -> None:
    """Upload staged files to HDFS if `hdfs` CLI is available."""
    if shutil.which("hdfs") is None:
        print("[INFO] `hdfs` CLI not found on PATH; skipping HDFS upload (local staging complete).")
        return

    subprocess.run(["hdfs", "dfs", "-mkdir", "-p", hdfs_target], check=True)
    subprocess.run(["hdfs", "dfs", "-put", "-f", str(local_dir / "*"), hdfs_target], check=True)
    print(f"[OK] Uploaded {local_dir} -> {hdfs_target}")


def simulate_lms_stream(batches: int = 3, events_per_batch: int = 10, delay_sec: float = 0.2) -> None:
    """Simulate real-time / micro-batch LMS clickstream events as JSONL files."""
    STREAM_DIR.mkdir(parents=True, exist_ok=True)
    actions = ["login", "video_watch", "quiz_attempt", "assignment_submit", "forum_post"]
    rng = random.Random(42)

    for batch_idx in range(1, batches + 1):
        ts = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
        out_file = STREAM_DIR / f"lms_events_batch_{batch_idx:03d}_{ts}.jsonl"
        with out_file.open("w", encoding="utf-8") as f:
            for _ in range(events_per_batch):
                event = {
                    "event_time": datetime.now(timezone.utc).isoformat(),
                    "student_id": f"STU{rng.randint(1, 1000):04d}",
                    "action": rng.choice(actions),
                    "duration_sec": rng.randint(15, 1800),
                    "device": rng.choice(["web", "mobile", "tablet"]),
                }
                f.write(json.dumps(event) + "\n")
        print(f"[STREAM] Wrote {events_per_batch} events -> {out_file.name}")
        if batch_idx < batches:
            time.sleep(delay_sec)


def main() -> None:
    parser = argparse.ArgumentParser(description="EduPredict HDFS ingestion & stream simulator")
    parser.add_argument("--partition", action="store_true", help="Partition students.csv by department/year")
    parser.add_argument("--hdfs-upload", action="store_true", help="Attempt upload to HDFS if available")
    parser.add_argument("--stream", action="store_true", help="Simulate micro-batch LMS stream events")
    parser.add_argument("--batches", type=int, default=3, help="Number of stream batches")
    args = parser.parse_args()

    if not args.partition and not args.stream:
        args.partition = True

    if args.partition:
        counts = partition_students(DATA_DIR, STAGED_DIR)
        print(f"[OK] Created {len(counts)} partitions under {STAGED_DIR}")
        if args.hdfs_upload:
            push_to_hdfs(STAGED_DIR, "/edupredict/staged/students")

    if args.stream:
        simulate_lms_stream(batches=args.batches)
        if args.hdfs_upload:
            push_to_hdfs(STREAM_DIR, "/edupredict/stream/lms_events")


if __name__ == "__main__":
    main()
