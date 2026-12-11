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

const docs = lines.slice(1).map((line, lineIdx) => {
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
  const instId = lineIdx < 50 ? "INST-101" : "INST-102";
  doc.institution_id = instId;
  doc.school_id = instId;
  doc.class_id = doc.class_name;
  return doc;
});

const edupredictDb = db.getSiblingDB("edupredict");

// Seed default institutions
const institutions = edupredictDb.getCollection("institutions");
institutions.createIndex({ institution_id: 1 }, { unique: true });

const defaultInstitutions = [
  {
    institution_id: "INST-101",
    name: "Karachi Model Collegiate",
    type: "College",
    city: "Karachi",
    address: "Block 6, PECHS, Karachi",
    contact_email: "info@kmc.edu.pk",
    classes: ["Grade 8", "Grade 9", "Grade 10"],
    created_at: new Date(),
  },
  {
    institution_id: "INST-102",
    name: "Apex Science Academy",
    type: "School",
    city: "Karachi",
    address: "Gulshan-e-Iqbal, Block 13-D, Karachi",
    contact_email: "admin@apexacademy.edu.pk",
    classes: ["Grade 8", "Grade 9", "Grade 10"],
    created_at: new Date(),
  },
];

defaultInstitutions.forEach((inst) => {
  institutions.updateOne(
    { institution_id: inst.institution_id },
    { $setOnInsert: inst },
    { upsert: true }
  );
});
print(`Seeded ${institutions.countDocuments({})} institutions into edupredict.institutions`);

// Seed 100-student cohort mapped to INST-101
const students = edupredictDb.getCollection("students");
students.createIndex({ student_id: 1 }, { unique: true });

students.deleteMany({});
const insertRes = students.insertMany(docs);
print(`Inserted ${Object.keys(insertRes.insertedIds).length} documents into edupredict.students`);

// Verification queries
const totalCount = students.countDocuments({});
const highRiskCount = students.countDocuments({ dropout_risk: 1 });
print(`Total documents: ${totalCount}`);
print(`High-risk students (dropout_risk = 1): ${highRiskCount}`);

print("\nStudents by institution_id & class_name:");
printjson(
  students.aggregate([
    { $group: { _id: { institution_id: "$institution_id", class_name: "$class_name" }, count: { $sum: 1 } } },
    { $sort: { "_id.class_name": 1 } },
  ]).toArray()
);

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
