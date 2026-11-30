# EduPredict — MongoDB (Compass GUI & Shell)

This directory contains schema validation scripts, indexing rules, seed datasets, and PyMongo importers for EduPredict's operational NoSQL database.

---

## Required Database Architecture

MongoDB serves as the low-latency operational database powering role-based authentication, student profiles, diagnostic alerts, and intervention support tickets across 8 collections:

| Collection | Description | Primary Key / Index |
| :--- | :--- | :--- |
| `users` | Role-Based Access Control (Admin, Teacher, Student, Analyst) | `email` (unique), `user_id` |
| `students` | Core demographic records, GPA, department, year | `student_id` (unique), `department` |
| `courses` | Course catalog, semester offerings, capacities | `course_id` (unique), `department` |
| `attendance` | Course-level attendance percentages and missed streaks | `(student_id, course_id)` compound |
| `lms_activity` | Weekly logins, session minutes, late task ratios | `student_id` (unique) |
| `predictions` | ML-engineered risk scores, predicted GPA, anomalies | `student_id` (unique), `risk_tier` |
| `alerts` | Actionable early-warning flags for at-risk cases | `alert_id` (unique), `student_id` |
| `support_tickets` | Intervention workflow tickets assigned to advisors | `ticket_id` (unique), `status` |

---

## 1. Installing & Starting MongoDB on Linux Mint / Ubuntu

If MongoDB is not yet installed on your machine:
```bash
# 1. Import official MongoDB public GPG key & repo (Ubuntu 24.04 / Mint 22 compatible)
curl -fsSL https://www.mongodb.org/static/pgp/server-7.0.asc | sudo gpg -o /usr/share/keyrings/mongodb-server-7.0.gpg --dearmor
echo "deb [ arch=amd64,arm64 signed-by=/usr/share/keyrings/mongodb-server-7.0.gpg ] https://repo.mongodb.org/apt/ubuntu noble/mongodb-org/7.0 multiverse" | sudo tee /etc/apt/sources.list.d/mongodb-org-7.0.list

# 2. Update packages and install MongoDB Community Server & Shell
sudo apt update
sudo apt install -y mongodb-org mongodb-mongosh

# 3. Start and enable MongoDB service
sudo systemctl daemon-reload
sudo systemctl start mongod
sudo systemctl enable mongod

# 4. Verify service is running
sudo systemctl status mongod
```

---

## 2. Option A: Using MongoDB Compass (GUI)

MongoDB Compass is the official GUI for querying, aggregating, and inspecting MongoDB data.

### Step-by-Step Compass Setup:
1. **Download & Launch Compass**:
   * Install via `.deb` package from [MongoDB Compass Download Center](https://www.mongodb.com/try/download/compass) or package manager:
     ```bash
     sudo apt install -y mongodb-compass
     mongodb-compass &
     ```
2. **Connect to Database**:
   * In the connection bar, enter:
     ```text
     mongodb://localhost:27017
     ```
   * Click **Connect**.
3. **Create Database**:
   * Click the **+ Create database** button:
     * **Database Name**: `edupredict`
     * **Collection Name**: `students`
4. **Import Seed Data via Compass GUI**:
   * Open the `edupredict` database. For each collection, click **Add Data → Import JSON or CSV**:
     * `students` ← Select `data/students.json`
     * `courses` ← Select `data/courses.json`
     * `attendance` ← Select `data/attendance.json`
     * `lms_activity` ← Select `data/lms_activity.json`
     * `predictions` ← Select `data/processed/student_predictions.json`
5. **Inspect Schema Validation**:
   * Run `schema_validation.js` via the embedded **_MONGOSH_** terminal panel at the bottom of Compass:
     ```javascript
     load("mongodb/schema_validation.js")
     ```
   * Click on the **Validation** tab in any collection (e.g. `students` or `users`) to view the enforced `$jsonSchema` document structure rules.
6. **Query & Filter Data**:
   * In Compass Filter Bar, try queries such as:
     * High-Risk Students: `{ "risk_tier": "High" }`
     * Flagged Anomalies: `{ "is_anomaly": 1 }`
     * Computer Science Cohort: `{ "department": "Computer Science" }`

---

## 3. Option B: Using MongoDB Shell (`mongosh`)

Execute directly from the project root (`edupredict/`):

```bash
# 1. Create collections, apply $jsonSchema validators, and build unique indexes
mongosh "mongodb://localhost:27017/edupredict" mongodb/schema_validation.js

# 2. Seed all 8 collections directly from project JSON datasets
mongosh "mongodb://localhost:27017/edupredict" mongodb/seed_mongodb.js
```

### Verification in `mongosh`:
```javascript
use edupredict;
show collections;
db.students.countDocuments();       // Returns 100
db.predictions.countDocuments();    // Returns 100
db.alerts.find({ severity: "critical" }).pretty();
```

---

## 4. Option C: Using Python (`pymongo`)

The Python importer reads the `/data` and `/data/processed` outputs and populates MongoDB:
```bash
# Install PyMongo driver
pip install pymongo

# Run importer
python3 mongodb/import_mongodb.py --uri "mongodb://localhost:27017" --db edupredict
```

---

## 5. Offline Fallback Helper Mode

* If MongoDB daemon (`mongod`) is not running on your laptop, the web application (`web_app/server.py`) automatically falls back to reading `/data/*.csv` and `/data/processed/*.json`, storing newly created alerts and support tickets in `web_app/local_state.json`.
* *Note: This local JSON fallback is strictly an auxiliary development helper so students can demo the front-end without a live MongoDB instance; running real MongoDB (via Compass or `mongosh`) is the required database tier for production and institutional deployment.*
