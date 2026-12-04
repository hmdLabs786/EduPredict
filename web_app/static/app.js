"use strict";

const state = {
  user: null,
  activeView: "dashboard",
  isRefreshing: false,
};

const ROLE_NAV = {
  admin: [
    { id: "dashboard", label: "📊 Analytics Dashboard" },
    { id: "students", label: "👥 Student Predictions" },
    { id: "analyst", label: "📈 Course Demand" },
    { id: "pipeline", label: "⚙️ Ingestion & Pipeline" },
    { id: "alerts-support", label: "🔔 Alerts & Support" },
    { id: "admin", label: "🛡️ Admin Governance" },
  ],
  teacher: [
    { id: "dashboard", label: "📊 Analytics Dashboard" },
    { id: "students", label: "👥 Student Risk & GPA" },
    { id: "alerts-support", label: "🔔 Alerts & Support" },
  ],
  student: [
    { id: "student-self", label: "🎓 My Academic Status" },
    { id: "alerts-support", label: "🔔 My Alerts & Support" },
  ],
  analyst: [
    { id: "dashboard", label: "📊 Analytics Dashboard" },
    { id: "analyst", label: "📈 Course Demand & Exports" },
    { id: "students", label: "👥 Predictions Explorer" },
    { id: "pipeline", label: "⚙️ Pipeline & Metrics" },
  ],
};

const VIEW_TITLES = {
  dashboard: ["Academic Intelligence Dashboard", "Cohort KPIs, risk distribution, GPA trends, and anomaly detection"],
  students: ["Student Predictions & Risk Directory", "Filtered exploration across 100 students, GPA forecasts, and risk drivers"],
  "student-self": ["My Academic & Engagement Overview", "Personal GPA, course attendance, and early-intervention guidance"],
  analyst: ["Course Demand Forecasting & Exports", "Capacity utilization forecasts and downloadable CSV datasets"],
  pipeline: ["Data Ingestion & ML Pipeline Status", "HDFS partitions, micro-batch LMS stream, and live model re-training"],
  "alerts-support": ["Alerts & Intervention Support Center", "Early-warning notifications and student intervention tickets"],
  admin: ["Admin Governance & Threshold Rules", "Automated alert rules and role-based access directory"],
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
  if (t === "under-enrolled") return "badge-info";
  return "badge-low";
}

// Global Floating Tooltip Helper
const tooltip = {
  show(html, e) {
    const t = el("chart-tooltip");
    if (!t) return;
    t.innerHTML = html;
    t.classList.remove("hidden");
    tooltip.move(e);
  },
  move(e) {
    const t = el("chart-tooltip");
    if (!t || t.classList.contains("hidden")) return;
    const x = e.clientX + 14;
    const y = e.clientY + 14;
    t.style.left = `${Math.min(x, window.innerWidth - 270)}px`;
    t.style.top = `${Math.min(y, window.innerHeight - 100)}px`;
  },
  hide() {
    const t = el("chart-tooltip");
    if (t) t.classList.add("hidden");
  },
};

window.addEventListener("mousemove", (e) => {
  const t = el("chart-tooltip");
  if (t && !t.classList.contains("hidden")) {
    tooltip.move(e);
  }
});

// Toast notification banner
function showToast(msg, isSuccess = true) {
  const banner = el("toast-banner");
  if (!banner) return;
  el("toast-icon").textContent = isSuccess ? "✅" : "⚠️";
  el("toast-msg").textContent = msg;
  banner.classList.remove("hidden");
  if (!isSuccess) {
    banner.style.background = "linear-gradient(135deg, #ef4444 0%, #b91c1c 100%)";
  } else {
    banner.style.background = "linear-gradient(135deg, #10b981 0%, #059669 100%)";
  }
  setTimeout(() => banner.classList.add("hidden"), 4500);
}

/* ==========================================================================
   Authentication & App Shell Setup
   ========================================================================== */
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
  el("user-avatar").textContent = (user.full_name || "U").charAt(0).toUpperCase();

  const health = await api("/api/health");
  el("data-source-pill").textContent =
    health.data_source === "mongodb"
      ? `Source: MongoDB Live (${health.students_count} students)`
      : `Source: Offline Helper (${health.students_count} students)`;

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

/* ==========================================================================
   Live Pipeline Refresh Action
   ========================================================================== */
async function triggerPipelineRefresh() {
  if (state.isRefreshing) return;
  state.isRefreshing = true;

  const refreshBtn = el("btn-refresh-pipeline");
  const quickBtn = el("btn-quick-refresh");
  const modalBtn = el("modal-how-refresh-btn");
  const spinner = el("refresh-spinner");
  const btnText = el("refresh-btn-text");

  if (spinner) spinner.classList.remove("hidden");
  if (btnText) btnText.textContent = "Running Data Generator & ML Pipeline...";
  if (refreshBtn) refreshBtn.disabled = true;
  if (quickBtn) quickBtn.disabled = true;
  if (modalBtn) modalBtn.disabled = true;

  try {
    const res = await api("/api/pipeline/refresh", { method: "POST" });
    showToast(`✅ ${res.message} (${res.students_count} students processed)`);

    const health = await api("/api/health");
    el("data-source-pill").textContent = `Source: ${health.data_source} (${health.students_count} students)`;
    if (el("last-refresh-time")) {
      el("last-refresh-time").textContent = `Last refreshed: ${new Date().toLocaleTimeString()}`;
    }

    // Live update active view without reloading page
    switchView(state.activeView);
    if (el("how-it-works-modal")) el("how-it-works-modal").classList.add("hidden");
  } catch (err) {
    showToast(`❌ Refresh failed: ${err.message}`, false);
  } finally {
    state.isRefreshing = false;
    if (spinner) spinner.classList.add("hidden");
    if (btnText) btnText.textContent = "⚡ Re-Run Data & ML Refresh (Live)";
    if (refreshBtn) refreshBtn.disabled = false;
    if (quickBtn) quickBtn.disabled = false;
    if (modalBtn) modalBtn.disabled = false;
  }
}

/* ==========================================================================
   Dashboard View & Interactive Charts
   ========================================================================== */
async function loadDashboard() {
  const [overview, coursesData] = await Promise.all([api("/api/overview"), api("/api/courses")]);
  const k = overview.kpis;

  // 1. KPI Cards Grid
  el("kpi-grid").innerHTML = [
    { label: "Enrolled Students", val: k.total_students, sub: "100 Student Demo Cohort", cls: "accent-blue" },
    { label: "Average GPA", val: k.avg_gpa, sub: "Scale 0.00 – 4.00", cls: "accent-purple" },
    { label: "Avg Attendance", val: `${k.avg_attendance_pct}%`, sub: "Across 24 Courses", cls: "accent-emerald" },
    { label: "High-Risk Dropout", val: k.high_risk_students, sub: "Risk Score &ge; 65.0", cls: "accent-rose" },
    { label: "Anomalies Flagged", val: k.anomalies_flagged, sub: "Sudden Engagement Drops", cls: "accent-amber" },
    { label: "Open Alerts", val: k.open_alerts, sub: "Intervention Queue", cls: "accent-cyan" },
  ]
    .map(
      (c) => `
      <div class="kpi-card ${c.cls}">
        <div class="kpi-label"><span>${c.label}</span></div>
        <div class="kpi-value">${c.val}</div>
        <div class="kpi-sub">${c.sub}</div>
      </div>`
    )
    .join("");

  // 2. Interactive Donut Chart for Risk Tiers
  renderDonutChart(el("chart-risk-tiers"), overview.risk_distribution, k.total_students);

  // 3. Department Performance Dual-Bar Chart
  renderDepartmentBars(el("chart-dept-stats"), overview.department_stats);

  // 4. Course Demand Capacity Gauges
  renderCourseDemandChart(el("chart-course-demand"), coursesData.courses);

  // 5. Anomalies by Department
  renderAnomaliesChart(el("chart-anomalies"), overview.department_stats);
}

// Interactive SVG Donut Chart with Hover Slices and Tooltip
function renderDonutChart(container, riskDist, total) {
  const low = riskDist.Low || 0;
  const med = riskDist.Medium || 0;
  const high = riskDist.High || 0;

  const lowPct = total ? (low / total) * 100 : 0;
  const medPct = total ? (med / total) * 100 : 0;
  const highPct = total ? (high / total) * 100 : 0;

  const r = 58;
  const circ = 2 * Math.PI * r;

  // Arc stroke dash calculations
  const lowLen = (lowPct / 100) * circ;
  const medLen = (medPct / 100) * circ;
  const highLen = (highPct / 100) * circ;

  const lowOffset = 0;
  const medOffset = -lowLen;
  const highOffset = -(lowLen + medLen);

  container.innerHTML = `
    <div class="donut-chart-container">
      <div class="donut-svg-wrap">
        <svg viewBox="0 0 160 160" width="160" height="160" style="transform: rotate(-90deg);">
          <circle cx="80" cy="80" r="${r}" fill="none" stroke="#f1f5f9" stroke-width="22" />
          <circle class="donut-slice" cx="80" cy="80" r="${r}" fill="none" stroke="#10b981" stroke-width="22"
            stroke-dasharray="${lowLen} ${circ - lowLen}" stroke-dashoffset="${lowOffset}"
            data-label="Low Risk" data-count="${low}" data-pct="${lowPct.toFixed(1)}%" />
          <circle class="donut-slice" cx="80" cy="80" r="${r}" fill="none" stroke="#f59e0b" stroke-width="22"
            stroke-dasharray="${medLen} ${circ - medLen}" stroke-dashoffset="${medOffset}"
            data-label="Medium Risk" data-count="${med}" data-pct="${medPct.toFixed(1)}%" />
          <circle class="donut-slice" cx="80" cy="80" r="${r}" fill="none" stroke="#ef4444" stroke-width="22"
            stroke-dasharray="${highLen} ${circ - highLen}" stroke-dashoffset="${highOffset}"
            data-label="High Risk" data-count="${high}" data-pct="${highPct.toFixed(1)}%" />
        </svg>
        <div class="donut-center-text">
          <div class="donut-center-val" id="donut-val">${total}</div>
          <div class="donut-center-lbl" id="donut-lbl">Students</div>
        </div>
      </div>
      <div class="donut-legend">
        <div class="legend-item" data-label="Low Risk" data-count="${low}" data-pct="${lowPct.toFixed(1)}%">
          <div class="legend-dot-label">
            <span class="legend-dot" style="background:#10b981;"></span>
            <span>Low Risk</span>
          </div>
          <strong>${low} (${lowPct.toFixed(0)}%)</strong>
        </div>
        <div class="legend-item" data-label="Medium Risk" data-count="${med}" data-pct="${medPct.toFixed(1)}%">
          <div class="legend-dot-label">
            <span class="legend-dot" style="background:#f59e0b;"></span>
            <span>Medium</span>
          </div>
          <strong>${med} (${medPct.toFixed(0)}%)</strong>
        </div>
        <div class="legend-item" data-label="High Risk" data-count="${high}" data-pct="${highPct.toFixed(1)}%">
          <div class="legend-dot-label">
            <span class="legend-dot" style="background:#ef4444;"></span>
            <span>High Risk</span>
          </div>
          <strong>${high} (${highPct.toFixed(0)}%)</strong>
        </div>
      </div>
    </div>
  `;

  // Slice hover interactive feedback
  container.querySelectorAll(".donut-slice, .legend-item").forEach((item) => {
    item.addEventListener("mouseenter", (e) => {
      const lbl = item.dataset.label;
      const count = item.dataset.count;
      const pct = item.dataset.pct;
      el("donut-val").textContent = count;
      el("donut-lbl").textContent = lbl.split(" ")[0];
      tooltip.show(`<strong>${lbl}</strong>${count} students (${pct} of cohort)`, e);
    });
    item.addEventListener("mousemove", (e) => tooltip.move(e));
    item.addEventListener("mouseleave", () => {
      el("donut-val").textContent = total;
      el("donut-lbl").textContent = "Students";
      tooltip.hide();
    });
  });
}

// Department Performance Grouped Bars
function renderDepartmentBars(container, deptStats) {
  container.innerHTML = `
    <div class="dept-chart-list">
      ${deptStats
        .map((d) => {
          const gpaPct = Math.min(100, (d.avg_gpa / 4.0) * 100);
          const attPct = Math.min(100, d.avg_attendance);
          return `
          <div class="dept-bar-group" data-dept="${d.department}" data-gpa="${d.avg_gpa}" data-att="${d.avg_attendance}%" data-students="${d.students}">
            <div class="dept-bar-header">
              <span>${d.department}</span>
              <span class="muted">${d.students} students &bull; GPA: ${d.avg_gpa}</span>
            </div>
            <div class="dept-dual-bars">
              <div class="dual-bar-item">
                <span>GPA (4.0)</span>
                <div class="progress-track"><div class="progress-fill fill-primary" style="width:${gpaPct.toFixed(1)}%"></div></div>
                <strong>${d.avg_gpa}</strong>
              </div>
              <div class="dual-bar-item">
                <span>Attend %</span>
                <div class="progress-track"><div class="progress-fill fill-emerald" style="width:${attPct.toFixed(1)}%"></div></div>
                <strong>${d.avg_attendance}%</strong>
              </div>
            </div>
          </div>`;
        })
        .join("")}
    </div>
  `;

  container.querySelectorAll(".dept-bar-group").forEach((grp) => {
    grp.addEventListener("mouseenter", (e) => {
      tooltip.show(
        `<strong>${grp.dataset.dept}</strong>
         Enrollment: ${grp.dataset.students} students<br/>
         Average GPA: <strong>${grp.dataset.gpa}</strong> / 4.00<br/>
         Average Attendance: <strong>${grp.dataset.att}</strong>`,
        e
      );
    });
    grp.addEventListener("mousemove", (e) => tooltip.move(e));
    grp.addEventListener("mouseleave", () => tooltip.hide());
  });
}

// Course Demand Gauges Chart
function renderCourseDemandChart(container, courses) {
  const topCourses = courses.slice(0, 6);
  container.innerHTML = `
    <div class="course-demand-list">
      ${topCourses
        .map((c) => {
          const cap = Number(c.capacity) || 1;
          const enr = Number(c.enrolled_count) || 0;
          const util = c.forecast_utilization_pct ?? c.utilization_pct ?? Number(((enr / cap) * 100).toFixed(1));
          const fcDemand = c.forecasted_next_term_demand ?? enr;
          const status = c.demand_status || (util >= 98 ? "Over-Subscribed" : util >= 80 ? "High Demand" : "Balanced");
          const fillCls = util >= 95 ? "fill-rose" : util >= 80 ? "fill-amber" : "fill-emerald";
          return `
          <div class="course-demand-row" data-cid="${c.course_id}" data-name="${c.course_name}" data-enr="${enr}" data-cap="${cap}" data-fc="${fcDemand}" data-util="${util}%" data-status="${status}">
            <div class="course-id-label">${c.course_id}</div>
            <div class="progress-track">
              <div class="progress-fill ${fillCls}" style="width:${Math.min(100, Math.max(5, util))}%"></div>
            </div>
            <div><span class="badge ${badgeClass(status)}">${util}%</span></div>
          </div>`;
        })
        .join("")}
    </div>
  `;

  container.querySelectorAll(".course-demand-row").forEach((row) => {
    row.addEventListener("mouseenter", (e) => {
      tooltip.show(
        `<strong>${row.dataset.cid}: ${row.dataset.name}</strong>
         Current: ${row.dataset.enr} / ${row.dataset.cap} seats<br/>
         Forecast Demand: <strong>${row.dataset.fc}</strong> (${row.dataset.util})<br/>
         Status: <span class="badge ${badgeClass(row.dataset.status)}">${row.dataset.status}</span>`,
        e
      );
    });
    row.addEventListener("mousemove", (e) => tooltip.move(e));
    row.addEventListener("mouseleave", () => tooltip.hide());
  });
}

// Anomalies by Department Chart
function renderAnomaliesChart(container, deptStats) {
  const maxAnom = Math.max(...deptStats.map((d) => d.anomalies), 1);
  container.innerHTML = `
    <div class="dept-chart-list">
      ${deptStats
        .map((d) => {
          const pct = Math.max(0, (d.anomalies / maxAnom) * 100);
          const barCls = d.anomalies > 0 ? "fill-amber" : "fill-primary";
          return `
          <div class="dept-bar-group" data-dept="${d.department}" data-anom="${d.anomalies}">
            <div class="dept-bar-header">
              <span>${d.department}</span>
              <span class="badge ${d.anomalies > 0 ? "badge-high" : "badge-low"}">${d.anomalies} flagged</span>
            </div>
            <div class="progress-track">
              <div class="progress-fill ${barCls}" style="width:${Math.max(4, pct)}%"></div>
            </div>
          </div>`;
        })
        .join("")}
    </div>
  `;

  container.querySelectorAll(".dept-bar-group").forEach((grp) => {
    grp.addEventListener("mouseenter", (e) => {
      tooltip.show(
        `<strong>${grp.dataset.dept}</strong>
         Flagged Outliers: <strong>${grp.dataset.anom} students</strong><br/>
         Diagnosis: Multi-feature attendance &amp; LMS divergence`,
        e
      );
    });
    grp.addEventListener("mousemove", (e) => tooltip.move(e));
    grp.addEventListener("mouseleave", () => tooltip.hide());
  });
}

/* ==========================================================================
   Students Table & Diagnostic Modal
   ========================================================================== */
async function loadStudentsTable() {
  const search = encodeURIComponent(el("filter-search").value.trim());
  const dept = encodeURIComponent(el("filter-dept").value);
  const risk = encodeURIComponent(el("filter-risk").value);
  const anom = el("filter-anomaly").checked;
  const data = await api(`/api/students?search=${search}&department=${dept}&risk_tier=${risk}&anomaly_only=${anom}&limit=100`);

  if (el("students-counter")) {
    el("students-counter").textContent = `Showing: ${data.students.length} of ${data.total} students`;
  }

  const tbody = el("students-tbody");
  tbody.innerHTML = data.students
    .map(
      (s) => `
      <tr data-sid="${s.student_id}">
        <td><strong>${s.student_id}</strong></td>
        <td><strong>${s.name}</strong></td>
        <td>${s.department}</td>
        <td>${s.actual_gpa} <span class="muted">(${s.predicted_gpa})</span></td>
        <td>${s.avg_attendance_pct}%</td>
        <td>${s.weekly_logins}</td>
        <td><strong>${s.risk_score}</strong></td>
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
           <div class="muted">Anomaly score: ${p.anomaly_score} (Diverges from cohort baseline)</div>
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
      <div><strong>Department:</strong> ${p.department} (Class of ${p.enrollment_year})</div>
      <span class="badge ${badgeClass(p.risk_tier)}">${p.risk_tier} Risk (${p.risk_score})</span>
    </div>
    <div class="item-card">
      <div><strong>Primary Risk Driver:</strong> ${p.primary_risk_driver || "Normal Engagement"}</div>
      <div class="muted">Dropout Probability: <strong>${Math.round(p.dropout_probability * 100)}%</strong></div>
    </div>
    ${anomSection}
    ${recSection}
    <div class="item-card" style="background:#f8fafc;">
      <span>Actual GPA: <strong>${p.actual_gpa}</strong></span>
      <span>Predicted GPA: <strong>${p.predicted_gpa}</strong></span>
      <span>Attendance: <strong>${p.avg_attendance_pct}%</strong></span>
      <span>Logins/wk: <strong>${p.weekly_logins}</strong></span>
    </div>
    <h4>Enrolled Courses &amp; Attendance</h4>
    ${data.attendance_records
      .map((a) => `<div class="item-card"><span>${a.course_id}</span><span><strong>${a.attendance_pct || "N/A"}%</strong> (missed streak: ${a.missed_classes_streak || 0})</span></div>`)
      .join("")}
    <div class="modal-actions mt-md">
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

/* ==========================================================================
   Student Personal View (Self-Portal)
   ========================================================================== */
async function loadStudentSelf() {
  const sid = state.user.student_id || "STU0001";
  const data = await api(`/api/student/${sid}`);
  const p = data.profile;

  if (el("student-self-name")) el("student-self-name").textContent = p.name;

  el("student-self-kpis").innerHTML = [
    { label: "My Actual GPA", val: p.actual_gpa, sub: "Recorded Semester GPA", cls: "accent-blue" },
    { label: "Predicted GPA", val: p.predicted_gpa, sub: "Ridge Regression Forecast", cls: "accent-purple" },
    { label: "Term Attendance", val: `${p.avg_attendance_pct}%`, sub: "Across all courses", cls: "accent-emerald" },
    { label: "Weekly Logins", val: p.weekly_logins, sub: "LMS Engagement", cls: "accent-cyan" },
    { label: "Academic Standing", val: p.risk_tier, sub: p.risk_tier === "Low" ? "On Track" : "Needs Review", cls: p.risk_tier === "High" ? "accent-rose" : "accent-amber" },
  ]
    .map(
      (c) => `
      <div class="kpi-card ${c.cls}">
        <div class="kpi-label">${c.label}</div>
        <div class="kpi-value">${c.val}</div>
        <div class="kpi-sub">${c.sub}</div>
      </div>`
    )
    .join("");

  el("student-self-courses").innerHTML = data.attendance_records
    .map(
      (a) => `
      <div class="item-card">
        <strong>${a.course_id}</strong>
        <span>${a.attendance_pct || "N/A"}% attendance (missed streak: ${a.missed_classes_streak || 0})</span>
      </div>`
    )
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
      : `<p class="muted">No active academic alerts. Keep up the consistent attendance and study engagement!</p>`}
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

/* ==========================================================================
   Course Demand & BI Exports (Analyst View)
   ========================================================================== */
async function loadCourseDemand() {
  const { courses } = await api("/api/courses");
  el("courses-tbody").innerHTML = courses
    .map((c) => {
      const cap = Number(c.capacity) || 1;
      const enr = Number(c.enrolled_count) || 0;
      const utilPct = c.utilization_pct ?? Number(((enr / cap) * 100).toFixed(1));
      const fcDemand = c.forecasted_next_term_demand ?? enr;
      const fcUtilPct = c.forecast_utilization_pct ?? utilPct;
      const status = c.demand_status || (fcUtilPct >= 98 ? "Over-Subscribed" : fcUtilPct >= 80 ? "High Demand" : "Balanced");
      return `
      <tr>
        <td><strong>${c.course_id}</strong></td>
        <td>${c.course_name}</td>
        <td>${c.department}</td>
        <td>${c.semester}</td>
        <td>${enr} / ${cap}</td>
        <td>${utilPct}%</td>
        <td><strong>${fcDemand}</strong> (${fcUtilPct}%)</td>
        <td><span class="badge ${badgeClass(status)}">${status}</span></td>
      </tr>`;
    })
    .join("");
}

/* ==========================================================================
   Pipeline View & Real-Time Metrics
   ========================================================================== */
async function loadPipeline() {
  const p = await api("/api/pipeline");
  el("pipeline-kpis").innerHTML = [
    {
      label: "Data Source Mode",
      val: p.data_source === "mongodb" ? "MongoDB (Live)" : "Local JSON (Helper)",
      sub: p.data_source === "mongodb" ? "mongodb://localhost:27017" : "Offline Development Helper",
      cls: "accent-blue",
    },
    { label: "HDFS Partitions Staged", val: p.hdfs_partitions_staged, sub: "Hive Department Buckets", cls: "accent-purple" },
    { label: "Stream Batches", val: p.stream_batches, sub: "Simulated LMS Events", cls: "accent-cyan" },
    { label: "ML Models Status", val: p.processed_ready ? "Trained & Ready" : "Pending", sub: "Ridge + Logistic + Z-Score", cls: "accent-emerald" },
  ]
    .map(
      (c) => `
      <div class="kpi-card ${c.cls}">
        <div class="kpi-label">${c.label}</div>
        <div class="kpi-value">${c.val}</div>
        <div class="kpi-sub">${c.sub}</div>
      </div>`
    )
    .join("");

  const gpaM = p.model_metrics.gpa_regression_metrics || {};
  const riskM = p.model_metrics.dropout_classification_metrics || {};
  el("pipeline-metrics").innerHTML = `
    <div class="item-card">
      <div>
        <strong>GPA Regression (Ridge Normal Equations)</strong>
        <div class="muted">Stratified 80/20 train/test split on 100 students</div>
      </div>
      <div>
        <span class="badge badge-low">RMSE: ${gpaM.rmse ?? "-"}</span>
        <span class="badge badge-info">R²: ${gpaM.r2 ?? "-"}</span>
      </div>
    </div>
    <div class="item-card">
      <div>
        <strong>Dropout Risk Classifier (L2 Logistic Regression)</strong>
        <div class="muted">Batch gradient descent with early-warning thresholding</div>
      </div>
      <div>
        <span class="badge badge-low">Accuracy: ${riskM.accuracy ? Math.round(riskM.accuracy * 100) : "-"}%</span>
        <span class="badge badge-info">F1: ${riskM.f1_score ?? "-"}</span>
      </div>
    </div>
  `;

  el("pipeline-stream").innerHTML = [
    ...p.recent_stream_files.map((f) => `<div class="item-card"><span>Stream Batch</span><code>${f}</code></div>`),
    ...p.recent_anomalies.slice(0, 4).map((a) => `<div class="item-card"><span>${a.student_id}: ${a.reason}</span><span class="badge badge-high">${a.severity}</span></div>`),
  ].join("");
}

/* ==========================================================================
   Alerts & Support Tickets
   ========================================================================== */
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

/* ==========================================================================
   Admin Governance
   ========================================================================== */
async function loadAdmin() {
  const [rulesData, usersData, flagsData] = await Promise.all([
    api("/api/admin/rules"),
    api("/api/admin/users"),
    api("/api/admin/flags"),
  ]);
  el("rule-risk").value = rulesData.rules.high_risk_threshold;
  el("rule-att").value = rulesData.rules.min_attendance_pct;
  el("rule-logins").value = rulesData.rules.min_weekly_logins;

  el("admin-users-list").innerHTML = usersData.users
    .map((u) => `<div class="item-card"><div><strong>${u.full_name}</strong><div class="muted">${u.email}</div></div><span class="badge badge-info">${u.role}</span></div>`)
    .join("");

  const flagLabels = {
    live_mongodb_sync: "Live MongoDB Sync (auto-detect & sync)",
    ml_explanations: "ML Risk Explanations & Recommendations",
    course_demand_forecasting: "Course Demand Forecasting",
    hdfs_stream_simulation: "HDFS Stream Simulation",
  };

  el("admin-flags-list").innerHTML = Object.entries(flagsData.flags || {})
    .map(
      ([key, enabled]) => `
      <div class="item-card">
        <div>
          <strong>${flagLabels[key] || key}</strong>
          <div class="muted"><code>${key}</code></div>
        </div>
        <label class="checkbox-inline" style="cursor:pointer;">
          <input type="checkbox" class="flag-toggle" data-flag="${key}" ${enabled ? "checked" : ""} />
          <span class="badge ${enabled ? "badge-low" : "badge-medium"}">${enabled ? "Enabled" : "Disabled"}</span>
        </label>
      </div>`
    )
    .join("");

  el("admin-flags-list").querySelectorAll(".flag-toggle").forEach((chk) => {
    chk.addEventListener("change", async () => {
      const flagKey = chk.dataset.flag;
      const res = await api("/api/admin/flags", {
        method: "POST",
        body: JSON.stringify({ [flagKey]: chk.checked }),
      });
      if (res.data_source) {
        const health = await api("/api/health");
        el("data-source-pill").textContent = `Source: ${health.data_source} (${health.students_count} students)`;
      }
      loadAdmin();
    });
  });
}

/* ==========================================================================
   Event Bindings & Modals
   ========================================================================== */
// Login handlers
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

// Student filters
["filter-search", "filter-dept", "filter-risk", "filter-anomaly"].forEach((id) => {
  const node = el(id);
  if (node) {
    node.addEventListener("input", loadStudentsTable);
    node.addEventListener("change", loadStudentsTable);
  }
});

// Student detail modal handlers
el("modal-close").addEventListener("click", () => el("student-modal").classList.add("hidden"));
el("student-modal").addEventListener("click", (e) => {
  if (e.target === el("student-modal")) {
    el("student-modal").classList.add("hidden");
  }
});

// "How This Works" Explainer Banner Collapse Toggle
const collapseBtn = el("explainer-collapse-btn");
if (collapseBtn) {
  collapseBtn.addEventListener("click", () => {
    const body = el("explainer-body");
    const isHidden = body.classList.toggle("hidden");
    collapseBtn.textContent = isHidden ? "Show Details" : "Hide Details";
  });
}

// "How This Works" Info Modal Handlers
function openHowItWorksModal() {
  el("how-it-works-modal").classList.remove("hidden");
}
function closeHowItWorksModal() {
  el("how-it-works-modal").classList.add("hidden");
}

if (el("sidebar-how-it-works-btn")) el("sidebar-how-it-works-btn").addEventListener("click", openHowItWorksModal);
if (el("topbar-demo-info-btn")) el("topbar-demo-info-btn").addEventListener("click", openHowItWorksModal);
if (el("modal-how-close")) el("modal-how-close").addEventListener("click", closeHowItWorksModal);
if (el("modal-how-dismiss-btn")) el("modal-how-dismiss-btn").addEventListener("click", closeHowItWorksModal);
if (el("modal-how-refresh-btn")) el("modal-how-refresh-btn").addEventListener("click", triggerPipelineRefresh);

el("how-it-works-modal").addEventListener("click", (e) => {
  if (e.target === el("how-it-works-modal")) closeHowItWorksModal();
});

// Pipeline refresh button bindings
if (el("btn-refresh-pipeline")) el("btn-refresh-pipeline").addEventListener("click", triggerPipelineRefresh);
if (el("btn-quick-refresh")) el("btn-quick-refresh").addEventListener("click", triggerPipelineRefresh);

// Escape key to close any active modal
window.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    el("student-modal").classList.add("hidden");
    el("how-it-works-modal").classList.add("hidden");
    tooltip.hide();
  }
});

// Support ticket form submission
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

// Admin rules form submission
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
