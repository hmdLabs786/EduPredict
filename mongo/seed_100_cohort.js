// EduPredict — Seed 100-student cohort into MongoDB (`edupredict.students`)
// Usage: mongosh mongodb://localhost:27017 mongo/seed_100_cohort.js

const fs = require("fs");
const path = require("path");

const csvPath = path.resolve(__dirname, "..", "data", "students_100.csv");
const raw = fs.readFileSync(csvPath, "utf8").trim();
const lines = raw.split(/\r?\n/);
const headers = lines[0].split(",");

const intFields = new Set(["age", "lms_login_frequency_per_week", "dropout_risk"]);
const floatFields = new Set([
  "attendance_rate",
  "avg_test_score",
  "assignments_submitted_pct",
  "study_hours_per_week",
  "previous_semester_gpa",
]);

const docs = lines.slice(1).map((line) => {
  const values = line.split(",");
  const doc = {};
  headers.forEach((h, idx) => {
    const val = values[idx];
    if (intFields.has(h)) {
      doc[h] = parseInt(val, 10);
    } else if (floatFields.has(h)) {
      doc[h] = parseFloat(val);
    } else {
      doc[h] = val;
    }
  });
  return doc;
});

const edupredictDb = db.getSiblingDB("edupredict");
const students = edupredictDb.getCollection("students");

students.createIndex({ student_id: 1 }, { unique: true });

// Clear existing cohort and insert the clean 100-student cohort
students.deleteMany({});
const insertRes = students.insertMany(docs);
print(`Inserted ${Object.keys(insertRes.insertedIds).length} documents into edupredict.students`);

// Verification queries
const totalCount = students.countDocuments({});
const highRiskCount = students.countDocuments({ dropout_risk: 1 });
print(`Total documents: ${totalCount}`);
print(`High-risk students (dropout_risk = 1): ${highRiskCount}`);

print("\nGPA & Attendance summary by dropout_risk:");
const summary = students.aggregate([
  {
    $group: {
      _id: "$dropout_risk",
      count: { $sum: 1 },
      avg_gpa: { $avg: "$previous_semester_gpa" },
      avg_attendance: { $avg: "$attendance_rate" },
    },
  },
  { $sort: { _id: 1 } },
]).toArray();
printjson(summary);
