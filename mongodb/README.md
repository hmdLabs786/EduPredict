# EduPredict — MongoDB (Compass & Shell)

This folder provides schema validation, indexes, and import scripts for the 8 EduPredict MongoDB collections:
`users`, `students`, `courses`, `attendance`, `lms_activity`, `predictions`, `alerts`, `support_tickets`.

## Option 1: MongoDB Shell (`mongosh`)
Run from the project root (`edupredict/`):
```bash
# 1. Create collections, $jsonSchema validators, and indexes
mongosh "mongodb://localhost:27017/edupredict" mongodb/schema_validation.js

# 2. Seed all 8 collections from /data/*.json and /data/processed/*.json
mongosh "mongodb://localhost:27017/edupredict" mongodb/seed_mongodb.js
```

## Option 2: Python (`pymongo`)
```bash
pip install pymongo
python3 mongodb/import_mongodb.py --uri "mongodb://localhost:27017" --db edupredict
```

## Option 3: MongoDB Compass (GUI)
1. Open **MongoDB Compass** and connect to `mongodb://localhost:27017`.
2. Click **Create Database**:
   - Database Name: `edupredict`
   - First Collection Name: `students`
3. Create the remaining collections (`users`, `courses`, `attendance`, `lms_activity`, `predictions`, `alerts`, `support_tickets`) or run `schema_validation.js` first in Compass's embedded **MONGOSH** tab.
4. For each collection, click **Add Data → Import JSON or CSV file**:
   - `students` ← `data/students.json` (or `.csv`)
   - `courses` ← `data/courses.json`
   - `attendance` ← `data/attendance.json`
   - `lms_activity` ← `data/lms_activity.json`
   - `predictions` ← `data/processed/student_predictions.json` (after running `analytics_ml/edupredict_ml_helper.py`)
5. Use Compass's **Validation** tab to inspect the `$jsonSchema` rules and **Indexes** tab to verify unique keys (`student_id`, `course_id`, `email`).
