# MongoDB Shell & Compass Guide (100-Student Cohort)

EduPredict stores live student records in MongoDB:
- **Database:** `edupredict`
- **Collection:** `students`

## 1. Seed & Verify via MongoDB Shell (`mongosh`)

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

## 2. Verify via MongoDB Compass

1. Connect to `mongodb://localhost:27017`.
2. Open the **`edupredict`** database and **`students`** collection.
3. Confirm **100** documents are listed.
4. In the **Filter** bar, run:
   - `{ "dropout_risk": 1 }` (shows the 9 high-risk students)
   - `{ "previous_semester_gpa": { "$lt": 2.0 } }`
5. In the **Aggregations** tab, group by `family_income_level` or `dropout_risk` to inspect average GPA and attendance.
