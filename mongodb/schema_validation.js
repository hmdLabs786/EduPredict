// =============================================================================
// EduPredict - MongoDB Schema Validation & Indexes (mongosh)
// =============================================================================
// Run with:
//   mongosh "mongodb://localhost:27017/edupredict" mongodb/schema_validation.js
// =============================================================================

const dbName = "edupredict";
const eduDb = db.getSiblingDB(dbName);

function ensureValidatedCollection(name, jsonSchema) {
  const exists = eduDb.getCollectionNames().includes(name);
  if (!exists) {
    eduDb.createCollection(name, {
      validator: { $jsonSchema: jsonSchema },
      validationLevel: "moderate",
      validationAction: "warn"
    });
    print(`[CREATED] Collection '${name}' with schema validation.`);
  } else {
    eduDb.runCommand({
      collMod: name,
      validator: { $jsonSchema: jsonSchema },
      validationLevel: "moderate",
      validationAction: "warn"
    });
    print(`[UPDATED] Validator for collection '${name}'.`);
  }
}

// 1. users (portal authentication & roles)
ensureValidatedCollection("users", {
  bsonType: "object",
  required: ["user_id", "email", "role", "full_name"],
  properties: {
    user_id: { bsonType: "string" },
    email: { bsonType: "string" },
    full_name: { bsonType: "string" },
    role: { enum: ["admin", "faculty", "advisor", "student"] },
    department: { bsonType: ["string", "null"] },
    is_active: { bsonType: "bool" }
  }
});
eduDb.users.createIndex({ email: 1 }, { unique: true });
eduDb.users.createIndex({ user_id: 1 }, { unique: true });

// 2. students
ensureValidatedCollection("students", {
  bsonType: "object",
  required: ["student_id"],
  properties: {
    student_id: { bsonType: "string" },
    name: { bsonType: ["string", "null"] },
    age: { bsonType: ["int", "double", "null"], minimum: 16, maximum: 80 },
    gender: { bsonType: ["string", "null"] },
    department: { bsonType: ["string", "null"] },
    enrollment_year: { bsonType: ["int", "null"] },
    gpa: { bsonType: ["double", "int", "null"], minimum: 0.0, maximum: 4.0 },
    socioeconomic_tier: { bsonType: ["string", "null"] }
  }
});
eduDb.students.createIndex({ student_id: 1 }, { unique: true });
eduDb.students.createIndex({ department: 1, enrollment_year: 1 });

// 3. courses
ensureValidatedCollection("courses", {
  bsonType: "object",
  required: ["course_id"],
  properties: {
    course_id: { bsonType: "string" },
    course_name: { bsonType: ["string", "null"] },
    department: { bsonType: ["string", "null"] },
    semester: { bsonType: ["string", "null"] },
    enrolled_count: { bsonType: ["int", "null"], minimum: 0 },
    capacity: { bsonType: ["int", "null"], minimum: 1 }
  }
});
eduDb.courses.createIndex({ course_id: 1 }, { unique: true });
eduDb.courses.createIndex({ department: 1, semester: 1 });

// 4. attendance
ensureValidatedCollection("attendance", {
  bsonType: "object",
  required: ["student_id", "course_id"],
  properties: {
    student_id: { bsonType: "string" },
    course_id: { bsonType: "string" },
    attendance_pct: { bsonType: ["double", "int", "null"], minimum: 0.0, maximum: 100.0 },
    missed_classes_streak: { bsonType: ["int", "null"], minimum: 0 }
  }
});
eduDb.attendance.createIndex({ student_id: 1, course_id: 1 }, { unique: true });
eduDb.attendance.createIndex({ course_id: 1 });

// 5. lms_activity
ensureValidatedCollection("lms_activity", {
  bsonType: "object",
  required: ["student_id"],
  properties: {
    student_id: { bsonType: "string" },
    weekly_logins: { bsonType: ["int", "null"], minimum: 0 },
    avg_session_mins: { bsonType: ["double", "int", "null"], minimum: 0.0 },
    assignments_submitted: { bsonType: ["int", "null"], minimum: 0 },
    late_submissions: { bsonType: ["int", "null"], minimum: 0 }
  }
});
eduDb.lms_activity.createIndex({ student_id: 1 }, { unique: true });

// 6. predictions (ML risk, GPA, anomaly scores)
ensureValidatedCollection("predictions", {
  bsonType: "object",
  required: ["student_id", "risk_score", "risk_tier"],
  properties: {
    student_id: { bsonType: "string" },
    predicted_gpa: { bsonType: ["double", "int", "null"] },
    risk_score: { bsonType: ["double", "int"], minimum: 0, maximum: 100 },
    dropout_probability: { bsonType: ["double", "int"] },
    risk_tier: { enum: ["Low", "Medium", "High"] },
    anomaly_score: { bsonType: ["double", "int", "null"] },
    is_anomaly: { bsonType: ["bool", "int", "null"] }
  }
});
eduDb.predictions.createIndex({ student_id: 1 }, { unique: true });
eduDb.predictions.createIndex({ risk_tier: 1, risk_score: -1 });

// 7. alerts (automated early-warning alerts)
ensureValidatedCollection("alerts", {
  bsonType: "object",
  required: ["alert_id", "student_id", "severity", "status"],
  properties: {
    alert_id: { bsonType: "string" },
    student_id: { bsonType: "string" },
    severity: { enum: ["low", "medium", "high", "critical"] },
    reason: { bsonType: "string" },
    status: { enum: ["open", "acknowledged", "resolved"] },
    created_at: { bsonType: "string" }
  }
});
eduDb.alerts.createIndex({ alert_id: 1 }, { unique: true });
eduDb.alerts.createIndex({ student_id: 1, status: 1 });

// 8. support_tickets (advisor interventions)
ensureValidatedCollection("support_tickets", {
  bsonType: "object",
  required: ["ticket_id", "student_id", "assigned_advisor", "status"],
  properties: {
    ticket_id: { bsonType: "string" },
    student_id: { bsonType: "string" },
    assigned_advisor: { bsonType: "string" },
    category: { enum: ["academic", "attendance", "financial", "mental_health", "technical"] },
    priority: { enum: ["low", "medium", "high"] },
    status: { enum: ["open", "in_progress", "closed"] },
    notes: { bsonType: "string" },
    created_at: { bsonType: "string" }
  }
});
eduDb.support_tickets.createIndex({ ticket_id: 1 }, { unique: true });
eduDb.support_tickets.createIndex({ student_id: 1, status: 1 });

print("[DONE] All 8 EduPredict MongoDB collections validated and indexed.");
