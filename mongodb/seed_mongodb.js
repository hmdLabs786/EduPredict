// =============================================================================
// EduPredict - MongoDB Seed & Import Script (mongosh)
// =============================================================================
// Run from project root:
//   mongosh "mongodb://localhost:27017/edupredict" mongodb/seed_mongodb.js
// =============================================================================

const fs = require("fs");
const path = require("path");

const eduDb = db.getSiblingDB("edupredict");
const dataDir = path.resolve("data");
const processedDir = path.join(dataDir, "processed");

function loadJson(filePath) {
  if (!fs.existsSync(filePath)) {
    print(`[WARN] File not found: ${filePath}`);
    return [];
  }
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function replaceCollection(name, docs) {
  if (!docs || docs.length === 0) {
    print(`[SKIP] No documents for '${name}'.`);
    return;
  }
  eduDb[name].deleteMany({});
  eduDb[name].insertMany(docs);
  print(`[SEEDED] ${name}: ${docs.length} documents`);
}

// 1. Core datasets from /data/*.json
replaceCollection("students", loadJson(path.join(dataDir, "students.json")));
replaceCollection("courses", loadJson(path.join(dataDir, "courses.json")));
replaceCollection("attendance", loadJson(path.join(dataDir, "attendance.json")));
replaceCollection("lms_activity", loadJson(path.join(dataDir, "lms_activity.json")));

// 2. ML predictions (if analytics_ml pipeline has been run)
const predictions = loadJson(path.join(processedDir, "student_predictions.json"));
replaceCollection("predictions", predictions);

// 3. Portal Users
const users = [
  { user_id: "USR001", email: "admin@edupredict.edu", full_name: "Dr. Elena Vance", role: "admin", department: null, is_active: true },
  { user_id: "USR002", email: "advisor.cs@edupredict.edu", full_name: "Marcus Chen", role: "advisor", department: "Computer Science", is_active: true },
  { user_id: "USR003", email: "advisor.ds@edupredict.edu", full_name: "Priya Nair", role: "advisor", department: "Data Science", is_active: true },
  { user_id: "USR004", email: "faculty.cs@edupredict.edu", full_name: "Prof. Alan Brooks", role: "faculty", department: "Computer Science", is_active: true },
  { user_id: "USR005", email: "stu0001@edupredict.edu", full_name: "Elijah Jackson", role: "student", department: "Computer Science", is_active: true }
];
replaceCollection("users", users);

// 4. Early-Warning Alerts (derived from predictions if available, else sample)
const nowIso = new Date().toISOString();
let alerts = [];
if (predictions.length > 0) {
  const highRisk = predictions.filter(p => p.risk_tier === "High" || p.is_anomaly === 1).slice(0, 25);
  alerts = highRisk.map((p, i) => ({
    alert_id: `ALT${String(i + 1).padStart(4, "0")}`,
    student_id: p.student_id,
    severity: p.risk_score >= 80 ? "critical" : "high",
    reason: p.is_anomaly ? "Anomalous drop in attendance/LMS engagement" : "High dropout risk score",
    status: i % 3 === 0 ? "acknowledged" : "open",
    created_at: nowIso
  }));
} else {
  alerts = [
    { alert_id: "ALT0001", student_id: "STU0012", severity: "critical", reason: "Missed 9 consecutive classes and 0 weekly logins", status: "open", created_at: nowIso },
    { alert_id: "ALT0002", student_id: "STU0045", severity: "high", reason: "Sudden GPA/attendance divergence anomaly", status: "acknowledged", created_at: nowIso }
  ];
}
replaceCollection("alerts", alerts);

// 5. Support Tickets
const tickets = [
  {
    ticket_id: "TKT0001",
    student_id: alerts[0] ? alerts[0].student_id : "STU0012",
    assigned_advisor: "USR002",
    category: "attendance",
    priority: "high",
    status: "in_progress",
    notes: "Scheduled 1-on-1 check-in regarding missed lectures.",
    created_at: nowIso
  },
  {
    ticket_id: "TKT0002",
    student_id: alerts[1] ? alerts[1].student_id : "STU0045",
    assigned_advisor: "USR003",
    category: "academic",
    priority: "medium",
    status: "open",
    notes: "Recommended peer tutoring and LMS study plan.",
    created_at: nowIso
  }
];
replaceCollection("support_tickets", tickets);

print("[DONE] MongoDB seeding complete.");
