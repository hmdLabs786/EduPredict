import React, { useState, useEffect, useRef } from "react";
import {
  Menu,
  X,
  Sun,
  Moon,
  ArrowRight,
  ShieldCheck,
  Database,
  Users,
  Activity,
  GraduationCap,
  Server,
  CheckCircle2,
  AlertTriangle,
  ChevronRight,
  Network,
  BarChart3,
  Cpu,
  Lock,
  Layers,
  Target,
  UserCog,
  LineChart as LineChartIcon,
  Gauge,
} from "lucide-react";
import { useTheme } from "../../lib/theme";

/* ------------------------------------------------------------------
   EduPredict — Landing Page (Liquid Glass, performance-tuned)
   Self-contained: scoped styles, standard React hooks only
   (useState / useEffect / useRef), lucide-react icons only.

   Performance model
   - Continuous motion is limited to transform / opacity.
   - backdrop-filter is capped at 12-16px blur.
   - Ambient aurora is static radial-gradients (no blur filters, no JS).
   - Pointer effects (spotlight + tilt) are rAF-throttled.
   - Scroll listeners are passive; section tracking uses IntersectionObserver.
   ------------------------------------------------------------------ */

const NAV_LINKS = [
  { id: "capabilities", label: "Capabilities" },
  { id: "simulator", label: "Live Simulator" },
  { id: "roles", label: "Role Workspaces" },
  { id: "architecture", label: "Architecture" },
];

const CAPABILITIES = [
  {
    icon: Target,
    title: "Early Dropout Radar",
    size: "lg",
    body:
      "Continuously scores every student on attendance trends, test performance, and LMS engagement, surfacing who is drifting off track before a single semester is lost.",
    meta: "Updated nightly across the full cohort",
  },
  {
    icon: LineChartIcon,
    title: "What-If GPA & Pathway Calculators",
    size: "sm",
    body:
      "Four trained models project risk, next-term GPA, stream fit, and college readiness, so a counselor can test a plan before recommending it.",
    meta: "4 models · retrained monthly",
  },
  {
    icon: Lock,
    title: "Strict 4-Role Governance",
    size: "sm",
    body:
      "Every endpoint is server-enforced for School Admin, Class Teacher, Student Portal, and Data Analyst, so no role ever sees a record it shouldn't.",
    meta: "Enforced at the API, not the UI",
  },
  {
    icon: Server,
    title: "Enterprise Data Pipeline",
    size: "lg",
    body:
      "MongoDB holds the live operational record, Hadoop HDFS and Apache Impala warehouse the historical signal, and PySpark trains each model on the full history.",
    meta: "MongoDB · HDFS · Impala · PySpark",
  },
];

const ROLES = [
  {
    key: "admin",
    label: "School Admin",
    icon: UserCog,
    summary: "Institution-wide oversight of risk, staffing, and data health.",
    tools: [
      "Cohort risk heatmap across every grade",
      "Intervention approval queue",
      "Teacher & role assignment",
      "Data-pipeline health monitor",
    ],
    workflow:
      "Opens the risk heatmap each morning, flags Grade 9 as elevated, reassigns two students into the counseling queue, and approves a teacher's parent-meeting request.",
  },
  {
    key: "teacher",
    label: "Class Teacher",
    icon: Users,
    summary: "Day-to-day visibility into the students in their own classes.",
    tools: [
      "Daily attendance capture",
      "At-risk roster for my classes",
      "Assignment completion tracker",
      "Parent-meeting scheduler",
    ],
    workflow:
      "Reviews this week's at-risk roster, logs a missed assignment for one student, and schedules a parent meeting directly from that student's risk profile.",
  },
  {
    key: "student",
    label: "Student Portal",
    icon: GraduationCap,
    summary: "A student's own progress, in plain language, with no jargon.",
    tools: [
      "My risk & progress snapshot",
      "What-if GPA calculator",
      "Study resource recommendations",
      "Message my teacher",
    ],
    workflow:
      "Checks this term's risk snapshot, runs the what-if calculator against a planned study schedule, and messages their teacher about an upcoming test.",
  },
  {
    key: "analyst",
    label: "Data Analyst",
    icon: BarChart3,
    summary: "Model performance and raw access to the warehouse.",
    tools: [
      "Model performance dashboard",
      "Impala SQL query console",
      "Feature-importance explorer",
      "Cohort export (CSV / Parquet)",
    ],
    workflow:
      "Queries last month's dropout-risk predictions in Impala, compares model drift against baseline, and exports a validated cohort for retraining.",
  },
];

function clamp(n, min, max) {
  return Math.min(max, Math.max(min, n));
}

/* Reveal stagger is capped at 0ms / 50ms / 100ms so nothing waits long. */
function stagger(i) {
  return `${Math.min(i, 2) * 50}ms`;
}

function scrollToId(id) {
  const el = document.getElementById(id);
  if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
}

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/* rAF-throttled cursor spotlight. Pointer events only store coordinates;
   the single layout read and the style writes happen once per frame. */
const spotlightState = new WeakMap();

function trackPointer(e) {
  const el = e.currentTarget;
  let s = spotlightState.get(el);
  if (!s) {
    s = { frame: 0, x: 0, y: 0 };
    spotlightState.set(el, s);
  }
  s.x = e.clientX;
  s.y = e.clientY;
  if (s.frame) return;
  s.frame = window.requestAnimationFrame(() => {
    s.frame = 0;
    const rect = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${s.x - rect.left}px`);
    el.style.setProperty("--my", `${s.y - rect.top}px`);
  });
}
const spot = { onMouseMove: trackPointer };

/* Pure risk model — higher score = higher risk. */
function computeRisk(attendance, gpa, assignment) {
  const aNorm = clamp((attendance - 50) / 50, 0, 1);
  const gNorm = clamp((gpa - 1.5) / 2.5, 0, 1);
  const cNorm = clamp((assignment - 40) / 60, 0, 1);

  const weighted = aNorm * 0.38 + gNorm * 0.34 + cNorm * 0.28;
  const score = Math.round(clamp((1 - weighted) * 100, 0, 100));
  const isAtRisk = score >= 50;

  const weakest = [
    { key: "attendance", value: aNorm },
    { key: "gpa", value: gNorm },
    { key: "assignment", value: cNorm },
  ].reduce((min, cur) => (cur.value < min.value ? cur : min));

  const copy = {
    attendance:
      "Irregular attendance is the leading driver — recommend a guardian check-in and an attendance recovery plan.",
    gpa:
      "Academic performance is the leading driver — recommend pairing with a subject tutor and a GPA recovery plan.",
    assignment:
      "Falling behind on coursework is the leading driver — recommend an assignment catch-up plan with the class teacher.",
  };

  return {
    score,
    isAtRisk,
    status: isAtRisk ? "Needs attention" : "On track",
    recommendation: isAtRisk
      ? copy[weakest.key]
      : "Indicators are stable across attendance, GPA, and coursework — continue routine monitoring.",
  };
}

/* ------------------------- Reveal hook ------------------------- */

/* Marks every [data-reveal] element with data-in the first time it nears the viewport. */
function useRevealOnScroll(rootRef) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    const nodes = Array.prototype.slice.call(root.querySelectorAll("[data-reveal]"));

    if (prefersReducedMotion() || typeof IntersectionObserver === "undefined") {
      nodes.forEach((n) => n.setAttribute("data-in", "1"));
      return undefined;
    }

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.setAttribute("data-in", "1");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.05, rootMargin: "0px 0px -20px 0px" }
    );
    nodes.forEach((n) => io.observe(n));
    return () => io.disconnect();
  }, [rootRef]);
}

/* ---------------------------- Logo ---------------------------- */

function Crest({ className }) {
  return (
    <svg
      className={className}
      width="30"
      height="30"
      viewBox="0 0 30 30"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path
        d="M15 2 L27 8.5 V21.5 L15 28 L3 21.5 V8.5 Z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
        fill="none"
        opacity="0.55"
      />
      <path d="M15 8 L21 11.3 V17.7 L15 21 L9 17.7 V11.3 Z" fill="currentColor" opacity="0.9" />
      <path d="M15 11.3 V21" stroke="var(--ep-bg)" strokeWidth="1.1" />
      <path d="M9.6 14.2 L20.4 14.2" stroke="var(--ep-bg)" strokeWidth="1.1" />
    </svg>
  );
}

/* ---------------------------- Navbar ---------------------------- */

function Navbar({ onSignIn, onRegister, theme, onToggleTheme }) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [deep, setDeep] = useState(false);
  const [spy, setSpy] = useState(null);
  const [pill, setPill] = useState({ left: 0, width: 0, show: false });
  const btnRefs = useRef({});

  /* Scroll position only (no layout reads). setState bails out when unchanged. */
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const y = window.scrollY;
      setScrolled(y > 10);
      setDeep(y > 80);
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  /* Active-section tracking via IntersectionObserver: a thin band near the top third. */
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return undefined;
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setSpy(entry.target.id);
        });
      },
      { rootMargin: "-35% 0px -55% 0px", threshold: 0 }
    );
    NAV_LINKS.forEach((l) => {
      const el = document.getElementById(l.id);
      if (el) io.observe(el);
    });
    return () => io.disconnect();
  }, []);

  const active = deep ? spy : null;

  /* Slide the indicator pill behind the active link. */
  useEffect(() => {
    const measure = () => {
      const btn = active ? btnRefs.current[active] : null;
      if (!btn) {
        setPill((p) => (p.show ? { ...p, show: false } : p));
        return;
      }
      setPill({ left: btn.offsetLeft, width: btn.offsetWidth, show: true });
    };
    measure();
    window.addEventListener("resize", measure, { passive: true });
    return () => window.removeEventListener("resize", measure);
  }, [active]);

  /* Drawer: close on Escape or when the viewport grows past the mobile breakpoint. */
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    const onResize = () => {
      if (window.innerWidth > 860) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize, { passive: true });
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
    };
  }, [open]);

  return (
    <header className={`ep-nav-wrap ${scrolled ? "ep-nav-wrap-scrolled" : ""}`}>
      <div className={`ep-nav ep-glass ep-spot ${scrolled ? "ep-nav-scrolled" : ""}`} {...spot}>
        <button className="ep-nav-brand" onClick={() => scrollToId("top")} aria-label="EduPredict home">
          <Crest className="ep-crest" />
          <span>EduPredict</span>
        </button>

        <nav className="ep-nav-links" aria-label="Primary">
          <span
            className="ep-nav-pill"
            aria-hidden="true"
            style={{
              width: pill.width,
              transform: `translateX(${pill.left}px)`,
              opacity: pill.show ? 1 : 0,
            }}
          />
          {NAV_LINKS.map((l) => (
            <button
              key={l.id}
              ref={(el) => {
                btnRefs.current[l.id] = el;
              }}
              className={active === l.id ? "ep-nav-link-active" : ""}
              aria-current={active === l.id ? "true" : undefined}
              onClick={() => scrollToId(l.id)}
            >
              {l.label}
            </button>
          ))}
        </nav>

        <div className="ep-nav-actions">
          <button
            className="ep-icon-btn ep-lift"
            style={{ "--ep-lift-y": "-2px" }}
            onClick={onToggleTheme}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          >
            {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
          </button>
          <button className="ep-btn-ghost ep-nav-signin ep-lift" style={{ "--ep-lift-y": "-2px" }} onClick={onSignIn}>
            Sign In
          </button>
          <button className="ep-btn-cta ep-nav-cta ep-lift" style={{ "--ep-lift-y": "-2px" }} onClick={onRegister}>
            <span>Get Started</span>
            <ArrowRight size={15} />
          </button>
          <button
            className="ep-icon-btn ep-nav-burger"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
          >
            {open ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>

      {open && (
        <div className="ep-glass ep-nav-mobile">
          {NAV_LINKS.map((l) => (
            <button
              key={l.id}
              onClick={() => {
                scrollToId(l.id);
                setOpen(false);
              }}
            >
              {l.label}
              <ChevronRight size={14} />
            </button>
          ))}
          <div className="ep-nav-mobile-actions">
            <button
              className="ep-btn-ghost"
              onClick={() => {
                setOpen(false);
                onSignIn();
              }}
            >
              Sign In
            </button>
            <button
              className="ep-btn-cta"
              onClick={() => {
                setOpen(false);
                onRegister();
              }}
            >
              <span>Get Started</span>
              <ArrowRight size={15} />
            </button>
          </div>
        </div>
      )}
    </header>
  );
}

/* ---------------------------- Risk Simulator ---------------------------- */

function RiskSimulator() {
  const [attendance, setAttendance] = useState(78);
  const [gpa, setGpa] = useState(2.3);
  const [assignment, setAssignment] = useState(68);
  const cardRef = useRef(null);
  const frameRef = useRef(0);
  const pointRef = useRef({ x: 0, y: 0 });

  const { score, isAtRisk, status, recommendation } = computeRisk(attendance, gpa, assignment);

  useEffect(
    () => () => {
      if (frameRef.current) window.cancelAnimationFrame(frameRef.current);
    },
    []
  );

  /* Tilt + spotlight are written straight to the element once per frame:
     no React state, no re-render, no synchronous layout read in the event. */
  const handleMove = (e) => {
    pointRef.current.x = e.clientX;
    pointRef.current.y = e.clientY;
    if (frameRef.current) return;
    frameRef.current = window.requestAnimationFrame(() => {
      frameRef.current = 0;
      const el = cardRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const x = pointRef.current.x - rect.left;
      const y = pointRef.current.y - rect.top;
      el.style.setProperty("--mx", `${x}px`);
      el.style.setProperty("--my", `${y}px`);
      const px = x / rect.width - 0.5;
      const py = y / rect.height - 0.5;
      el.style.transform = `perspective(1000px) rotateX(${(py * -6).toFixed(2)}deg) rotateY(${(px * 8).toFixed(2)}deg)`;
    });
  };

  const handleLeave = () => {
    if (frameRef.current) {
      window.cancelAnimationFrame(frameRef.current);
      frameRef.current = 0;
    }
    if (cardRef.current) {
      cardRef.current.style.transform = "perspective(1000px) rotateX(0deg) rotateY(0deg)";
    }
  };

  const circumference = 2 * Math.PI * 54;
  const dash = (score / 100) * circumference;

  return (
    <div
      id="simulator"
      ref={cardRef}
      className="ep-glass ep-spot ep-sim-card"
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
    >
      <div className="ep-sim-top">
        <div className="ep-sim-label">
          <Gauge size={14} />
          <span>Live risk simulator</span>
        </div>
        <div className={`ep-pill ${isAtRisk ? "ep-pill-risk" : "ep-pill-safe"}`}>
          {isAtRisk ? <AlertTriangle size={12} /> : <CheckCircle2 size={12} />}
          {status}
        </div>
      </div>

      <div className="ep-sim-ring-row">
        <svg viewBox="0 0 130 130" className="ep-ring" aria-hidden="true">
          <circle cx="65" cy="65" r="54" className="ep-ring-track" />
          <circle
            cx="65"
            cy="65"
            r="54"
            className={`ep-ring-arc ${isAtRisk ? "ep-ring-risk" : "ep-ring-safe"}`}
            strokeDasharray={`${dash} ${circumference}`}
            strokeDashoffset={circumference * 0.25}
          />
        </svg>
        <div className="ep-ring-readout">
          <span className="ep-mono ep-ring-score">{score}</span>
          <span className="ep-ring-sub">risk score / 100</span>
        </div>
      </div>

      <div className="ep-sim-sliders">
        <SimSlider label="Attendance rate" value={attendance} onChange={setAttendance} min={50} max={100} step={1} unit="%" />
        <SimSlider
          label="Previous semester GPA"
          value={gpa}
          onChange={setGpa}
          min={1.5}
          max={4.0}
          step={0.05}
          unit=""
          decimals={2}
        />
        <SimSlider label="Assignment completion" value={assignment} onChange={setAssignment} min={40} max={100} step={1} unit="%" />
      </div>

      <div className={`ep-sim-rec ${isAtRisk ? "ep-sim-rec-risk" : "ep-sim-rec-safe"}`}>
        <p>{recommendation}</p>
      </div>
    </div>
  );
}

function SimSlider({ label, value, onChange, min, max, step, unit, decimals = 0 }) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <label className="ep-slider">
      <div className="ep-slider-head">
        <span>{label}</span>
        <span className="ep-mono">
          {value.toFixed(decimals)}
          {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        style={{ "--ep-slider-fill": `${pct}%` }}
      />
    </label>
  );
}

/* ---------------------------- Hero ---------------------------- */

function Hero({ onSignIn, onRegister }) {
  return (
    <section id="top" className="ep-hero">
      <div className="ep-hero-grid">
        <div className="ep-hero-copy">
          <div className="ep-pill ep-pill-neutral ep-animate-rise">
            <Activity size={12} />
            <span>100-Student Cohort Live · Hadoop + Impala + ML</span>
          </div>
          <h1 className="ep-animate-rise ep-delay-1">
            Predictive Academic Intelligence — Built to Keep Every Student on Track
          </h1>
          <p className="ep-hero-sub ep-animate-rise ep-delay-2">
            EduPredict reads attendance, grades, and coursework the way a watchful advisor would, scores
            every student in real time, and hands each role exactly the view they need to act before a
            student falls behind.
          </p>
          <div className="ep-hero-ctas ep-animate-rise ep-delay-3">
            <button className="ep-btn-cta ep-btn-lg ep-lift" onClick={onSignIn}>
              <span>Open Workspace</span>
              <ArrowRight size={16} />
            </button>
            <button className="ep-btn-ghost ep-btn-lg ep-lift" onClick={onRegister}>
              Create Account
            </button>
          </div>
        </div>
        <div className="ep-hero-sim ep-animate-rise ep-delay-2">
          <RiskSimulator />
        </div>
      </div>
    </section>
  );
}

/* ---------------------------- Capabilities (Bento) ---------------------------- */

function Capabilities() {
  return (
    <section id="capabilities" className="ep-section">
      <div className="ep-section-head" data-reveal>
        <h2>Four systems, one early-warning signal</h2>
        <p>Everything a school needs to see risk early, and act on it with confidence.</p>
      </div>
      <div className="ep-bento">
        {CAPABILITIES.map((c, i) => (
          <div
            key={c.title}
            className={`ep-glass ep-spot ep-lift ep-bento-card ep-bento-${c.size}`}
            data-reveal
            style={{ "--ep-d": stagger(i) }}
            {...spot}
          >
            <div className="ep-bento-icon">
              <c.icon size={20} />
            </div>
            <h3>{c.title}</h3>
            <p>{c.body}</p>
            <span className="ep-mono ep-bento-meta">{c.meta}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ---------------------------- Role Workspaces ---------------------------- */

function RoleWorkspaces() {
  const [active, setActive] = useState(ROLES[0].key);
  const role = ROLES.find((r) => r.key === active) || ROLES[0];

  const selectRole = (e, key) => {
    setActive(key);
    /* On narrow screens the tabs form a scrollable strip: keep the chosen tab in view. */
    const tab = e.currentTarget;
    const strip = tab.parentElement;
    if (strip && strip.scrollWidth > strip.clientWidth && tab.scrollIntoView) {
      tab.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
    }
  };

  return (
    <section id="roles" className="ep-section">
      <div className="ep-section-head" data-reveal>
        <h2>Every role gets exactly what it needs, nothing more</h2>
        <p>Access is enforced on the server, so the workspace below is also the security boundary.</p>
      </div>

      <div className="ep-role-tabs" role="tablist">
        {ROLES.map((r, i) => (
          <button
            key={r.key}
            role="tab"
            aria-selected={active === r.key}
            className={`ep-glass ep-spot ep-lift ep-role-tab ${active === r.key ? "ep-role-tab-active" : ""}`}
            data-reveal
            style={{ "--ep-d": stagger(i) }}
            onClick={(e) => selectRole(e, r.key)}
            {...spot}
          >
            <r.icon size={15} />
            {r.label}
          </button>
        ))}
      </div>

      <div data-reveal style={{ "--ep-d": stagger(1) }}>
        <div className="ep-glass ep-spot ep-role-panel" key={role.key} {...spot}>
          <div className="ep-role-panel-head">
            <div className="ep-bento-icon">
              <role.icon size={20} />
            </div>
            <div>
              <h3>{role.label}</h3>
              <p>{role.summary}</p>
            </div>
          </div>

          <div className="ep-role-panel-body">
            <div>
              <span className="ep-role-kicker">Tools in this workspace</span>
              <ul className="ep-role-tools">
                {role.tools.map((t, i) => (
                  <li key={t} style={{ "--i": i }}>
                    <CheckCircle2 size={14} />
                    <span>{t}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="ep-role-workflow">
              <span className="ep-role-kicker">Sample workflow</span>
              <p>{role.workflow}</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------------------------- Architecture strip ---------------------------- */

function Architecture() {
  const steps = [
    { icon: Database, label: "MongoDB", sub: "Operational store" },
    { icon: Layers, label: "Hadoop HDFS", sub: "Historical warehouse" },
    { icon: Network, label: "Apache Impala", sub: "SQL at warehouse scale" },
    { icon: Cpu, label: "PySpark", sub: "Model training" },
  ];
  return (
    <section id="architecture" className="ep-section ep-architecture">
      <div className="ep-glass ep-spot ep-arch-card" data-reveal {...spot}>
        <div className="ep-section-head ep-section-head-left">
          <h2>Built on a pipeline that scales with the district</h2>
          <p>
            Live writes land in MongoDB; history flows into HDFS and Impala, where PySpark retrains each of
            the four models against the full record.
          </p>
        </div>
        <div className="ep-arch-steps">
          {steps.map((s, i) => (
            <React.Fragment key={s.label}>
              <div className="ep-arch-step" data-reveal style={{ "--ep-d": stagger(i) }}>
                <div className="ep-bento-icon">
                  <s.icon size={18} />
                </div>
                <span className="ep-mono">{s.label}</span>
                <span className="ep-arch-sub">{s.sub}</span>
              </div>
              {i < steps.length - 1 && <ArrowRight className="ep-arch-arrow" size={16} />}
            </React.Fragment>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------------------------- CTA Banner ---------------------------- */

function CtaBanner({ onSignIn, onRegister }) {
  return (
    <section className="ep-section">
      <div className="ep-glass ep-spot ep-cta-banner" data-reveal {...spot}>
        <div className="ep-cta-glow" />
        <div className="ep-cta-content">
          <ShieldCheck size={22} />
          <h2>Give every teacher a warning, before a student needs a rescue</h2>
          <p>Set up a cohort in an afternoon. The first risk scores run the same day.</p>
        </div>
        <div className="ep-hero-ctas">
          <button className="ep-btn-cta ep-btn-lg ep-lift" onClick={onRegister}>
            <span>Create Account</span>
            <ArrowRight size={16} />
          </button>
          <button className="ep-btn-ghost ep-btn-lg ep-lift" onClick={onSignIn}>
            Sign In
          </button>
        </div>
      </div>
    </section>
  );
}

/* ---------------------------- Footer ---------------------------- */

function Footer() {
  return (
    <footer className="ep-footer">
      <div className="ep-footer-row">
        <div className="ep-nav-brand ep-footer-brand">
          <Crest className="ep-crest" />
          <span>EduPredict</span>
        </div>
        <nav className="ep-footer-links">
          {NAV_LINKS.map((l) => (
            <a
              key={l.id}
              href={`#${l.id}`}
              onClick={(e) => {
                e.preventDefault();
                scrollToId(l.id);
              }}
            >
              {l.label}
            </a>
          ))}
        </nav>
      </div>
      <div className="ep-footer-rule" />
      <p className="ep-footer-sig">Built by Muhammad Habban Madani · © 2026 EduPredict</p>
    </footer>
  );
}

/* ---------------------------- Root component ---------------------------- */

export function LandingPage({ onSignIn, onRegister, onLogin, onSignup, theme: themeProp, onToggleTheme }) {
  const rootRef = useRef(null);
  useRevealOnScroll(rootRef);
  const { theme: ctxTheme, toggleTheme: ctxToggleTheme } = useTheme();

  const activeTheme = themeProp ?? ctxTheme ?? "dark";
  const safeSignIn = onSignIn || onLogin || (() => {});
  const safeRegister = onRegister || onSignup || (() => {});
  const safeToggle = onToggleTheme || ctxToggleTheme || (() => {});

  return (
    <div ref={rootRef} className={`ep-root ${activeTheme === "dark" ? "ep-theme-dark" : "ep-theme-light"}`}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,400;0,9..144,500;0,9..144,600;0,9..144,700;1,9..144,500&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');

        .ep-root {
          --ep-radius-sm: 10px;
          --ep-radius-lg: 26px;
          --ep-ease: cubic-bezier(0.22, 1, 0.36, 1);
          --ep-spring: cubic-bezier(0.16, 1, 0.3, 1);
          --ep-pad-x: clamp(16px, 4vw, 40px);
          --ep-font-display: "Fraunces", "Instrument Serif", Georgia, serif;
          --ep-font-sans: "Plus Jakarta Sans", "Instrument Sans Variable", ui-sans-serif, system-ui, sans-serif;
          --ep-font-mono: "JetBrains Mono Variable", "JetBrains Mono", ui-monospace, SFMono-Regular, monospace;
        }

        /* ===== Midnight Navy-Slate Liquid Glass (dark) ===== */
        .ep-theme-dark {
          --ep-bg: #0D1526;
          --ep-surface: rgba(24, 35, 58, 0.64);
          --ep-surface-strong: rgba(21, 31, 52, 0.86);
          --ep-border: rgba(148, 163, 184, 0.22);
          --ep-border-strong: rgba(226, 232, 240, 0.26);
          --ep-ink: #F2F5FB;
          --ep-ink-dim: #A5B2CC;
          --ep-cobalt: #3B82F6;
          --ep-indigo: #6366F1;
          --ep-emerald: #10B981;
          --ep-cyan: #22D3EE;
          --ep-risk: #FB7185;
          --ep-risk-soft: rgba(251, 113, 133, 0.14);
          --ep-safe: #34D399;
          --ep-safe-soft: rgba(52, 211, 153, 0.14);

          --ep-sheen-a: rgba(255, 255, 255, 0.10);
          --ep-sheen-b: rgba(103, 232, 249, 0.06);
          --ep-sheen-glow: rgba(125, 211, 252, 0.08);
          --ep-spot: rgba(147, 197, 253, 0.18);
          --ep-rim-hi: rgba(255, 255, 255, 0.85);
          --ep-rim-mid: rgba(255, 255, 255, 0.32);
          --ep-rim-lo: rgba(103, 232, 249, 0.35);
          --ep-shimmer: rgba(165, 243, 252, 0.90);
          --ep-pill-bg: rgba(255, 255, 255, 0.12);

          --ep-aur-cobalt: rgba(59, 130, 246, 0.20);
          --ep-aur-indigo: rgba(99, 102, 241, 0.16);
          --ep-aur-emerald: rgba(16, 185, 129, 0.12);
          --ep-aur-cyan: rgba(34, 211, 238, 0.09);

          --ep-sb-thumb: rgba(96, 165, 250, 0.38);
          --ep-sb-thumb-hover: rgba(96, 165, 250, 0.72);

          --ep-shadow: 0 24px 56px -28px rgba(4, 9, 20, 0.65), 0 2px 6px rgba(4, 9, 20, 0.28);
          --ep-shadow-hover: 0 34px 70px -28px rgba(4, 9, 20, 0.75), 0 0 0 1px rgba(147, 197, 253, 0.16);
          --ep-insets:
            inset 0 1.5px 0 rgba(255, 255, 255, 0.28),
            inset 1.5px 0 0 rgba(255, 255, 255, 0.14),
            inset 0 -22px 40px -28px rgba(103, 232, 249, 0.22),
            inset 0 0 30px rgba(255, 255, 255, 0.03);
        }

        /* ===== Warm Alabaster / Sandstone Mist Glass (light) ===== */
        .ep-theme-light {
          --ep-bg: #E7E4DC;
          --ep-surface: rgba(251, 250, 247, 0.78);
          --ep-surface-strong: rgba(248, 246, 241, 0.92);
          --ep-border: rgba(30, 41, 59, 0.16);
          --ep-border-strong: rgba(30, 41, 59, 0.22);
          --ep-ink: #182030;
          --ep-ink-dim: #4E596E;
          --ep-cobalt: #2457D6;
          --ep-indigo: #4F46E5;
          --ep-emerald: #0C8F63;
          --ep-cyan: #0EA5C9;
          --ep-risk: #DC3C57;
          --ep-risk-soft: rgba(220, 60, 87, 0.11);
          --ep-safe: #0C8F63;
          --ep-safe-soft: rgba(12, 143, 99, 0.11);

          --ep-sheen-a: rgba(255, 255, 255, 0.65);
          --ep-sheen-b: rgba(34, 211, 238, 0.08);
          --ep-sheen-glow: rgba(255, 255, 255, 0.45);
          --ep-spot: rgba(36, 87, 214, 0.11);
          --ep-rim-hi: rgba(255, 255, 255, 0.92);
          --ep-rim-mid: rgba(255, 255, 255, 0.62);
          --ep-rim-lo: rgba(14, 165, 200, 0.34);
          --ep-shimmer: rgba(36, 87, 214, 0.52);
          --ep-pill-bg: rgba(251, 250, 247, 0.92);

          --ep-aur-cobalt: rgba(36, 87, 214, 0.13);
          --ep-aur-indigo: rgba(79, 70, 229, 0.10);
          --ep-aur-emerald: rgba(12, 143, 99, 0.08);
          --ep-aur-cyan: rgba(14, 165, 201, 0.08);

          --ep-sb-thumb: rgba(71, 85, 105, 0.34);
          --ep-sb-thumb-hover: rgba(36, 87, 214, 0.62);

          --ep-shadow: 0 22px 48px -26px rgba(24, 32, 48, 0.22), 0 2px 6px rgba(24, 32, 48, 0.06);
          --ep-shadow-hover: 0 32px 62px -26px rgba(24, 32, 48, 0.28), 0 0 0 1px rgba(36, 87, 214, 0.12);
          --ep-insets:
            inset 0 1.5px 0 rgba(255, 255, 255, 0.88),
            inset 1.5px 0 0 rgba(255, 255, 255, 0.6),
            inset 0 -22px 40px -28px rgba(34, 211, 238, 0.24),
            inset 0 0 30px rgba(255, 255, 255, 0.25);
        }

        .ep-root {
          background: var(--ep-bg);
          color: var(--ep-ink);
          font-family: var(--ep-font-sans);
          position: relative;
          min-height: 100%;
          width: 100%;
          max-width: 100%;
          overflow-x: hidden;
          transition: background 0.4s ease, color 0.4s ease;
        }
        /* "clip" keeps the sticky navbar working; "hidden" would turn .ep-root into a scroll container. */
        @supports (overflow: clip) {
          .ep-root { overflow-x: clip; }
        }
        .ep-root * { box-sizing: border-box; }
        .ep-root [id] { scroll-margin-top: 96px; }
        .ep-root img, .ep-root svg { max-width: 100%; }
        .ep-mono { font-family: var(--ep-font-mono); font-variant-numeric: tabular-nums; }

        /* ===== Custom scrollbar (page + .ep-root), tuned to the active glass palette ===== */
        html:has(.ep-theme-dark) {
          --ep-sb-thumb: rgba(96, 165, 250, 0.38);
          --ep-sb-thumb-hover: rgba(96, 165, 250, 0.72);
          --ep-sb-track: rgba(255, 255, 255, 0.025);
        }
        html:has(.ep-theme-light) {
          --ep-sb-thumb: rgba(71, 85, 105, 0.34);
          --ep-sb-thumb-hover: rgba(36, 87, 214, 0.62);
          --ep-sb-track: rgba(30, 41, 59, 0.04);
        }
        html { --ep-sb-track: transparent; }

        /* Chromium / Safari / WebKit: 8px translucent pill thumb */
        @supports selector(::-webkit-scrollbar) {
          /* Chromium 121+ ignores ::-webkit-scrollbar when scrollbar-width / -color are set, so reset them. */
          html, body, .ep-root, .ep-root * { scrollbar-width: auto; scrollbar-color: auto; }

          html::-webkit-scrollbar, body::-webkit-scrollbar,
          .ep-root::-webkit-scrollbar, .ep-root *::-webkit-scrollbar { width: 8px; height: 8px; }

          html::-webkit-scrollbar-track, body::-webkit-scrollbar-track,
          .ep-root::-webkit-scrollbar-track, .ep-root *::-webkit-scrollbar-track { background: var(--ep-sb-track, transparent); }

          html::-webkit-scrollbar-thumb, body::-webkit-scrollbar-thumb,
          .ep-root::-webkit-scrollbar-thumb, .ep-root *::-webkit-scrollbar-thumb {
            background-color: var(--ep-sb-thumb, rgba(96, 165, 250, 0.38));
            border-radius: 999px;
            border: 1px solid transparent;
            background-clip: padding-box;
            transition: background-color 0.25s ease;
          }
          html::-webkit-scrollbar-thumb:hover, body::-webkit-scrollbar-thumb:hover,
          .ep-root::-webkit-scrollbar-thumb:hover, .ep-root *::-webkit-scrollbar-thumb:hover {
            background-color: var(--ep-sb-thumb-hover, rgba(96, 165, 250, 0.72));
          }
          html::-webkit-scrollbar-corner, body::-webkit-scrollbar-corner { background: transparent; }
        }

        /* Firefox: thin + translucent thumb */
        @supports not selector(::-webkit-scrollbar) {
          html, body, .ep-root, .ep-root * {
            scrollbar-width: thin;
            scrollbar-color: var(--ep-sb-thumb, rgba(96, 165, 250, 0.38)) transparent;
          }
        }

        /* ---------- static ambient aurora (no blur filters, no animation, no JS) ---------- */
        .ep-aurora-layer {
          position: absolute;
          inset: 0;
          z-index: 0;
          pointer-events: none;
          will-change: auto;
          contain: layout paint;
          background:
            radial-gradient(circle 440px at 6% 3%, var(--ep-aur-cobalt), transparent 70%),
            radial-gradient(circle 400px at 95% 6%, var(--ep-aur-indigo), transparent 70%),
            radial-gradient(circle 260px at 48% 13%, var(--ep-aur-cyan), transparent 70%),
            radial-gradient(circle 380px at 90% 36%, var(--ep-aur-emerald), transparent 70%),
            radial-gradient(circle 420px at 3% 58%, var(--ep-aur-cobalt), transparent 70%),
            radial-gradient(circle 440px at 96% 80%, var(--ep-aur-indigo), transparent 70%);
        }

        /* ---------- liquid glass core (blur capped for GPU headroom) ---------- */
        .ep-glass {
          position: relative;
          isolation: isolate;
          background:
            linear-gradient(128deg, var(--ep-sheen-a) 0%, rgba(255, 255, 255, 0) 34%, rgba(255, 255, 255, 0) 62%, var(--ep-sheen-b) 100%),
            radial-gradient(120% 80% at 0% 0%, var(--ep-sheen-glow), transparent 55%),
            var(--ep-surface);
          border: 1px solid var(--ep-border);
          border-radius: var(--ep-radius-lg);
          backdrop-filter: blur(12px) saturate(150%);
          -webkit-backdrop-filter: blur(12px) saturate(150%);
          box-shadow: var(--ep-shadow), var(--ep-insets);
        }
        @supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
          .ep-glass { background: var(--ep-surface-strong); }
        }

        /* 1.5px specular rim: bright top-left, cyan bottom-right */
        .ep-glass::before {
          content: "";
          position: absolute;
          inset: 0;
          border-radius: inherit;
          padding: 1.5px;
          background: linear-gradient(135deg, var(--ep-rim-hi) 0%, var(--ep-rim-mid) 18%, transparent 42%, transparent 68%, var(--ep-rim-lo) 100%);
          -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
          -webkit-mask-composite: xor;
          mask-composite: exclude;
          pointer-events: none;
          opacity: 0.85;
          transition: opacity 0.3s ease;
        }

        /* cursor spotlight (--mx / --my written from rAF) */
        .ep-spot::after {
          content: "";
          position: absolute;
          inset: 0;
          border-radius: inherit;
          z-index: -1;
          pointer-events: none;
          opacity: 0;
          transition: opacity 0.3s ease;
          background: radial-gradient(var(--ep-spot-r, 380px) circle at var(--mx, 50%) var(--my, 0%), var(--ep-spot), transparent 62%);
        }

        /* ---------- hover elevation (transform only; skipped on touch) ---------- */
        .ep-lift {
          transition:
            transform 0.5s var(--ep-spring),
            box-shadow 0.25s ease,
            background-color 0.25s ease,
            border-color 0.25s ease,
            color 0.25s ease;
        }
        .ep-lift:active { transform: translateY(-1px) scale(0.985); transition-duration: 0.15s; }
        @media (hover: hover) {
          .ep-glass:hover::before { opacity: 1; }
          .ep-spot:hover::after { opacity: 1; }
          .ep-lift:hover { transform: translateY(var(--ep-lift-y, -6px)); }
          .ep-glass.ep-lift:hover { box-shadow: var(--ep-shadow-hover), var(--ep-insets); }
        }

        /* ---------- scroll reveal: 0.35s, opacity + transform only ---------- */
        [data-reveal]:not([data-in]) {
          opacity: 0;
          transform: translateY(28px) scale(0.97);
        }
        [data-reveal][data-in] {
          animation: ep-reveal 0.35s var(--ep-ease) backwards;
          animation-delay: var(--ep-d, 0ms);
        }
        @keyframes ep-reveal {
          from { opacity: 0; transform: translateY(28px) scale(0.97); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }

        /* ---------- navbar ---------- */
        .ep-nav-wrap {
          position: sticky;
          top: 0;
          z-index: 50;
          padding: 16px var(--ep-pad-x) 0;
          transition: padding 0.4s var(--ep-ease);
        }
        .ep-nav-wrap-scrolled { padding-top: 10px; }
        .ep-nav {
          width: 100%;
          max-width: 1180px;
          margin: 0 auto;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          padding: 10px 14px 10px 18px;
          border-radius: 999px;
          transition: max-width 0.5s var(--ep-ease), padding 0.4s var(--ep-ease), box-shadow 0.3s ease;
        }
        .ep-nav-scrolled {
          max-width: 1020px;
          padding: 7px 10px 7px 16px;
          backdrop-filter: blur(16px) saturate(160%);
          -webkit-backdrop-filter: blur(16px) saturate(160%);
          box-shadow: var(--ep-shadow-hover), var(--ep-insets);
          --ep-spot-r: 300px;
        }
        /* refractive border shimmer: one sweep on morph, loops only while hovered */
        .ep-nav-scrolled::before {
          background: linear-gradient(90deg, var(--ep-rim-hi) 0%, transparent 28%, var(--ep-shimmer) 50%, transparent 72%, var(--ep-rim-hi) 100%);
          background-size: 640px 100%;
          animation: ep-shimmer 1.6s ease-out 1;
          opacity: 1;
        }
        @media (hover: hover) {
          .ep-nav-scrolled:hover::before { animation: ep-shimmer 4s linear infinite; }
        }
        @keyframes ep-shimmer { to { background-position: 640px 0; } }

        .ep-nav-brand {
          display: flex;
          align-items: center;
          gap: 9px;
          background: none;
          border: none;
          color: var(--ep-ink);
          font-family: var(--ep-font-display);
          font-size: 1.05rem;
          font-weight: 600;
          letter-spacing: -0.02em;
          cursor: pointer;
          padding: 4px;
          flex-shrink: 0;
        }
        .ep-crest { color: var(--ep-cobalt); flex-shrink: 0; }

        .ep-nav-links { position: relative; display: flex; align-items: center; gap: 4px; }
        .ep-nav-pill {
          position: absolute;
          top: 0;
          bottom: 0;
          left: 0;
          border-radius: 999px;
          background: var(--ep-pill-bg);
          box-shadow: inset 0 1.5px 0 var(--ep-rim-hi), 0 0 0 1px var(--ep-border-strong), 0 6px 18px -8px rgba(59, 130, 246, 0.5);
          pointer-events: none;
          transition: transform 0.5s var(--ep-spring), width 0.5s var(--ep-spring), opacity 0.3s ease;
        }
        .ep-nav-links button {
          position: relative;
          z-index: 1;
          background: none;
          border: none;
          color: var(--ep-ink-dim);
          font-family: inherit;
          font-size: 0.86rem;
          font-weight: 500;
          padding: 8px 13px;
          border-radius: 999px;
          cursor: pointer;
          white-space: nowrap;
          transition: color 0.25s ease;
        }
        .ep-nav-links button:hover,
        .ep-nav-links button.ep-nav-link-active { color: var(--ep-ink); }
        .ep-nav-actions { display: flex; align-items: center; gap: 8px; }
        .ep-nav-mobile { display: none; }

        .ep-icon-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 34px;
          height: 34px;
          flex-shrink: 0;
          border-radius: 999px;
          border: 1px solid var(--ep-border-strong);
          background: var(--ep-surface);
          color: var(--ep-ink);
          cursor: pointer;
          box-shadow: inset 0 1px 0 var(--ep-rim-mid);
        }
        /* Hamburger: hidden on desktop. The doubled class beats .ep-icon-btn's display. */
        .ep-nav-actions .ep-nav-burger { display: none; }

        .ep-btn-ghost {
          background: var(--ep-surface);
          border: 1px solid var(--ep-border-strong);
          color: var(--ep-ink);
          font-family: inherit;
          padding: 8px 16px;
          border-radius: 999px;
          font-size: 0.86rem;
          font-weight: 600;
          cursor: pointer;
          white-space: nowrap;
          box-shadow: inset 0 1px 0 var(--ep-rim-mid);
        }
        .ep-btn-ghost:hover { background: var(--ep-pill-bg); }

        .ep-btn-cta {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 7px;
          background:
            linear-gradient(180deg, rgba(255, 255, 255, 0.32), rgba(255, 255, 255, 0) 55%),
            linear-gradient(135deg, var(--ep-cobalt), var(--ep-indigo));
          color: #fff;
          font-family: inherit;
          border: none;
          padding: 9px 18px;
          border-radius: 999px;
          font-size: 0.86rem;
          font-weight: 700;
          cursor: pointer;
          white-space: nowrap;
          box-shadow:
            inset 0 1.5px 0 rgba(255, 255, 255, 0.5),
            0 12px 30px -10px color-mix(in srgb, var(--ep-cobalt) 75%, transparent);
        }
        .ep-btn-cta:hover {
          box-shadow:
            inset 0 1.5px 0 rgba(255, 255, 255, 0.6),
            0 18px 40px -10px color-mix(in srgb, var(--ep-cobalt) 90%, transparent),
            0 0 28px -4px color-mix(in srgb, var(--ep-cyan) 55%, transparent);
        }
        .ep-btn-lg { padding: 13px 24px; font-size: 0.95rem; --ep-lift-y: -6px; }

        /* ---------- pills ---------- */
        .ep-pill {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          max-width: 100%;
          padding: 7px 14px;
          border-radius: 999px;
          font-size: 0.78rem;
          font-weight: 600;
          line-height: 1.35;
          border: 1px solid var(--ep-border-strong);
          box-shadow: inset 0 1px 0 var(--ep-rim-mid);
        }
        .ep-pill svg { flex-shrink: 0; }
        .ep-pill-neutral { background: var(--ep-surface); color: var(--ep-ink-dim); }
        .ep-pill-risk { background: var(--ep-risk-soft); color: var(--ep-risk); border-color: color-mix(in srgb, var(--ep-risk) 40%, transparent); }
        .ep-pill-safe { background: var(--ep-safe-soft); color: var(--ep-safe); border-color: color-mix(in srgb, var(--ep-safe) 40%, transparent); }

        /* ---------- hero ---------- */
        .ep-hero {
          position: relative;
          z-index: 1;
          padding: clamp(40px, 8vw, 96px) var(--ep-pad-x) clamp(28px, 6vw, 64px);
          max-width: 1280px;
          margin: 0 auto;
        }
        .ep-hero-grid {
          display: grid;
          grid-template-columns: minmax(0, 1.05fr) minmax(0, 0.95fr);
          gap: clamp(28px, 5vw, 56px);
          align-items: center;
        }
        .ep-hero-copy { min-width: 0; }
        .ep-hero-copy h1 {
          font-family: var(--ep-font-display);
          font-size: clamp(1.9rem, 1.1rem + 2.7vw, 3.6rem);
          line-height: 1.08;
          letter-spacing: -0.03em;
          font-weight: 600;
          margin: 20px 0 18px;
          max-width: 15ch;
          overflow-wrap: break-word;
        }
        .ep-hero-sub { color: var(--ep-ink-dim); font-size: 1.04rem; line-height: 1.6; max-width: 46ch; margin: 0 0 30px; }
        .ep-hero-ctas { display: flex; gap: 12px; flex-wrap: wrap; }
        .ep-hero-sim { min-width: 0; }

        /* ---------- simulator ---------- */
        .ep-sim-card {
          width: 100%;
          max-width: 430px;
          margin-left: auto;
          padding: 24px;
          contain: layout paint;
          transition: transform 0.18s ease-out, box-shadow 0.3s ease;
        }
        @media (hover: hover) {
          .ep-sim-card:hover { box-shadow: var(--ep-shadow-hover), var(--ep-insets); }
        }
        .ep-sim-top { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 18px; }
        .ep-sim-label { display: flex; align-items: center; gap: 7px; font-size: 0.78rem; color: var(--ep-ink-dim); font-weight: 600; }

        .ep-sim-ring-row { display: flex; align-items: center; gap: 20px; margin-bottom: 22px; }
        .ep-ring { width: 110px; height: 110px; flex-shrink: 0; transform: rotate(-90deg); }
        .ep-ring-track { fill: none; stroke: var(--ep-border-strong); stroke-width: 9; }
        .ep-ring-arc { fill: none; stroke-width: 9; stroke-linecap: round; transition: stroke-dasharray 0.35s var(--ep-ease), stroke 0.3s ease; }
        .ep-ring-risk { stroke: var(--ep-risk); }
        .ep-ring-safe { stroke: var(--ep-safe); }
        .ep-ring-readout { display: flex; flex-direction: column; min-width: 0; }
        .ep-ring-score { font-size: 2.2rem; font-weight: 600; line-height: 1; }
        .ep-ring-sub { font-size: 0.74rem; color: var(--ep-ink-dim); margin-top: 6px; }

        .ep-sim-sliders { display: flex; flex-direction: column; gap: 15px; margin-bottom: 18px; }
        .ep-slider { display: flex; flex-direction: column; gap: 7px; min-width: 0; }
        .ep-slider-head { display: flex; justify-content: space-between; gap: 8px; font-size: 0.78rem; color: var(--ep-ink-dim); }
        .ep-slider-head .ep-mono { color: var(--ep-ink); font-weight: 600; }
        .ep-slider input[type="range"] {
          -webkit-appearance: none;
          appearance: none;
          display: block;
          width: 100%;
          height: 5px;
          margin: 6px 0;
          border-radius: 999px;
          background: linear-gradient(to right, var(--ep-cobalt) var(--ep-slider-fill), var(--ep-border-strong) var(--ep-slider-fill));
          cursor: pointer;
          touch-action: pan-y;
        }
        .ep-slider input[type="range"]::-webkit-slider-thumb {
          -webkit-appearance: none;
          width: 20px;
          height: 20px;
          border-radius: 50%;
          background: radial-gradient(circle at 35% 30%, #fff, #dbe7ff);
          border: 2px solid var(--ep-cobalt);
          box-shadow: 0 3px 10px rgba(0, 0, 0, 0.3), inset 0 1px 0 #fff;
          cursor: pointer;
        }
        .ep-slider input[type="range"]::-moz-range-thumb {
          width: 20px;
          height: 20px;
          border-radius: 50%;
          background: radial-gradient(circle at 35% 30%, #fff, #dbe7ff);
          border: 2px solid var(--ep-cobalt);
          cursor: pointer;
        }

        .ep-sim-rec {
          border-radius: var(--ep-radius-sm);
          padding: 12px 14px;
          font-size: 0.82rem;
          line-height: 1.5;
          border: 1px solid transparent;
          transition: background 0.3s ease, border-color 0.3s ease;
        }
        .ep-sim-rec p { margin: 0; }
        .ep-sim-rec-risk { background: var(--ep-risk-soft); color: var(--ep-ink); border-color: color-mix(in srgb, var(--ep-risk) 30%, transparent); }
        .ep-sim-rec-safe { background: var(--ep-safe-soft); color: var(--ep-ink); border-color: color-mix(in srgb, var(--ep-safe) 30%, transparent); }

        /* ---------- sections ---------- */
        .ep-section {
          position: relative;
          z-index: 1;
          max-width: 1180px;
          margin: 0 auto;
          padding: clamp(36px, 6vw, 70px) var(--ep-pad-x);
        }
        .ep-section-head { max-width: 56ch; margin-bottom: 30px; }
        .ep-section-head-left { margin-bottom: 0; }
        .ep-section-head h2 {
          font-family: var(--ep-font-display);
          font-size: clamp(1.4rem, 1.05rem + 1.4vw, 2.3rem);
          letter-spacing: -0.03em;
          font-weight: 600;
          margin: 0 0 10px;
          overflow-wrap: break-word;
        }
        .ep-section-head p { color: var(--ep-ink-dim); font-size: 0.98rem; line-height: 1.55; margin: 0; }

        /* ---------- bento ---------- */
        .ep-bento {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          grid-auto-rows: minmax(180px, auto);
          gap: 16px;
        }
        .ep-bento-card { padding: 26px; display: flex; flex-direction: column; contain: layout paint; }
        .ep-bento-lg { grid-column: span 2; }
        .ep-bento-sm { grid-column: span 1; }
        .ep-bento-icon {
          width: 40px;
          height: 40px;
          flex-shrink: 0;
          border-radius: 12px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          background: linear-gradient(180deg, var(--ep-sheen-a), transparent), var(--ep-surface-strong);
          border: 1px solid var(--ep-border-strong);
          box-shadow: inset 0 1.5px 0 var(--ep-rim-mid);
          color: var(--ep-cobalt);
          margin-bottom: 16px;
        }
        .ep-bento-card h3 { font-size: 1.05rem; font-weight: 700; margin: 0 0 8px; letter-spacing: -0.015em; }
        .ep-bento-card p { color: var(--ep-ink-dim); font-size: 0.89rem; line-height: 1.55; margin: 0; flex-grow: 1; }
        .ep-bento-meta { color: var(--ep-ink-dim); font-size: 0.72rem; margin-top: 16px; opacity: 0.85; overflow-wrap: anywhere; }

        /* ---------- roles ---------- */
        .ep-role-tabs { display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 20px; }
        .ep-role-tab {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 10px 18px;
          border-radius: 999px;
          color: var(--ep-ink-dim);
          font-family: inherit;
          font-size: 0.85rem;
          font-weight: 600;
          cursor: pointer;
          white-space: nowrap;
          --ep-spot-r: 150px;
          --ep-lift-y: -4px;
        }
        .ep-role-tab:hover { color: var(--ep-ink); }
        .ep-role-tab.ep-role-tab-active {
          color: #fff;
          background:
            linear-gradient(180deg, rgba(255, 255, 255, 0.3), rgba(255, 255, 255, 0) 55%),
            linear-gradient(135deg, var(--ep-cobalt), var(--ep-indigo));
          border-color: transparent;
        }
        .ep-role-panel { padding: 30px; animation: ep-panel-in 0.35s var(--ep-ease) both; }
        @keyframes ep-panel-in { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
        .ep-role-panel-head { display: flex; gap: 16px; align-items: flex-start; margin-bottom: 22px; }
        .ep-role-panel-head > div:last-child { min-width: 0; }
        .ep-role-panel-head .ep-bento-icon { margin-bottom: 0; }
        .ep-role-panel-head h3 { font-size: 1.15rem; font-weight: 700; margin: 0 0 4px; letter-spacing: -0.015em; }
        .ep-role-panel-head p { color: var(--ep-ink-dim); font-size: 0.9rem; margin: 0; }
        .ep-role-panel-body {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 28px;
          padding-top: 20px;
          border-top: 1px solid var(--ep-border-strong);
        }
        .ep-role-kicker { display: block; font-size: 0.74rem; color: var(--ep-ink-dim); font-weight: 600; margin-bottom: 12px; }
        .ep-role-tools { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }
        .ep-role-tools li {
          display: flex;
          align-items: center;
          gap: 9px;
          font-size: 0.88rem;
          animation: ep-tool-in 0.35s var(--ep-ease) both;
          animation-delay: calc(var(--i, 0) * 40ms);
        }
        @keyframes ep-tool-in { from { opacity: 0; transform: translateX(-8px); } to { opacity: 1; transform: translateX(0); } }
        .ep-role-tools li svg { color: var(--ep-safe); flex-shrink: 0; }
        .ep-role-workflow p { font-size: 0.88rem; line-height: 1.6; color: var(--ep-ink-dim); margin: 0; }

        /* ---------- architecture ---------- */
        .ep-arch-card { padding: 32px; overflow: hidden; }
        .ep-arch-steps { display: flex; align-items: center; justify-content: space-between; gap: 14px; margin-top: 26px; }
        .ep-arch-step { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; min-width: 0; flex: 1 1 0; }
        .ep-arch-step .ep-bento-icon { margin-bottom: 10px; }
        .ep-arch-step .ep-mono { font-size: 0.92rem; font-weight: 600; overflow-wrap: anywhere; }
        .ep-arch-sub { font-size: 0.74rem; color: var(--ep-ink-dim); }
        .ep-arch-arrow { color: var(--ep-ink-dim); opacity: 0.5; flex-shrink: 0; }

        /* ---------- cta banner ---------- */
        .ep-cta-banner {
          padding: clamp(28px, 5vw, 56px);
          text-align: center;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 20px;
          overflow: hidden;
          --ep-spot-r: 520px;
        }
        .ep-cta-glow {
          position: absolute;
          width: 520px;
          height: 260px;
          max-width: 100%;
          top: -110px;
          left: 50%;
          margin-left: -260px;
          background: radial-gradient(ellipse closest-side, var(--ep-aur-indigo), transparent);
          z-index: -1;
          pointer-events: none;
          will-change: auto;
        }
        .ep-cta-content { display: flex; flex-direction: column; align-items: center; gap: 10px; max-width: 48ch; }
        .ep-cta-content svg { color: var(--ep-cobalt); }
        .ep-cta-content h2 {
          font-family: var(--ep-font-display);
          font-size: clamp(1.35rem, 1rem + 1.4vw, 2.1rem);
          font-weight: 600;
          letter-spacing: -0.03em;
          margin: 0;
          overflow-wrap: break-word;
        }
        .ep-cta-content p { color: var(--ep-ink-dim); margin: 0; font-size: 0.95rem; }
        .ep-cta-banner .ep-hero-ctas { justify-content: center; }

        /* ---------- footer ---------- */
        .ep-footer {
          position: relative;
          z-index: 1;
          max-width: 1180px;
          margin: 0 auto;
          padding: 40px var(--ep-pad-x) 50px;
        }
        .ep-footer-row { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 16px; }
        .ep-footer-brand { cursor: default; }
        .ep-footer-links { display: flex; gap: 10px 22px; flex-wrap: wrap; }
        .ep-footer-links a { color: var(--ep-ink-dim); text-decoration: none; font-size: 0.85rem; transition: color 0.25s ease; }
        .ep-footer-links a:hover { color: var(--ep-ink); }
        .ep-footer-rule { height: 1px; background: var(--ep-border-strong); margin: 26px 0 20px; }
        .ep-footer-sig { color: var(--ep-ink-dim); font-size: 0.8rem; margin: 0; overflow-wrap: break-word; }

        /* ---------- load-in (hero only, one-shot) ---------- */
        .ep-animate-rise { animation: ep-rise 0.5s var(--ep-ease) both; }
        .ep-delay-1 { animation-delay: 0.05s; }
        .ep-delay-2 { animation-delay: 0.1s; }
        .ep-delay-3 { animation-delay: 0.15s; }
        @keyframes ep-rise { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: translateY(0); } }

        /* ---------- reduced motion ---------- */
        @media (prefers-reduced-motion: reduce) {
          .ep-root *, .ep-root *::before, .ep-root *::after {
            animation-duration: 0.01ms !important;
            animation-delay: 0ms !important;
            animation-iteration-count: 1 !important;
            transition-duration: 0.01ms !important;
          }
          [data-reveal]:not([data-in]) { opacity: 1; transform: none; }
        }

        /* ---------- focus ---------- */
        .ep-root button:focus-visible,
        .ep-root a:focus-visible,
        .ep-root input:focus-visible {
          outline: 2px solid var(--ep-cyan);
          outline-offset: 2px;
        }

        /* ===================== RESPONSIVE ===================== */

        /* Large desktop (1440px+) */
        @media (min-width: 1440px) {
          .ep-hero { max-width: 1360px; }
          .ep-section, .ep-footer { max-width: 1280px; }
          .ep-nav { max-width: 1280px; }
          .ep-nav-scrolled { max-width: 1100px; }
          .ep-sim-card { max-width: 460px; }
        }

        /* Tablet and below (<= 960px) */
        @media (max-width: 960px) {
          .ep-hero-grid { grid-template-columns: minmax(0, 1fr); }
          .ep-hero-copy h1 { max-width: 20ch; }
          .ep-sim-card { margin: 0 auto; }
          .ep-bento { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .ep-bento-lg { grid-column: span 2; }
          .ep-role-panel-body { grid-template-columns: minmax(0, 1fr); gap: 22px; }
        }

        /* Navbar collapses below 860px: links hide, hamburger + full-width glass drawer appear */
        @media (max-width: 860px) {
          .ep-nav-links { display: none; }
          .ep-nav-actions .ep-nav-burger { display: inline-flex; }
          .ep-nav-scrolled { max-width: 1180px; }
          .ep-nav-mobile {
            display: flex;
            flex-direction: column;
            width: 100%;
            max-width: 1180px;
            max-height: calc(100vh - 96px);
            overflow-y: auto;
            margin: 10px auto 0;
            padding: 10px;
            gap: 2px;
            border-radius: var(--ep-radius-lg);
            animation: ep-panel-in 0.25s var(--ep-ease) both;
          }
          .ep-nav-mobile button {
            display: flex;
            align-items: center;
            justify-content: space-between;
            background: none;
            border: none;
            color: var(--ep-ink);
            font-family: inherit;
            font-size: 0.95rem;
            font-weight: 600;
            padding: 14px 12px;
            border-radius: 14px;
            cursor: pointer;
          }
          .ep-nav-mobile button:active { background: var(--ep-border); }
          .ep-nav-mobile-actions { display: flex; gap: 10px; padding: 10px 2px 2px; }
          .ep-nav-mobile-actions button { flex: 1 1 0; justify-content: center; padding: 12px 16px; }

          .ep-arch-steps {
            display: grid;
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 22px 16px;
          }
          .ep-arch-arrow { display: none; }
        }

        /* Phones and small tablets (<= 720px) */
        @media (max-width: 720px) {
          .ep-glass { backdrop-filter: blur(10px) saturate(140%); -webkit-backdrop-filter: blur(10px) saturate(140%); }
          .ep-nav-scrolled { backdrop-filter: blur(14px) saturate(150%); -webkit-backdrop-filter: blur(14px) saturate(150%); }
          .ep-bento-card, .ep-role-panel, .ep-arch-card { padding: 22px; }
          .ep-bento { gap: 12px; }

          /* role tabs: one scrollable pill strip, bleeding to the screen edges */
          .ep-root .ep-role-tabs {
            flex-wrap: nowrap;
            overflow-x: auto;
            overflow-y: hidden;
            margin: 0 calc(-1 * var(--ep-pad-x)) 8px;
            padding: 10px var(--ep-pad-x) 14px;
            scroll-snap-type: x proximity;
            overscroll-behavior-x: contain;
            -webkit-overflow-scrolling: touch;
            scrollbar-width: none;
          }
          .ep-root .ep-role-tabs::-webkit-scrollbar { display: none; width: 0; height: 0; }
          .ep-root .ep-role-tab { flex: 0 0 auto; scroll-snap-align: center; box-shadow: var(--ep-insets); }
          .ep-root .ep-role-tab.ep-lift:hover { box-shadow: var(--ep-insets); }
        }

        /* Narrow phones: nav keeps brand + theme + menu; actions live in the drawer */
        @media (max-width: 560px) {
          .ep-nav-actions .ep-nav-signin,
          .ep-nav-actions .ep-nav-cta { display: none; }
          .ep-nav { padding: 8px 10px 8px 14px; gap: 10px; }
          .ep-hero-copy h1 { max-width: none; }
          .ep-hero-ctas { gap: 10px; }
          .ep-hero-ctas .ep-btn-lg { flex: 1 1 100%; justify-content: center; }
          .ep-sim-card { padding: 18px; }
          .ep-sim-ring-row { gap: 16px; }
          .ep-bento { grid-template-columns: minmax(0, 1fr); }
          .ep-bento-lg, .ep-bento-sm { grid-column: span 1; }
          .ep-bento-card { min-height: 0; }
          .ep-footer-row { flex-direction: column; align-items: flex-start; }
        }

        /* 360px and below */
        @media (max-width: 400px) {
          .ep-pill { font-size: 0.72rem; padding: 6px 12px; }
          .ep-ring { width: 92px; height: 92px; }
          .ep-ring-score { font-size: 1.9rem; }
          .ep-role-panel { padding: 18px; }
          .ep-role-panel-head { gap: 12px; }
          .ep-cta-banner { padding: 24px 18px; }
        }
        @media (max-width: 340px) {
          .ep-arch-steps { grid-template-columns: minmax(0, 1fr); }
        }

        /* Touch devices: no pointer tilt / spotlight */
        @media (hover: none) {
          .ep-sim-card { transform: none !important; }
          .ep-spot::after { display: none; }
        }
      `}</style>

      <div className="ep-aurora-layer" aria-hidden="true" />

      <Navbar onSignIn={safeSignIn} onRegister={safeRegister} theme={activeTheme} onToggleTheme={safeToggle} />

      <main>
        <Hero onSignIn={safeSignIn} onRegister={safeRegister} />
        <Capabilities />
        <RoleWorkspaces />
        <Architecture />
        <CtaBanner onSignIn={safeSignIn} onRegister={safeRegister} />
      </main>

      <Footer />
    </div>
  );
}

export default LandingPage;
