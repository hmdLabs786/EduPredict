"use strict";

const state = {
  user: null,
  activeView: "dashboard",
};

const ROLE_NAV = {
  admin: [
    { id: "dashboard", label: "Analytics Dashboard" },
    { id: "students", label: "Student Predictions" },
    { id: "analyst", label: "Course Demand" },
    { id: "pipeline", label: "Ingestion & Pipeline" },
    { id: "alerts-support", label: "Alerts & Support" },
    { id: "admin", label: "Admin Governance" },
  ],
  teacher: [
    { id: "dashboard", label: "Analytics Dashboard" },
    { id: "students", label: "Student Risk & GPA" },
    { id: "alerts-support", label: "Alerts & Support" },
  ],
  student: [
    { id: "student-self", label: "My Academic Status" },
    { id: "alerts-support", label: "My Alerts & Support" },
  ],
  analyst: [
    { id: "dashboard", label: "Analytics Dashboard" },
    { id: "analyst", label: "Course Demand & Exports" },
    { id: "students", label: "Predictions Explorer" },
    { id: "pipeline", label: "Pipeline & Metrics" },
  ],
};

const VIEW_TITLES = {
  dashboard: ["Main Analytics Dashboard", "KPIs, risk tiers, GPA trends, and anomalies"],
  students: ["Student Predictions & Risk Table", "Search and filter by department, risk tier, or anomaly"],
  "student-self": ["My Academic & Engagement Overview", "Personal GPA, attendance, and early-warning status"],
  analyst: ["Course Demand Forecasting & Exports", "Capacity utilization and downloadable CSV datasets"],
  pipeline: ["Data Ingestion & ML Pipeline Status", "HDFS partitions, LMS stream batches, and model evaluation"],
  "alerts-support": ["Alerts & Support Center", "Early-warning notifications and advisor support tickets"],
  admin: ["Admin Governance", "Alert threshold rules and portal user directory"],
};

async function api(url, options = {}) {
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || "Request failed");
  }
  return res.json();
}

function el(id) {
  return document.getElementById(id);
}

function badgeClass(tier) {
  const t = String(tier || "").toLowerCase();
  if (t === "high" || t === "critical" || t === "over-subscribed") return "badge-high";
  if (t === "medium" || t === "high demand") return "badge-medium";
  return "badge-low";
}

function renderBarRows(container, rows, maxVal, colorFn) {
  container.innerHTML = rows
    .map((r) => {
      const pct = Math.min(100, Math.max(2, (r.value / (maxVal || 1)) * 100));
      const cls = colorFn ? colorFn(r) : "";
      return `
        <div class="bar-row">
          <span title="${r.label}">${r.label}</span>
          <div class="bar-track"><div class="bar-fill ${cls}" style="width:${pct.toFixed(1)}%"></div></div>
          <strong>${r.display}</strong>
        </div>`;
    })
    .join("");
}

async function login(payload) {
  const errEl = el("login-error");
  errEl.classList.add("hidden");
  try {
    const { user } = await api("/api/login", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    state.user = user;
    el("login-screen").classList.add("hidden");
    el("app-shell").classList.remove("hidden");
    setupShell();
  } catch (err) {
    errEl.textContent = err.message;
    errEl.classList.remove("hidden");
  }
}

async function setupShell() {
  const { user } = state;
  el("user-name").textContent = user.full_name;
  el("user-dept").textContent = user.department || "Institution";
  el("user-role-badge").textContent = user.role;

  const health = await api("/api/health");
  el("data-source-pill").textContent = `Source: ${health.data_source} (${health.students_count} students)`;

  const navItems = ROLE_NAV[user.role] || ROLE_NAV.student;
  if (user.student_id) {
    el("tkt-student-id").value = user.student_id;
  }
  const navEl = el("sidebar-nav");
  navEl.innerHTML = navItems
    .map((item) => `<button class="nav-item" data-view="${item.id}">${item.label}</button>`)
    .join("");

  navEl.querySelectorAll(".nav-item").forEach((btn) => {
    btn.addEventListener("click", () => switchView(btn.dataset.view));
  });

  switchView(navItems[0].id);
}

function switchView(viewId) {
  state.activeView = viewId;
  document.querySelectorAll(".view-section").forEach((s) => s.classList.add("hidden"));
  el(`view-${viewId}`).classList.remove("hidden");

  document.querySelectorAll(".nav-item").forEach((b) => {
    b.classList.toggle("active", b.dataset.view === viewId);
  });

  const [title, sub] = VIEW_TITLES[viewId] || ["EduPredict", ""];
  el("view-title").textContent = title;
  el("view-subtitle").textContent = sub;

  if (viewId === "dashboard") loadDashboard();
  if (viewId === "students") loadStudentsTable();
  if (viewId === "student-self") loadStudentSelf();
  if (viewId === "analyst") loadCourseDemand();
  if (viewId === "pipeline") loadPipeline();
  if (viewId === "alerts-support") loadAlertsAndTickets();
  if (viewId === "admin") loadAdmin();
}

async function loadDashboard() {
  const [overview, coursesData] = await Promise.all([api("/api/overview"), api("/api/courses")]);
  const k = overview.kpis;
  el("kpi-grid").innerHTML = [
    ["Total Students", k.total_students],
    ["Average GPA", k.avg_gpa],
    ["Avg Attendance", `${k.avg_attendance_pct}%`],
    ["High-Risk Students", k.high_risk_students],
    ["Anomalies Flagged", k.anomalies_flagged],
    ["Open Alerts", k.open_alerts],
  ]
    .map(([label, val]) => `<div class="kpi-card"><div class="kpi-label">${label}</div><div class="kpi-value">${val}</div></div>`)
    .join("");

  const rd = overview.risk_distribution;
  renderBarRows(
    el("chart-risk-tiers"),
    [
      { label: "Low Risk", value: rd.Low, display: rd.Low, cls: "success" },
      { label: "Medium Risk", value: rd.Medium, display: rd.Medium, cls: "warning" },
      { label: "High Risk", value: rd.High, display: rd.High, cls: "danger" },
    ],
    k.total_students,
    (r) => r.cls
  );

  renderBarRows(
    el("chart-dept-stats"),
    overview.department_stats.map((d) => ({
      label: d.department,
      value: d.avg_gpa,
      display: `${d.avg_gpa} / ${d.avg_attendance}%`,
    })),
    4.0
  );

  renderBarRows(
    el("chart-course-demand"),
    coursesData.courses.slice(0, 6).map((c) => ({
      label: `${c.course_id}`,
      value: c.forecast_utilization_pct,
      display: `${c.forecast_utilization_pct}%`,
    })),
    110,
    (r) => (r.value >= 95 ? "danger" : r.value >= 80 ? "warning" : "success")
  );

  renderBarRows(
    el("chart-anomalies"),
    overview.department_stats.map((d) => ({
      label: d.department,
      value: d.anomalies,
      display: d.anomalies,
    })),
    Math.max(...overview.department_stats.map((d) => d.anomalies), 1),
    () => "danger"
  );
}

async function loadStudentsTable() {
  const search = encodeURIComponent(el("filter-search").value.trim());
  const dept = encodeURIComponent(el("filter-dept").value);
  const risk = encodeURIComponent(el("filter-risk").value);
  const anom = el("filter-anomaly").checked;
  const data = await api(`/api/students?search=${search}&department=${dept}&risk_tier=${risk}&anomaly_only=${anom}&limit=100`);

  const tbody = el("students-tbody");
  tbody.innerHTML = data.students
    .map(
      (s) => `
      <tr data-sid="${s.student_id}">
        <td><strong>${s.student_id}</strong></td>
        <td>${s.name}</td>
        <td>${s.department}</td>
        <td>${s.actual_gpa} <span class="muted">(${s.predicted_gpa})</span></td>
        <td>${s.avg_attendance_pct}%</td>
        <td>${s.weekly_logins}</td>
        <td>${s.risk_score}</td>
        <td><span class="badge ${badgeClass(s.risk_tier)}">${s.risk_tier}</span></td>
        <td><span class="muted" style="font-size:0.8rem;">${s.primary_risk_driver || "Normal"}</span></td>
        <td>${s.is_anomaly ? '<span class="badge badge-high">Anomaly</span>' : '<span class="muted">Normal</span>'}</td>
      </tr>`
    )
    .join("");

  tbody.querySelectorAll("tr").forEach((tr) => {
    tr.addEventListener("click", () => openStudentModal(tr.dataset.sid));
  });
}

async function openStudentModal(sid) {
  const data = await api(`/api/student/${sid}`);
  const p = data.profile;
  el("modal-student-title").textContent = `${p.student_id} — ${p.name}`;

  const anomSection = p.is_anomaly
    ? `<div class="item-card" style="border-color: #fca5a5; background: #fff5f5;">
         <div>
           <strong style="color: #b91c1c;">Anomaly Diagnosis: ${p.anomaly_reason || "Statistical Outlier"}</strong>
           <div class="muted">Anomaly score: ${p.anomaly_score} (Diverges significantly from peer cohort baseline)</div>
         </div>
         <span class="badge badge-high">Outlier</span>
       </div>`
    : "";

  const recSection = p.recommended_action
    ? `<div class="item-card" style="background: #f0fdf4; border-color: #bbf7d0;">
         <div>
           <strong style="color: #166534;">Recommended Intervention:</strong>
           <div class="muted">${p.recommended_action}</div>
         </div>
       </div>`
    : "";

  el("modal-student-body").innerHTML = `
    <div class="item-card">
      <div><strong>Department:</strong> ${p.department} (${p.enrollment_year})</div>
      <span class="badge ${badgeClass(p.risk_tier)}">${p.risk_tier} Risk (${p.risk_score})</span>
    </div>
    <div class="item-card">
      <div><strong>Primary Risk Driver:</strong> ${p.primary_risk_driver || "Normal Engagement"}</div>
      <div class="muted">Dropout Probability: <strong>${Math.round(p.dropout_probability * 100)}%</strong></div>
    </div>
    ${anomSection}
    ${recSection}
    <p class="muted">Actual GPA: <strong>${p.actual_gpa}</strong> | Predicted GPA: <strong>${p.predicted_gpa}</strong> | Avg Attendance: <strong>${p.avg_attendance_pct}%</strong> | Weekly Logins: <strong>${p.weekly_logins}</strong></p>
    <h4>Course Attendance Records</h4>
    ${data.attendance_records
      .map((a) => `<div class="item-card"><span>${a.course_id}</span><span>${a.attendance_pct || "N/A"}% (missed streak: ${a.missed_classes_streak || 0})</span></div>`)
      .join("")}
    <div class="modal-actions">
      <button id="modal-intervene-btn" class="btn btn-primary btn-sm" data-sid="${p.student_id}">Open Intervention Ticket</button>
    </div>
  `;

  el("student-modal").classList.remove("hidden");

  const interveneBtn = el("modal-intervene-btn");
  if (interveneBtn) {
    interveneBtn.addEventListener("click", () => {
      el("student-modal").classList.add("hidden");
      switchView("alerts-support");
      el("tkt-student-id").value = p.student_id;
      el("tkt-subject").value = `Intervention for ${p.student_id} (${p.primary_risk_driver || "Academic Support"})`;
      el("tkt-notes").value = `Recommended action: ${p.recommended_action || "Advisor outreach required."}`;
    });
  }
}

async function loadStudentSelf() {
  const sid = state.user.student_id || "STU0001";
  const data = await api(`/api/student/${sid}`);
  const p = data.profile;
  el("student-self-kpis").innerHTML = [
    ["My GPA", p.actual_gpa],
    ["Predicted GPA", p.predicted_gpa],
    ["Avg Attendance", `${p.avg_attendance_pct}%`],
    ["Weekly LMS Logins", p.weekly_logins],
    ["Risk Status", p.risk_tier],
  ]
    .map(([l, v]) => `<div class="kpi-card"><div class="kpi-label">${l}</div><div class="kpi-value">${v}</div></div>`)
    .join("");

  el("student-self-courses").innerHTML = data.attendance_records
    .map((a) => `<div class="item-card"><strong>${a.course_id}</strong><span>${a.attendance_pct || "N/A"}% attendance</span></div>`)
    .join("");

  const advice = p.recommended_action
    ? `<div class="item-card" style="background: #f0fdf4; border-color: #bbf7d0;">
         <div>
           <strong style="color: #166534;">Diagnostic Guidance:</strong>
           <div class="muted">${p.recommended_action}</div>
         </div>
       </div>`
    : "";

  el("student-self-alerts").innerHTML = `
    ${advice}
    ${data.alerts.length
      ? data.alerts.map((a) => `<div class="item-card"><span>${a.reason}</span><span class="badge ${badgeClass(a.severity)}">${a.status}</span></div>`).join("")
      : `<p class="muted">No active academic alerts. Keep up the great work!</p>`}
  `;

  const helpBtn = el("student-help-btn");
  if (helpBtn) {
    helpBtn.onclick = () => {
      switchView("alerts-support");
      el("tkt-student-id").value = p.student_id;
      el("tkt-category").value = "academic";
      el("tkt-subject").value = `Tutoring & Study Advice Request (${p.student_id})`;
      el("tkt-notes").value = "I would like to request academic tutoring or an advisor meeting for my courses.";
    };
  }
}

async function loadCourseDemand() {
  const { courses } = await api("/api/courses");
  el("courses-tbody").innerHTML = courses
    .map(
      (c) => `
      <tr>
        <td><strong>${c.course_id}</strong></td>
        <td>${c.course_name}</td>
        <td>${c.department}</td>
        <td>${c.semester}</td>
        <td>${c.enrolled_count} / ${c.capacity}</td>
        <td>${c.utilization_pct}%</td>
        <td><strong>${c.forecasted_next_term_demand}</strong> (${c.forecast_utilization_pct}%)</td>
        <td><span class="badge ${badgeClass(c.demand_status)}">${c.demand_status}</span></td>
      </tr>`
    )
    .join("");
}

async function loadPipeline() {
  const p = await api("/api/pipeline");
  el("pipeline-kpis").innerHTML = [
    ["Data Source Mode", p.data_source],
    ["HDFS Staged Partitions", p.hdfs_partitions_staged],
    ["LMS Stream Batches", p.stream_batches],
    ["Processed ML Ready", p.processed_ready ? "Yes" : "No"],
  ]
    .map(([l, v]) => `<div class="kpi-card"><div class="kpi-label">${l}</div><div class="kpi-value">${v}</div></div>`)
    .join("");

  const gpaM = p.model_metrics.gpa_regression_metrics || {};
  const riskM = p.model_metrics.dropout_classification_metrics || {};
  el("pipeline-metrics").innerHTML = `
    <div class="item-card"><span>GPA Regression (Ridge)</span><strong>RMSE: ${gpaM.rmse ?? "-"} | R²: ${gpaM.r2 ?? "-"}</strong></div>
    <div class="item-card"><span>Dropout Classification (Logistic)</span><strong>Accuracy: ${riskM.accuracy ?? "-"} | F1: ${riskM.f1_score ?? "-"}</strong></div>
  `;

  el("pipeline-stream").innerHTML = [
    ...p.recent_stream_files.map((f) => `<div class="item-card"><span>Stream Batch</span><code>${f}</code></div>`),
    ...p.recent_anomalies.slice(0, 4).map((a) => `<div class="item-card"><span>${a.student_id}: ${a.reason}</span><span class="badge badge-high">${a.severity}</span></div>`),
  ].join("");
}

async function loadAlertsAndTickets() {
  const [alertsData, ticketsData] = await Promise.all([api("/api/alerts"), api("/api/tickets")]);
  const canAck = ["admin", "teacher"].includes(state.user.role);

  el("alerts-list").innerHTML = alertsData.alerts
    .slice(0, 12)
    .map(
      (a) => `
      <div class="item-card">
        <div>
          <strong>${a.student_id} (${a.student_name})</strong>
          <div class="muted">${a.reason}</div>
        </div>
        <div class="btn-group">
          <span class="badge ${badgeClass(a.severity)}">${a.status}</span>
          ${canAck ? `<button class="btn btn-outline btn-sm ack-btn" data-aid="${a.alert_id}">Toggle</button>` : ""}
        </div>
      </div>`
    )
    .join("");

  document.querySelectorAll(".ack-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      await api(`/api/alerts/${btn.dataset.aid}/ack`, { method: "POST" });
      loadAlertsAndTickets();
    });
  });

  el("tickets-list").innerHTML = ticketsData.tickets
    .map(
      (t) => `
      <div class="item-card">
        <div>
          <strong>${t.ticket_id} — ${t.subject}</strong>
          <div class="muted">${t.student_id} | ${t.category} | by ${t.submitted_by}</div>
        </div>
        <span class="badge badge-info">${t.status}</span>
      </div>`
    )
    .join("");
}

async function loadAdmin() {
  const [rulesData, usersData] = await Promise.all([api("/api/admin/rules"), api("/api/admin/users")]);
  el("rule-risk").value = rulesData.rules.high_risk_threshold;
  el("rule-att").value = rulesData.rules.min_attendance_pct;
  el("rule-logins").value = rulesData.rules.min_weekly_logins;

  el("admin-users-list").innerHTML = usersData.users
    .map((u) => `<div class="item-card"><div><strong>${u.full_name}</strong><div class="muted">${u.email}</div></div><span class="badge badge-info">${u.role}</span></div>`)
    .join("");
}

// Event bindings
el("login-form").addEventListener("submit", (e) => {
  e.preventDefault();
  login({ email: el("login-email").value });
});

document.querySelectorAll(".btn-demo").forEach((btn) => {
  btn.addEventListener("click", () => login({ role: btn.dataset.role }));
});

el("logout-btn").addEventListener("click", () => {
  state.user = null;
  el("app-shell").classList.add("hidden");
  el("login-screen").classList.remove("hidden");
});

["filter-search", "filter-dept", "filter-risk", "filter-anomaly"].forEach((id) => {
  el(id).addEventListener("input", loadStudentsTable);
  el(id).addEventListener("change", loadStudentsTable);
});

// Modal close handlers (button, backdrop click, Escape key)
el("modal-close").addEventListener("click", () => el("student-modal").classList.add("hidden"));
el("student-modal").addEventListener("click", (e) => {
  if (e.target === el("student-modal")) {
    el("student-modal").classList.add("hidden");
  }
});
window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !el("student-modal").classList.contains("hidden")) {
    el("student-modal").classList.add("hidden");
  }
});

el("ticket-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  await api("/api/tickets", {
    method: "POST",
    body: JSON.stringify({
      student_id: el("tkt-student-id").value,
      submitted_by: `${state.user.full_name} (${state.user.role})`,
      category: el("tkt-category").value,
      subject: el("tkt-subject").value,
      notes: el("tkt-notes").value,
    }),
  });
  el("tkt-subject").value = "";
  el("tkt-notes").value = "";
  const msg = el("ticket-msg");
  msg.textContent = "Support ticket submitted successfully.";
  msg.classList.remove("hidden");
  setTimeout(() => msg.classList.add("hidden"), 3500);
  loadAlertsAndTickets();
});

el("rules-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  await api("/api/admin/rules", {
    method: "POST",
    body: JSON.stringify({
      high_risk_threshold: Number(el("rule-risk").value),
      min_attendance_pct: Number(el("rule-att").value),
      min_weekly_logins: Number(el("rule-logins").value),
    }),
  });
  const msg = el("rules-msg");
  msg.textContent = "Alert rules saved.";
  msg.classList.remove("hidden");
  setTimeout(() => msg.classList.add("hidden"), 3500);
});
