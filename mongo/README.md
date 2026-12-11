# MongoDB Shell & Compass Guide (100-Student Cohort)

EduPredict stores live student records in MongoDB:
- **Database:** `edupredict`
- **Collection:** `students`

## 1. Full Demo Seed (Recommended — 2 Institutions, 114 Users, 100 Students)

Run from the repository root using the Python virtual environment (generates Werkzeug password hashes matching Flask's `check_password_hash`):
```bash
.venv/bin/python ml/seed_full_demo.py
```

Seeded Demo Credentials (login by username, ID, or full name):
- **Admin:** `admin` / `admin123`
- **Teachers (10):** `tch100`–`tch109` (or `TCH100`–`TCH109`) / `teacher123`
- **Analysts (3):** `anl100`–`anl102` (or `ANL100`–`ANL102`) / `analyst123`
- **Students (100):** `stu1000`–`stu1099` (or `STU1000`–`STU1099`) / `student123`

## 2. Seed Cohort via MongoDB Shell (`mongosh`)

Run from the repository root:
```bash
mongosh mongodb://localhost:27017 mongo/seed_100_cohort.js
```

Useful `mongosh` commands:
```javascript
use edupredict
db.students.countDocuments({})
db.students.find({ dropout_risk: 1 }).limit(5)
```

## 3. Verify via MongoDB Compass

1. Connect to `mongodb://localhost:27017`.
2. Open the **`edupredict`** database and **`students`** collection.
3. Confirm **100** documents are listed (50 in `INST-101`, 50 in `INST-102`).
4. In the **Filter** bar, run:
   - `{ "dropout_risk": 1 }` (shows the 9 high-risk students)
   - `{ "previous_semester_gpa": { "$lt": 2.0 } }`
5. In the **Aggregations** tab, group by `family_income_level` or `dropout_risk` to inspect average GPA and attendance.
