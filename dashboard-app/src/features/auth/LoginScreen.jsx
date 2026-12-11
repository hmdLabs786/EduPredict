import React, { useState, useEffect, useRef } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Sun,
  Moon,
  Lock,
  LineChart as LineChartIcon,
  ShieldCheck,
  KeyRound,
  User,
  Mail,
  AtSign,
  Hash,
  Eye,
  EyeOff,
  AlertTriangle,
  CheckCircle2,
  Info,
  Loader2,
  X,
  Users,
  GraduationCap,
  BarChart3,
  Circle,
  Building2,
  Phone,
  BookOpen,
  Search,
} from "lucide-react";
import { useTheme } from "../../lib/theme";
import { API_BASE } from "../../lib/api";

/* ------------------------------------------------------------------
   EduPredict — Sign In & Create Account (LoginScreen)
   Same liquid-glass design system as LandingPage.jsx:
   .ep-theme-dark / .ep-theme-light tokens, hexagonal Crest,
   Fraunces + Plus Jakarta Sans, ambient aurora orbs.
   Self-contained: scoped styles, standard hooks, lucide-react only.
   ------------------------------------------------------------------ */

const ROLE_OPTIONS = [
  {
    value: "teacher",
    label: "Class Teacher",
    icon: Users,
    desc: "Capture attendance, follow the at-risk roster for your own classes, and schedule parent meetings.",
  },
  {
    value: "student",
    label: "Student Portal",
    icon: GraduationCap,
    desc: "See your own progress and risk snapshot in plain language, and test what-if GPA plans.",
  },
  {
    value: "analyst",
    label: "Data Analyst",
    icon: BarChart3,
    desc: "Explore model performance, query the warehouse, and export cohorts for analysis.",
  },
];

const FEATURES = [
  { icon: Lock, text: "Role-enforced access for Admin, Teacher, Student & Analyst" },
  { icon: LineChartIcon, text: "Live ML risk & GPA calculators" },
  { icon: ShieldCheck, text: "Optional TOTP two-factor protection" },
];

const EMPTY_LOGIN = { username: "", password: "", totp_code: "" };
const EMPTY_REGISTER = {
  role: "student",
  full_name: "",
  father_name: "",
  email: "",
  phone: "",
  age: "",
  gender: "Male",
  username: "",
  password: "",
  student_id: "",
  institution_id: "",
  class_name: "Grade 9",
};

/* rAF-throttled cursor spotlight: pointer events store coordinates; one read + write per frame. */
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

/* JSON POST with cookies. Never throws on a non-JSON body. */
async function postJSON(url, body) {
  const res = await fetch(url, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  let data = {};
  try {
    data = (await res.json()) || {};
  } catch (err) {
    data = {};
  }
  return { res, data };
}

/* Pull a human-readable message out of whatever shape the server returns. */
function extractMessage(data) {
  if (!data || typeof data !== "object") return "";
  const raw = data.error || data.message;
  if (typeof raw === "string") return raw;
  if (Array.isArray(raw)) return raw.filter((x) => typeof x === "string").join(" ");
  return "";
}

function passwordRules(pw) {
  return [
    { ok: pw.length >= 10, label: "10+ characters" },
    { ok: /[A-Za-z]/.test(pw), label: "1 letter" },
    { ok: /\d/.test(pw), label: "1 digit" },
  ];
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

/* ---------------------------- Small building blocks ---------------------------- */

function Banner({ tone, children }) {
  const Icon = tone === "error" ? AlertTriangle : tone === "success" ? CheckCircle2 : Info;
  return (
    <div className={`lg-banner lg-banner-${tone}`} role={tone === "error" ? "alert" : "status"}>
      <Icon size={17} aria-hidden="true" />
      <p>{children}</p>
    </div>
  );
}

function Field({ id, label, icon: Icon, labelExtra, inputClassName, children, ...input }) {
  return (
    <div className="lg-field">
      <div className="lg-label-row">
        <label className="lg-label" htmlFor={id}>
          {label}
        </label>
        {labelExtra}
      </div>
      <div className="lg-input-wrap">
        <Icon size={16} className="lg-icon" aria-hidden="true" />
        <input id={id} className={`lg-input ${inputClassName || ""}`} {...input} />
        {children}
      </div>
    </div>
  );
}

function PasswordField({ id, label, labelExtra, value, onChange, autoComplete, show, onToggle, describedBy, placeholder }) {
  return (
    <Field
      id={id}
      label={label}
      icon={Lock}
      labelExtra={labelExtra}
      inputClassName="lg-input-pw"
      type={show ? "text" : "password"}
      value={value}
      onChange={onChange}
      autoComplete={autoComplete}
      placeholder={placeholder}
      aria-describedby={describedBy}
      required
    >
      <button
        type="button"
        className="lg-eye"
        onClick={onToggle}
        aria-label={show ? "Hide password" : "Show password"}
        aria-pressed={show}
      >
        {show ? <EyeOff size={16} /> : <Eye size={16} />}
      </button>
    </Field>
  );
}

/* ---------------------------- Forgot password helper ---------------------------- */

function ForgotModal({ onClose }) {
  const dialogRef = useRef(null);
  const closeRef = useRef(null);
  const closeFn = useRef(onClose);
  closeFn.current = onClose;

  useEffect(() => {
    const previouslyFocused = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    if (closeRef.current) closeRef.current.focus();

    const onKey = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeFn.current();
        return;
      }
      if (e.key === "Tab" && dialogRef.current) {
        const items = dialogRef.current.querySelectorAll("button, [href], input, [tabindex]:not([tabindex='-1'])");
        if (!items.length) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
      if (previouslyFocused && previouslyFocused.focus) previouslyFocused.focus();
    };
  }, []);

  return (
    <div
      className="lg-modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="ep-glass ep-spot lg-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="lg-forgot-title"
        aria-describedby="lg-forgot-desc"
        {...spot}
      >
        <button ref={closeRef} type="button" className="ep-icon-btn lg-modal-x" onClick={onClose} aria-label="Close">
          <X size={16} />
        </button>
        <div className="lg-modal-icon">
          <KeyRound size={20} />
        </div>
        <h3 id="lg-forgot-title">Forgot your password?</h3>
        <p id="lg-forgot-desc" className="lg-modal-lead">
          Passwords can't be reset from this screen. Your System Administrator handles credential resets for everyone
          in the workspace.
        </p>
        <ol className="lg-steps">
          <li>
            <span className="lg-step-n ep-mono">1</span>
            <span>Contact your System Administrator.</span>
          </li>
          <li>
            <span className="lg-step-n ep-mono">2</span>
            <span>Ask for a credential reset. They can find your account under:</span>
          </li>
        </ol>
        <div className="lg-path ep-mono">Governance → User Approvals &amp; Logs</div>
        <ol className="lg-steps lg-steps-after" start={3}>
          <li>
            <span className="lg-step-n ep-mono">3</span>
            <span>Come back here and sign in once they confirm.</span>
          </li>
        </ol>
        <p className="lg-modal-tip">Tip: share your username or Student ID so they can find your account quickly.</p>
        <button type="button" className="ep-btn-cta lg-modal-done" onClick={onClose}>
          Got it
        </button>
      </div>
    </div>
  );
}

/* ---------------------------- Root component ---------------------------- */

export function LoginScreen({ initialMode = "login", onSuccess, onBack, theme: themeProp, onToggleTheme }) {
  const { theme: ctxTheme, toggleTheme: ctxToggleTheme } = useTheme();
  const [mode, setMode] = useState(initialMode === "register" ? "register" : "login");
  const [notice, setNotice] = useState(null);
  const [loading, setLoading] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);

  const [login, setLogin] = useState(EMPTY_LOGIN);
  const [show2fa, setShow2fa] = useState(false);
  const [twoFaRequired, setTwoFaRequired] = useState(false);
  const [reg, setReg] = useState(EMPTY_REGISTER);
  const [institutions, setInstitutions] = useState([]);
  const [instQuery, setInstQuery] = useState("");
  const [instLoading, setInstLoading] = useState(false);

  const mountedRef = useRef(true);
  const totpRef = useRef(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  /* Fetch institutions for live searchable selector during registration. */
  useEffect(() => {
    if (mode !== "register") return;
    let active = true;
    setInstLoading(true);
    const q = instQuery.trim();
    const url = `${API_BASE}/institutions${q ? `?search=${encodeURIComponent(q)}` : ""}`;
    fetch(url)
      .then((r) => (r.ok ? r.json() : { institutions: [] }))
      .then((data) => {
        if (!active) return;
        const list = Array.isArray(data?.institutions) ? data.institutions : [];
        setInstitutions(list);
      })
      .catch(() => {
        if (active) setInstitutions([]);
      })
      .finally(() => {
        if (active) setInstLoading(false);
      });
    return () => {
      active = false;
    };
  }, [mode, instQuery]);

  /* Follow the parent if it switches between login / register. */
  useEffect(() => {
    setMode(initialMode === "register" ? "register" : "login");
    setNotice(null);
    setShowPw(false);
  }, [initialMode]);

  /* Move focus to the 2FA field when it appears. */
  useEffect(() => {
    if (show2fa && mode === "login" && totpRef.current) totpRef.current.focus();
  }, [show2fa, mode]);

  const activeTheme = themeProp ?? ctxTheme ?? "dark";
  const isDark = activeTheme === "dark";
  const themeClass = isDark ? "ep-theme-dark" : "ep-theme-light";
  const roleInfo = ROLE_OPTIONS.find((r) => r.value === reg.role) || ROLE_OPTIONS[1];
  const rules = passwordRules(reg.password);
  const safeToggle = onToggleTheme || ctxToggleTheme || (() => {});

  const switchMode = (next) => {
    if (next === mode) return;
    setMode(next);
    setNotice(null);
    setShowPw(false);
  };

  const setLoginField = (key) => (e) => setLogin((s) => ({ ...s, [key]: e.target.value }));
  const setRegField = (key) => (e) => setReg((s) => ({ ...s, [key]: e.target.value }));

  /* ---- POST /api/auth/login ---- */
  const handleLogin = async (e) => {
    e.preventDefault();
    if (loading) return;
    setNotice(null);

    const username = login.username.trim();
    const code = login.totp_code.trim();
    if (!username || !login.password) {
      setNotice({ tone: "error", text: "Enter your username (or Student ID) and password." });
      return;
    }
    if (show2fa && twoFaRequired && !code) {
      setNotice({ tone: "error", text: "Enter the 6-digit code from your authenticator app." });
      return;
    }
    if (show2fa && code && code.length !== 6) {
      setNotice({ tone: "error", text: "The authentication code must be 6 digits." });
      return;
    }

    setLoading(true);
    try {
      const payload = { username, password: login.password };
      if (show2fa && code) payload.totp_code = code;
      const { res, data } = await postJSON("/api/auth/login", payload);
      if (!mountedRef.current) return;

      if (data.requires_2fa && !data.user) {
        setShow2fa(true);
        setTwoFaRequired(true);
        const serverMsg = extractMessage(data);
        if (code && serverMsg) {
          setNotice({ tone: "error", text: serverMsg });
        } else {
          setNotice({ tone: "info", text: "Two-factor protection is on for this account. Enter your 6-digit code to continue." });
        }
        return;
      }

      if (res.ok) {
        if (onSuccess) onSuccess(data.user || data);
        return;
      }

      const serverMsg = extractMessage(data);
      let fallback = "We couldn't sign you in. Please try again.";
      if (res.status === 401) fallback = "Incorrect username or password.";
      else if (res.status === 403) fallback = "This account is awaiting administrator approval.";
      else if (res.status === 429) fallback = "Too many attempts. Please wait a moment and try again.";
      else if (res.status >= 500) fallback = "The server ran into a problem. Please try again shortly.";
      setNotice({ tone: "error", text: serverMsg || fallback });
    } catch (err) {
      if (mountedRef.current) {
        setNotice({ tone: "error", text: "Can't reach the server. Check your connection and try again." });
      }
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  };

  /* ---- POST /api/auth/register ---- */
  const handleRegister = async (e) => {
    e.preventDefault();
    if (loading) return;
    setNotice(null);

    if (!passwordRules(reg.password).every((r) => r.ok)) {
      setNotice({
        tone: "error",
        text: "Your password needs at least 10 characters, including 1 letter and 1 digit.",
      });
      return;
    }

    if (!reg.institution_id.trim()) {
      setNotice({
        tone: "error",
        text: "Please search and select your institution before creating an account.",
      });
      return;
    }

    const payload = {
      full_name: reg.full_name.trim(),
      email: reg.email.trim(),
      username: reg.username.trim(),
      password: reg.password,
      role: reg.role,
      institution_id: reg.institution_id.trim(),
    };
    if (reg.role === "teacher" || reg.role === "student") {
      payload.class_name = reg.class_name;
    }
    if (reg.role === "student") {
      payload.student_id = reg.student_id.trim();
      if (reg.father_name.trim()) payload.father_name = reg.father_name.trim();
      if (reg.phone.trim()) payload.phone = reg.phone.trim();
      if (reg.age !== "") payload.age = Number(reg.age);
      if (reg.gender) payload.gender = reg.gender;
    }

    setLoading(true);
    try {
      const { res, data } = await postJSON("/api/auth/register", payload);
      if (!mountedRef.current) return;

      if (res.ok) {
        setLogin({ username: payload.username, password: "", totp_code: "" });
        setShow2fa(false);
        setTwoFaRequired(false);
        setReg(EMPTY_REGISTER);
        setShowPw(false);
        setMode("login");
        setNotice({
          tone: "success",
          text: "Account created — awaiting administrator approval before first sign-in",
        });
        return;
      }

      const serverMsg = extractMessage(data);
      let fallback = "We couldn't create your account. Please check your details and try again.";
      if (res.status === 409) fallback = "That username or email is already registered.";
      else if (res.status === 429) fallback = "Too many attempts. Please wait a moment and try again.";
      else if (res.status >= 500) fallback = "The server ran into a problem. Please try again shortly.";
      setNotice({ tone: "error", text: serverMsg || fallback });
    } catch (err) {
      if (mountedRef.current) {
        setNotice({ tone: "error", text: "Can't reach the server. Check your connection and try again." });
      }
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  };

  const isLogin = mode === "login";

  return (
    <div className={`ep-root lg-root ${themeClass}`}>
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

        /* ===== Obsidian Liquid Glass (dark) ===== */
        .ep-theme-dark {
          color-scheme: dark;
          --ep-bg: #04060A;
          --ep-surface: rgba(20, 28, 46, 0.46);
          --ep-surface-strong: rgba(16, 22, 38, 0.78);
          --ep-input-bg: rgba(6, 10, 20, 0.42);
          --ep-border: rgba(148, 163, 184, 0.14);
          --ep-border-strong: rgba(226, 232, 240, 0.22);
          --ep-ink: #F2F5FB;
          --ep-ink-dim: #9AA6C0;
          --ep-cobalt: #3B82F6;
          --ep-indigo: #6366F1;
          --ep-emerald: #10B981;
          --ep-cyan: #22D3EE;
          --ep-risk: #FB7185;
          --ep-risk-soft: rgba(251, 113, 133, 0.14);
          --ep-safe: #34D399;
          --ep-safe-soft: rgba(52, 211, 153, 0.14);
          --ep-info-soft: rgba(59, 130, 246, 0.14);

          --ep-sheen-a: rgba(255, 255, 255, 0.13);
          --ep-sheen-b: rgba(103, 232, 249, 0.08);
          --ep-sheen-glow: rgba(125, 211, 252, 0.10);
          --ep-spot: rgba(147, 197, 253, 0.22);
          --ep-rim-hi: rgba(255, 255, 255, 0.9);
          --ep-rim-mid: rgba(255, 255, 255, 0.35);
          --ep-rim-lo: rgba(103, 232, 249, 0.4);
          --ep-pill-bg: rgba(255, 255, 255, 0.12);

          --ep-aur-cobalt: rgba(59, 130, 246, 0.30);
          --ep-aur-indigo: rgba(99, 102, 241, 0.26);
          --ep-aur-emerald: rgba(16, 185, 129, 0.18);
          --ep-aur-cyan: rgba(34, 211, 238, 0.14);

          --ep-sb-thumb: rgba(96, 165, 250, 0.38);
          --ep-sb-thumb-hover: rgba(96, 165, 250, 0.72);

          --ep-shadow: 0 24px 56px -28px rgba(0, 0, 0, 0.75), 0 2px 6px rgba(0, 0, 0, 0.35);
          --ep-shadow-hover: 0 34px 70px -28px rgba(0, 0, 0, 0.85), 0 0 0 1px rgba(147, 197, 253, 0.12);
          --ep-insets:
            inset 0 1.5px 0 rgba(255, 255, 255, 0.34),
            inset 1.5px 0 0 rgba(255, 255, 255, 0.16),
            inset 0 -22px 40px -28px rgba(103, 232, 249, 0.30),
            inset 0 0 30px rgba(255, 255, 255, 0.03);
        }

        /* ===== Frosted Alabaster Glass (light) ===== */
        .ep-theme-light {
          color-scheme: light;
          --ep-bg: #F4F1EA;
          --ep-surface: rgba(255, 255, 255, 0.55);
          --ep-surface-strong: rgba(255, 255, 255, 0.85);
          --ep-input-bg: rgba(255, 255, 255, 0.72);
          --ep-border: rgba(30, 41, 59, 0.10);
          --ep-border-strong: rgba(30, 41, 59, 0.18);
          --ep-ink: #191E2B;
          --ep-ink-dim: #566074;
          --ep-cobalt: #2457D6;
          --ep-indigo: #4F46E5;
          --ep-emerald: #0C8F63;
          --ep-cyan: #0EA5C9;
          --ep-risk: #DC3C57;
          --ep-risk-soft: rgba(220, 60, 87, 0.10);
          --ep-safe: #0C8F63;
          --ep-safe-soft: rgba(12, 143, 99, 0.10);
          --ep-info-soft: rgba(36, 87, 214, 0.10);

          --ep-sheen-a: rgba(255, 255, 255, 0.75);
          --ep-sheen-b: rgba(34, 211, 238, 0.10);
          --ep-sheen-glow: rgba(255, 255, 255, 0.6);
          --ep-spot: rgba(36, 87, 214, 0.13);
          --ep-rim-hi: rgba(255, 255, 255, 1);
          --ep-rim-mid: rgba(255, 255, 255, 0.7);
          --ep-rim-lo: rgba(14, 165, 200, 0.45);
          --ep-pill-bg: rgba(255, 255, 255, 0.95);

          --ep-aur-cobalt: rgba(36, 87, 214, 0.18);
          --ep-aur-indigo: rgba(79, 70, 229, 0.15);
          --ep-aur-emerald: rgba(12, 143, 99, 0.12);
          --ep-aur-cyan: rgba(14, 165, 201, 0.12);

          --ep-sb-thumb: rgba(71, 85, 105, 0.34);
          --ep-sb-thumb-hover: rgba(36, 87, 214, 0.62);

          --ep-shadow: 0 22px 48px -26px rgba(30, 30, 50, 0.28), 0 2px 6px rgba(30, 30, 50, 0.06);
          --ep-shadow-hover: 0 32px 62px -26px rgba(30, 40, 90, 0.34), 0 0 0 1px rgba(36, 87, 214, 0.10);
          --ep-insets:
            inset 0 1.5px 0 rgba(255, 255, 255, 0.95),
            inset 1.5px 0 0 rgba(255, 255, 255, 0.7),
            inset 0 -22px 40px -28px rgba(34, 211, 238, 0.38),
            inset 0 0 30px rgba(255, 255, 255, 0.35);
        }

        .ep-root {
          background: var(--ep-bg);
          color: var(--ep-ink);
          font-family: var(--ep-font-sans);
          position: relative;
          min-height: 100vh;
          min-height: 100dvh;
          width: 100%;
          max-width: 100%;
          overflow-x: hidden;
          transition: background 0.4s ease, color 0.4s ease;
        }
        @supports (overflow: clip) {
          .ep-root { overflow-x: clip; }
        }
        .ep-root * { box-sizing: border-box; }
        .ep-mono { font-family: var(--ep-font-mono); font-variant-numeric: tabular-nums; }

        /* ===== Custom scrollbar (matches LandingPage) ===== */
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
        @supports selector(::-webkit-scrollbar) {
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
        @supports not selector(::-webkit-scrollbar) {
          html, body, .ep-root, .ep-root * {
            scrollbar-width: thin;
            scrollbar-color: var(--ep-sb-thumb, rgba(96, 165, 250, 0.38)) transparent;
          }
        }

        /* ---------- liquid glass core ---------- */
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
          .ep-lift:hover { transform: translateY(var(--ep-lift-y, -4px)); }
          .ep-glass.ep-lift:hover { box-shadow: var(--ep-shadow-hover), var(--ep-insets); }
        }

        /* ---------- shared controls ---------- */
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
          padding: 4px;
          flex-shrink: 0;
        }
        .ep-crest { color: var(--ep-cobalt); flex-shrink: 0; }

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
        .ep-btn-ghost {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          background: var(--ep-surface);
          border: 1px solid var(--ep-border-strong);
          color: var(--ep-ink);
          font-family: inherit;
          padding: 8px 16px 8px 12px;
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
          gap: 8px;
          background:
            linear-gradient(180deg, rgba(255, 255, 255, 0.32), rgba(255, 255, 255, 0) 55%),
            linear-gradient(135deg, var(--ep-cobalt), var(--ep-indigo));
          color: #fff;
          font-family: inherit;
          border: none;
          padding: 13px 22px;
          border-radius: 999px;
          font-size: 0.95rem;
          font-weight: 700;
          cursor: pointer;
          white-space: nowrap;
          box-shadow:
            inset 0 1.5px 0 rgba(255, 255, 255, 0.5),
            0 12px 30px -10px color-mix(in srgb, var(--ep-cobalt) 75%, transparent);
        }
        .ep-btn-cta:hover:not(:disabled) {
          box-shadow:
            inset 0 1.5px 0 rgba(255, 255, 255, 0.6),
            0 18px 40px -10px color-mix(in srgb, var(--ep-cobalt) 90%, transparent),
            0 0 28px -4px color-mix(in srgb, var(--ep-cyan) 55%, transparent);
        }
        .ep-btn-cta:disabled { opacity: 0.78; cursor: progress; }

        .ep-root button:focus-visible,
        .ep-root a:focus-visible {
          outline: 2px solid var(--ep-cyan);
          outline-offset: 2px;
        }

        /* ===================== LOGIN SCREEN ===================== */

        /* ---------- ambient aurora (fixed, transform-only drift) ---------- */
        .lg-aurora {
          position: fixed;
          inset: 0;
          overflow: hidden;
          pointer-events: none;
          z-index: 0;
        }
        .lg-orb {
          position: absolute;
          border-radius: 50%;
          will-change: transform;
          animation: lg-drift-a 34s ease-in-out infinite alternate;
        }
        .lg-orb-1 { width: min(62vw, 620px); height: min(62vw, 620px); top: -14%; left: -12%; background: radial-gradient(circle, var(--ep-aur-cobalt), transparent 68%); }
        .lg-orb-2 { width: min(54vw, 540px); height: min(54vw, 540px); top: -8%; right: -14%; background: radial-gradient(circle, var(--ep-aur-indigo), transparent 68%); animation-name: lg-drift-b; animation-duration: 40s; }
        .lg-orb-3 { width: min(58vw, 580px); height: min(58vw, 580px); bottom: -22%; left: 22%; background: radial-gradient(circle, var(--ep-aur-emerald), transparent 68%); animation-name: lg-drift-c; animation-duration: 46s; }
        .lg-orb-4 { width: min(30vw, 300px); height: min(30vw, 300px); top: 42%; right: 10%; background: radial-gradient(circle, var(--ep-aur-cyan), transparent 68%); animation-name: lg-drift-b; animation-duration: 52s; }
        @keyframes lg-drift-a { from { transform: translate3d(0, 0, 0) scale(1); } to { transform: translate3d(6vw, 5vh, 0) scale(1.08); } }
        @keyframes lg-drift-b { from { transform: translate3d(0, 0, 0) scale(1); } to { transform: translate3d(-6vw, 7vh, 0) scale(1.06); } }
        @keyframes lg-drift-c { from { transform: translate3d(0, 0, 0) scale(1); } to { transform: translate3d(5vw, -6vh, 0) scale(1.1); } }

        /* ---------- shell ---------- */
        .lg-shell {
          position: relative;
          z-index: 1;
          min-height: 100vh;
          min-height: 100dvh;
          display: flex;
          flex-direction: column;
          padding: 0 var(--ep-pad-x);
        }
        .lg-top { position: sticky; top: 0; z-index: 40; padding-top: 16px; }
        .lg-topbar {
          display: grid;
          grid-template-columns: 1fr auto 1fr;
          align-items: center;
          gap: 12px;
          max-width: 1180px;
          margin: 0 auto;
          padding: 8px 10px 8px 10px;
          border-radius: 999px;
        }
        .lg-top-left { justify-self: start; min-width: 0; }
        .lg-top-center { justify-self: center; }
        .lg-top-right { justify-self: end; }
        .lg-main {
          flex: 1;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: clamp(24px, 5vw, 56px) 0;
        }

        /* ---------- asymmetrical two-column layout (max-w-5xl) ---------- */
        .lg-grid {
          width: 100%;
          max-width: 1024px;
          display: grid;
          grid-template-columns: minmax(0, 1.05fr) minmax(0, 0.95fr);
          gap: clamp(28px, 5vw, 64px);
          align-items: center;
        }
        .lg-left { display: flex; flex-direction: column; gap: 28px; min-width: 0; }
        .lg-copy h1 {
          font-family: var(--ep-font-display);
          font-size: clamp(1.9rem, 1.1rem + 2.7vw, 3.3rem);
          line-height: 1.08;
          letter-spacing: -0.03em;
          font-weight: 600;
          margin: 0 0 16px;
          max-width: 14ch;
          overflow-wrap: break-word;
        }
        .lg-copy p { color: var(--ep-ink-dim); font-size: 1.02rem; line-height: 1.6; max-width: 44ch; margin: 0; }

        .lg-features { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 12px; }
        .lg-feature {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 12px 18px 12px 12px;
          border-radius: 22px;
          font-size: 0.88rem;
          font-weight: 600;
          line-height: 1.4;
          max-width: 440px;
          --ep-spot-r: 240px;
          animation: lg-rise 0.5s var(--ep-ease) both;
        }
        .lg-feature:nth-child(2) { animation-delay: 0.06s; }
        .lg-feature:nth-child(3) { animation-delay: 0.12s; }
        .lg-feature-icon {
          width: 34px;
          height: 34px;
          flex-shrink: 0;
          border-radius: 50%;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          background: linear-gradient(180deg, var(--ep-sheen-a), transparent), var(--ep-surface-strong);
          border: 1px solid var(--ep-border-strong);
          box-shadow: inset 0 1.5px 0 var(--ep-rim-mid);
          color: var(--ep-cobalt);
        }

        /* ---------- auth console ---------- */
        .lg-console { padding: clamp(22px, 3.2vw, 32px); animation: lg-rise 0.5s var(--ep-ease) both; --ep-spot-r: 420px; min-width: 0; }

        .lg-seg {
          position: relative;
          display: grid;
          grid-template-columns: 1fr 1fr;
          padding: 4px;
          border-radius: 999px;
          background: var(--ep-input-bg);
          border: 1px solid var(--ep-border-strong);
          box-shadow: inset 0 1.5px 0 var(--ep-rim-mid);
        }
        .lg-seg-thumb {
          position: absolute;
          top: 4px;
          bottom: 4px;
          left: 4px;
          width: calc((100% - 8px) / 2);
          border-radius: 999px;
          background:
            linear-gradient(180deg, rgba(255, 255, 255, 0.3), rgba(255, 255, 255, 0) 55%),
            linear-gradient(135deg, var(--ep-cobalt), var(--ep-indigo));
          box-shadow:
            inset 0 1.5px 0 rgba(255, 255, 255, 0.5),
            0 8px 20px -8px color-mix(in srgb, var(--ep-cobalt) 70%, transparent);
          transition: transform 0.45s var(--ep-spring);
        }
        .lg-seg[data-mode="register"] .lg-seg-thumb { transform: translateX(100%); }
        .lg-seg button {
          position: relative;
          z-index: 1;
          background: none;
          border: none;
          padding: 10px 12px;
          border-radius: 999px;
          font-family: inherit;
          font-size: 0.86rem;
          font-weight: 700;
          color: var(--ep-ink-dim);
          cursor: pointer;
          transition: color 0.25s ease;
        }
        .lg-seg button:hover { color: var(--ep-ink); }
        .lg-seg button[aria-selected="true"] { color: #fff; }

        .lg-head { margin: 22px 0 18px; }
        .lg-head h2 {
          font-family: var(--ep-font-display);
          font-size: clamp(1.45rem, 1.1rem + 1vw, 1.85rem);
          letter-spacing: -0.03em;
          font-weight: 600;
          margin: 0 0 6px;
        }
        .lg-head p { margin: 0; color: var(--ep-ink-dim); font-size: 0.9rem; line-height: 1.5; }

        .lg-form { display: flex; flex-direction: column; gap: 16px; animation: lg-form-in 0.4s var(--ep-ease) both; }
        @keyframes lg-form-in { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes lg-rise { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: translateY(0); } }

        /* ---------- inputs ---------- */
        .lg-field { display: flex; flex-direction: column; gap: 7px; min-width: 0; }
        .lg-field-in { animation: lg-form-in 0.35s var(--ep-ease) both; }
        .lg-label-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
        .lg-label { font-size: 0.78rem; font-weight: 600; color: var(--ep-ink-dim); }
        .lg-link {
          background: none;
          border: none;
          padding: 0;
          font-family: inherit;
          font-size: 0.78rem;
          font-weight: 600;
          color: var(--ep-cobalt);
          cursor: pointer;
        }
        .lg-link:hover { text-decoration: underline; text-underline-offset: 3px; }

        .lg-input-wrap {
          position: relative;
          display: flex;
          align-items: center;
          border-radius: 14px;
          background: linear-gradient(180deg, var(--ep-sheen-a), transparent 60%), var(--ep-input-bg);
          border: 1px solid var(--ep-border-strong);
          box-shadow: inset 0 1.5px 0 var(--ep-rim-mid);
          transition: border-color 0.2s ease, box-shadow 0.25s ease;
        }
        .lg-input-wrap:focus-within {
          border-color: var(--ep-cobalt);
          box-shadow:
            inset 0 1.5px 0 var(--ep-rim-hi),
            0 0 0 3px color-mix(in srgb, var(--ep-cobalt) 30%, transparent),
            0 0 24px -6px color-mix(in srgb, var(--ep-cyan) 45%, transparent);
        }
        .lg-icon { position: absolute; left: 14px; color: var(--ep-ink-dim); pointer-events: none; transition: color 0.2s ease; }
        .lg-input-wrap:focus-within .lg-icon { color: var(--ep-cobalt); }
        .lg-input {
          width: 100%;
          min-width: 0;
          background: transparent;
          border: none;
          outline: none;
          color: var(--ep-ink);
          font-family: inherit;
          font-size: 1rem;
          padding: 13px 14px 13px 42px;
          border-radius: 14px;
        }
        .lg-input::placeholder { color: var(--ep-ink-dim); opacity: 0.6; }
        .lg-input-pw { padding-right: 48px; }
        .lg-input:-webkit-autofill {
          -webkit-text-fill-color: var(--ep-ink);
          caret-color: var(--ep-ink);
          transition: background-color 600000s 0s, color 600000s 0s;
        }
        .lg-input-code {
          font-family: var(--ep-font-mono);
          font-size: 1.15rem;
          letter-spacing: 0.42em;
          font-variant-numeric: tabular-nums;
        }
        .lg-eye {
          position: absolute;
          right: 5px;
          width: 36px;
          height: 36px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          background: none;
          border: none;
          border-radius: 10px;
          color: var(--ep-ink-dim);
          cursor: pointer;
          transition: color 0.2s ease, background 0.2s ease;
        }
        .lg-eye:hover { color: var(--ep-ink); background: var(--ep-border); }

        .lg-row-2 { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 12px; }
        .lg-row-1 { grid-template-columns: minmax(0, 1fr); }

        /* ---------- rule hint ---------- */
        .lg-rules { display: flex; flex-wrap: wrap; gap: 6px 8px; margin-top: 2px; }
        .lg-rule {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          padding: 4px 10px 4px 8px;
          border-radius: 999px;
          font-size: 0.72rem;
          font-weight: 600;
          color: var(--ep-ink-dim);
          border: 1px solid var(--ep-border-strong);
          background: var(--ep-input-bg);
          transition: color 0.25s ease, background 0.25s ease, border-color 0.25s ease;
        }
        .lg-rule-ok {
          color: var(--ep-safe);
          background: var(--ep-safe-soft);
          border-color: color-mix(in srgb, var(--ep-safe) 40%, transparent);
        }

        /* ---------- role selector ---------- */
        .lg-roles-wrap { display: flex; flex-direction: column; gap: 10px; border: none; padding: 0; margin: 0; min-width: 0; }
        .lg-roles { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
        .lg-role {
          position: relative;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 7px;
          padding: 12px 6px;
          border-radius: 16px;
          text-align: center;
          font-size: 0.76rem;
          font-weight: 700;
          line-height: 1.25;
          color: var(--ep-ink-dim);
          cursor: pointer;
          background: linear-gradient(128deg, var(--ep-sheen-a), transparent 45%), var(--ep-input-bg);
          border: 1px solid var(--ep-border-strong);
          box-shadow: inset 0 1.5px 0 var(--ep-rim-mid);
          --ep-lift-y: -2px;
        }
        .lg-role:hover { color: var(--ep-ink); }
        .lg-role-on,
        .lg-role-on:hover {
          color: #fff;
          border-color: transparent;
          background:
            linear-gradient(180deg, rgba(255, 255, 255, 0.3), rgba(255, 255, 255, 0) 55%),
            linear-gradient(135deg, var(--ep-cobalt), var(--ep-indigo));
          box-shadow:
            inset 0 1.5px 0 rgba(255, 255, 255, 0.5),
            0 10px 24px -10px color-mix(in srgb, var(--ep-cobalt) 70%, transparent);
        }
        .lg-role:has(input:focus-visible) { outline: 2px solid var(--ep-cyan); outline-offset: 2px; }
        .lg-sr {
          position: absolute;
          width: 1px;
          height: 1px;
          margin: -1px;
          padding: 0;
          overflow: hidden;
          clip: rect(0 0 0 0);
          white-space: nowrap;
          border: 0;
        }
        .lg-role-desc { margin: 0; font-size: 0.82rem; line-height: 1.5; color: var(--ep-ink-dim); min-height: 3.1em; }
        .lg-admin-note {
          display: flex;
          align-items: flex-start;
          gap: 9px;
          margin: 0;
          padding: 10px 12px;
          border-radius: 12px;
          font-size: 0.78rem;
          line-height: 1.5;
          color: var(--ep-ink-dim);
          background: var(--ep-info-soft);
          border: 1px solid color-mix(in srgb, var(--ep-cobalt) 28%, transparent);
        }
        .lg-admin-note svg { color: var(--ep-cobalt); flex-shrink: 0; margin-top: 2px; }

        /* ---------- banners ---------- */
        .lg-banner {
          display: flex;
          align-items: flex-start;
          gap: 10px;
          margin-bottom: 16px;
          padding: 12px 14px;
          border-radius: 14px;
          font-size: 0.84rem;
          line-height: 1.5;
          border: 1px solid color-mix(in srgb, var(--tone) 40%, transparent);
          background: linear-gradient(180deg, var(--ep-sheen-a), transparent 70%), var(--tone-soft);
          box-shadow: inset 0 1.5px 0 var(--ep-rim-mid);
          animation: lg-pop 0.35s var(--ep-ease) both;
        }
        .lg-banner p { margin: 0; color: var(--ep-ink); }
        .lg-banner svg { color: var(--tone); flex-shrink: 0; margin-top: 2px; }
        .lg-banner-error { --tone: var(--ep-risk); --tone-soft: var(--ep-risk-soft); }
        .lg-banner-success { --tone: var(--ep-safe); --tone-soft: var(--ep-safe-soft); }
        .lg-banner-info { --tone: var(--ep-cobalt); --tone-soft: var(--ep-info-soft); }
        @keyframes lg-pop { from { opacity: 0; transform: translateY(-6px) scale(0.98); } to { opacity: 1; transform: translateY(0) scale(1); } }

        .lg-submit { width: 100%; margin-top: 4px; --ep-lift-y: -3px; }
        .lg-spin { animation: lg-spin 0.8s linear infinite; }
        @keyframes lg-spin { to { transform: rotate(360deg); } }
        .lg-fine { margin: 0; text-align: center; font-size: 0.76rem; line-height: 1.5; color: var(--ep-ink-dim); }
        .lg-switch { margin: 18px 0 0; text-align: center; font-size: 0.84rem; color: var(--ep-ink-dim); }
        .lg-switch .lg-link { font-size: 0.84rem; }

        /* ---------- forgot-password modal ---------- */
        .lg-modal-backdrop {
          position: fixed;
          inset: 0;
          z-index: 100;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 20px;
          background: rgba(2, 6, 14, 0.5);
          backdrop-filter: blur(6px);
          -webkit-backdrop-filter: blur(6px);
          animation: lg-fade 0.25s ease both;
        }
        .ep-theme-light .lg-modal-backdrop { background: rgba(30, 35, 55, 0.28); }
        @keyframes lg-fade { from { opacity: 0; } to { opacity: 1; } }
        .lg-modal {
          width: 100%;
          max-width: 440px;
          max-height: calc(100dvh - 40px);
          overflow-y: auto;
          padding: 28px;
          --ep-spot-r: 340px;
          animation: lg-modal-in 0.35s var(--ep-spring) both;
        }
        @keyframes lg-modal-in { from { opacity: 0; transform: translateY(14px) scale(0.97); } to { opacity: 1; transform: translateY(0) scale(1); } }
        .lg-modal-x { position: absolute; top: 14px; right: 14px; }
        .lg-modal-icon {
          width: 44px;
          height: 44px;
          border-radius: 14px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          margin-bottom: 14px;
          color: var(--ep-cobalt);
          background: linear-gradient(180deg, var(--ep-sheen-a), transparent), var(--ep-surface-strong);
          border: 1px solid var(--ep-border-strong);
          box-shadow: inset 0 1.5px 0 var(--ep-rim-mid);
        }
        .lg-modal h3 { font-family: var(--ep-font-display); font-size: 1.4rem; letter-spacing: -0.03em; font-weight: 600; margin: 0 0 8px; }
        .lg-modal-lead { margin: 0 0 18px; color: var(--ep-ink-dim); font-size: 0.9rem; line-height: 1.6; }
        .lg-steps { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }
        .lg-steps li { display: flex; align-items: flex-start; gap: 12px; font-size: 0.88rem; line-height: 1.5; }
        .lg-steps-after { margin-top: 10px; }
        .lg-step-n {
          width: 24px;
          height: 24px;
          flex-shrink: 0;
          border-radius: 50%;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          font-size: 0.74rem;
          font-weight: 600;
          color: var(--ep-cobalt);
          background: var(--ep-info-soft);
          border: 1px solid color-mix(in srgb, var(--ep-cobalt) 30%, transparent);
        }
        .lg-path {
          margin: 10px 0 0 36px;
          padding: 9px 12px;
          border-radius: 12px;
          font-size: 0.8rem;
          font-weight: 600;
          overflow-wrap: anywhere;
          background: var(--ep-input-bg);
          border: 1px solid var(--ep-border-strong);
          box-shadow: inset 0 1.5px 0 var(--ep-rim-mid);
        }
        .lg-modal-tip { margin: 16px 0 20px; font-size: 0.8rem; line-height: 1.5; color: var(--ep-ink-dim); }
        .lg-modal-done { width: 100%; }

        /* ---------- footer ---------- */
        .lg-back-short { display: none; }
        .lg-footer { position: relative; z-index: 1; padding: 8px 0 28px; text-align: center; }
        .lg-footer p { margin: 0; font-size: 0.8rem; color: var(--ep-ink-dim); overflow-wrap: break-word; }

        /* ---------- reduced motion ---------- */
        @media (prefers-reduced-motion: reduce) {
          .ep-root *, .ep-root *::before, .ep-root *::after {
            animation-duration: 0.01ms !important;
            animation-delay: 0ms !important;
            animation-iteration-count: 1 !important;
            transition-duration: 0.01ms !important;
          }
          .lg-orb { animation: none; }
        }

        /* ===================== RESPONSIVE ===================== */
        @media (min-width: 1440px) {
          .lg-topbar { max-width: 1280px; }
          .lg-grid { max-width: 1080px; }
        }

        /* Tablet and below: single column; form comes before the feature pills */
        @media (max-width: 900px) {
          .lg-grid { grid-template-columns: minmax(0, 1fr); max-width: 560px; gap: 24px; }
          .lg-left { display: contents; }
          .lg-copy { order: 1; }
          .lg-console { order: 2; }
          .lg-features { order: 3; }
          .lg-copy h1 { max-width: 20ch; }
          .lg-feature { max-width: none; }
        }

        @media (max-width: 720px) {
          .lg-orb { animation: none; }
          .ep-glass { backdrop-filter: blur(10px) saturate(140%); -webkit-backdrop-filter: blur(10px) saturate(140%); }
        }

        @media (max-width: 560px) {
          .lg-copy h1 { max-width: none; }
          .lg-console { padding: 20px 18px; }
          .lg-head { margin: 18px 0 14px; }
          .lg-modal { padding: 24px 20px; }
        }

        @media (max-width: 420px) {
          .lg-row-2 { grid-template-columns: minmax(0, 1fr); }
          .lg-top-brand-text, .lg-back-long { display: none; }
          .lg-back-short { display: inline; }
          .ep-btn-ghost { padding: 8px 14px 8px 10px; }
          .lg-role { font-size: 0.72rem; padding: 11px 4px; }
        }

        @media (hover: none) {
          .ep-spot::after { display: none; }
        }
      `}</style>

      <div className="lg-aurora" aria-hidden="true">
        <div className="lg-orb lg-orb-1" />
        <div className="lg-orb lg-orb-2" />
        <div className="lg-orb lg-orb-3" />
        <div className="lg-orb lg-orb-4" />
      </div>

      <div className="lg-shell">
        <header className="lg-top">
          <div className="ep-glass ep-spot lg-topbar" {...spot}>
            <div className="lg-top-left">
              {onBack ? (
                <button type="button" className="ep-btn-ghost ep-lift" style={{ "--ep-lift-y": "-2px" }} onClick={onBack}>
                  <ArrowLeft size={15} />
                  <span>
                    <span className="lg-back-long">Back to home</span>
                    <span className="lg-back-short">Back</span>
                  </span>
                </button>
              ) : null}
            </div>
            <div className="ep-nav-brand lg-top-center" aria-label="EduPredict">
              <Crest className="ep-crest" />
              <span className="lg-top-brand-text">EduPredict</span>
            </div>
            <div className="lg-top-right">
              <button
                type="button"
                className="ep-icon-btn ep-lift"
                style={{ "--ep-lift-y": "-2px" }}
                onClick={safeToggle}
                aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
                title={isDark ? "Switch to light mode" : "Switch to dark mode"}
              >
                {isDark ? <Sun size={16} /> : <Moon size={16} />}
              </button>
            </div>
          </div>
        </header>

        <main className="lg-main">
          <div className="lg-grid">
            <div className="lg-left">
              <div className="lg-copy">
                <h1>Step into your role-scoped academic workspace</h1>
                <p>
                  Sign in to see the students, classes, and risk signals your role is cleared to see, and nothing
                  more. New here? Create an account and an administrator will approve it before your first sign-in.
                </p>
              </div>
              <ul className="lg-features">
                {FEATURES.map((f) => (
                  <li key={f.text} className="ep-glass ep-spot ep-lift lg-feature" {...spot}>
                    <span className="lg-feature-icon">
                      <f.icon size={16} />
                    </span>
                    <span>{f.text}</span>
                  </li>
                ))}
              </ul>
            </div>

            <section className="ep-glass ep-spot lg-console" aria-label="Authentication" {...spot}>
              <div className="lg-seg" role="tablist" aria-label="Sign in or create account" data-mode={mode}>
                <span className="lg-seg-thumb" aria-hidden="true" />
                <button
                  type="button"
                  role="tab"
                  id="lg-tab-login"
                  aria-selected={isLogin}
                  aria-controls="lg-panel"
                  onClick={() => switchMode("login")}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  role="tab"
                  id="lg-tab-register"
                  aria-selected={!isLogin}
                  aria-controls="lg-panel"
                  onClick={() => switchMode("register")}
                >
                  Create Account
                </button>
              </div>

              <div className="lg-head">
                <h2>{isLogin ? "Welcome back" : "Create your account"}</h2>
                <p>
                  {isLogin
                    ? "Sign in with your username or Student ID."
                    : "Choose your role and set up your credentials. An administrator approves each new account."}
                </p>
              </div>

              <div id="lg-panel" role="tabpanel" aria-labelledby={isLogin ? "lg-tab-login" : "lg-tab-register"}>
                {notice && <Banner tone={notice.tone}>{notice.text}</Banner>}

                {isLogin ? (
                  <form key="login" className="lg-form" onSubmit={handleLogin}>
                    <Field
                      id="lg-login-username"
                      label="Username or Student ID"
                      icon={AtSign}
                      type="text"
                      value={login.username}
                      onChange={setLoginField("username")}
                      autoComplete="username"
                      placeholder="e.g. STU1000 or your username"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      required
                    />

                    <PasswordField
                      id="lg-login-password"
                      label="Password"
                      labelExtra={
                        <button
                          type="button"
                          className="lg-link"
                          onClick={() => setForgotOpen(true)}
                          aria-haspopup="dialog"
                        >
                          Forgot password?
                        </button>
                      }
                      value={login.password}
                      onChange={setLoginField("password")}
                      autoComplete="current-password"
                      show={showPw}
                      onToggle={() => setShowPw((v) => !v)}
                      placeholder="Your password"
                    />

                    {show2fa ? (
                      <div className="lg-field lg-field-in">
                        <div className="lg-label-row">
                          <label className="lg-label" htmlFor="lg-login-totp">
                            Authentication code
                          </label>
                          {!twoFaRequired && (
                            <button
                              type="button"
                              className="lg-link"
                              onClick={() => {
                                setShow2fa(false);
                                setLogin((s) => ({ ...s, totp_code: "" }));
                              }}
                            >
                              I don&apos;t have one
                            </button>
                          )}
                        </div>
                        <div className="lg-input-wrap">
                          <KeyRound size={16} className="lg-icon" aria-hidden="true" />
                          <input
                            id="lg-login-totp"
                            ref={totpRef}
                            className="lg-input lg-input-code"
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            maxLength={6}
                            autoComplete="one-time-code"
                            placeholder="000000"
                            value={login.totp_code}
                            onChange={(e) =>
                              setLogin((s) => ({ ...s, totp_code: e.target.value.replace(/\D/g, "").slice(0, 6) }))
                            }
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="lg-label-row">
                        <button type="button" className="lg-link" onClick={() => setShow2fa(true)}>
                          Have a 2FA code?
                        </button>
                      </div>
                    )}

                    <button type="submit" className="ep-btn-cta ep-lift lg-submit" disabled={loading}>
                      {loading ? (
                        <>
                          <Loader2 size={17} className="lg-spin" />
                          <span>Signing in…</span>
                        </>
                      ) : (
                        <>
                          <span>Sign In</span>
                          <ArrowRight size={16} />
                        </>
                      )}
                    </button>
                  </form>
                ) : (
                  <form key="register" className="lg-form" onSubmit={handleRegister}>
                    <fieldset className="lg-roles-wrap">
                      <legend className="lg-label" style={{ padding: 0, marginBottom: 8 }}>
                        I am joining as
                      </legend>
                      <div className="lg-roles">
                        {ROLE_OPTIONS.map((r) => (
                          <label key={r.value} className={`lg-role ep-lift ${reg.role === r.value ? "lg-role-on" : ""}`}>
                            <input
                              className="lg-sr"
                              type="radio"
                              name="lg-role"
                              value={r.value}
                              checked={reg.role === r.value}
                              onChange={() => setReg((s) => ({ ...s, role: r.value }))}
                            />
                            <r.icon size={18} aria-hidden="true" />
                            <span>{r.label}</span>
                          </label>
                        ))}
                      </div>
                      <p className="lg-role-desc" aria-live="polite">
                        {roleInfo.desc}
                      </p>
                      <p className="lg-admin-note">
                        <ShieldCheck size={14} aria-hidden="true" />
                        <span>Admin accounts are provisioned by system governance and can&apos;t be created here.</span>
                      </p>
                    </fieldset>

                    {/* Institution Selector (live search) */}
                    <div className="lg-field">
                      <div className="lg-label-row">
                        <label className="lg-label" htmlFor="lg-reg-inst-search">
                          Institution
                        </label>
                        {reg.institution_id && (
                          <span className="lg-rule lg-rule-ok" style={{ fontSize: 11 }}>
                            Selected: {reg.institution_id}
                          </span>
                        )}
                      </div>
                      <div className="lg-input-wrap">
                        <Search size={16} className="lg-icon" aria-hidden="true" />
                        <input
                          id="lg-reg-inst-search"
                          className="lg-input"
                          type="text"
                          value={instQuery}
                          onChange={(e) => setInstQuery(e.target.value)}
                          placeholder="Search institution by name or ID (e.g. INST-101)..."
                        />
                      </div>
                      <div
                        style={{
                          marginTop: 6,
                          maxHeight: 132,
                          overflowY: "auto",
                          border: "1px solid var(--ep-border, rgba(255,255,255,0.12))",
                          borderRadius: 10,
                          padding: 4,
                          display: "flex",
                          flexDirection: "column",
                          gap: 4,
                        }}
                      >
                        {instLoading ? (
                          <span style={{ fontSize: 12, padding: "6px 8px", opacity: 0.7 }}>
                            Searching institutions...
                          </span>
                        ) : institutions.length === 0 ? (
                          <span style={{ fontSize: 12, padding: "6px 8px", opacity: 0.7 }}>
                            No matching institutions found.
                          </span>
                        ) : (
                          institutions.map((inst) => {
                            const selected = reg.institution_id === inst.institution_id;
                            return (
                              <button
                                key={inst.institution_id}
                                type="button"
                                onClick={() => {
                                  const defaultClass = inst.classes?.[0] || "Grade 9";
                                  setReg((s) => ({
                                    ...s,
                                    institution_id: inst.institution_id,
                                    class_name: inst.classes?.includes(s.class_name) ? s.class_name : defaultClass,
                                  }));
                                }}
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "space-between",
                                  gap: 8,
                                  padding: "6px 10px",
                                  borderRadius: 8,
                                  border: selected ? "1px solid var(--ep-accent, #5eead4)" : "1px solid transparent",
                                  background: selected ? "rgba(94,234,212,0.12)" : "transparent",
                                  color: "inherit",
                                  textAlign: "left",
                                  cursor: "pointer",
                                  fontSize: 12.5,
                                }}
                              >
                                <span style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 500 }}>
                                  <Building2 size={14} aria-hidden="true" />
                                  {inst.name}
                                </span>
                                <span style={{ fontSize: 11, opacity: 0.75, fontFamily: "JetBrains Mono, monospace" }}>
                                  {inst.institution_id} · {inst.type}
                                </span>
                              </button>
                            );
                          })
                        )}
                      </div>
                    </div>

                    {(reg.role === "teacher" || reg.role === "student") && (
                      <div className="lg-field">
                        <div className="lg-label-row">
                          <label className="lg-label" htmlFor="lg-reg-class">
                            Class / Grade
                          </label>
                        </div>
                        <div className="lg-input-wrap">
                          <BookOpen size={16} className="lg-icon" aria-hidden="true" />
                          <select
                            id="lg-reg-class"
                            className="lg-input"
                            value={reg.class_name}
                            onChange={setRegField("class_name")}
                            required
                          >
                            {(
                              institutions.find((i) => i.institution_id === reg.institution_id)?.classes?.length
                                ? institutions.find((i) => i.institution_id === reg.institution_id).classes
                                : ["Grade 8", "Grade 9", "Grade 10"]
                            ).map((cls) => (
                              <option key={cls} value={cls} style={{ color: "#111827" }}>
                                {cls}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    )}

                    <Field
                      id="lg-reg-name"
                      label="Full name"
                      icon={User}
                      type="text"
                      value={reg.full_name}
                      onChange={setRegField("full_name")}
                      autoComplete="name"
                      placeholder="Your full name"
                      required
                    />

                    {reg.role === "student" && (
                      <>
                        <div className="lg-row-2">
                          <Field
                            id="lg-reg-father"
                            label="Father's name"
                            icon={User}
                            type="text"
                            value={reg.father_name}
                            onChange={setRegField("father_name")}
                            placeholder="Father's full name"
                            required
                          />
                          <Field
                            id="lg-reg-phone"
                            label="Phone"
                            icon={Phone}
                            type="tel"
                            value={reg.phone}
                            onChange={setRegField("phone")}
                            placeholder="+92-300-1234567"
                            required
                          />
                        </div>
                        <div className="lg-row-2">
                          <Field
                            id="lg-reg-age"
                            label="Age"
                            icon={Hash}
                            type="number"
                            min="10"
                            max="30"
                            value={reg.age}
                            onChange={setRegField("age")}
                            placeholder="15"
                            required
                          />
                          <div className="lg-field">
                            <div className="lg-label-row">
                              <label className="lg-label" htmlFor="lg-reg-gender">
                                Gender
                              </label>
                            </div>
                            <div className="lg-input-wrap">
                              <Users size={16} className="lg-icon" aria-hidden="true" />
                              <select
                                id="lg-reg-gender"
                                className="lg-input"
                                value={reg.gender}
                                onChange={setRegField("gender")}
                                required
                              >
                                <option value="Male" style={{ color: "#111827" }}>Male</option>
                                <option value="Female" style={{ color: "#111827" }}>Female</option>
                                <option value="Other" style={{ color: "#111827" }}>Other</option>
                              </select>
                            </div>
                          </div>
                        </div>
                      </>
                    )}

                    <Field
                      id="lg-reg-email"
                      label="Email"
                      icon={Mail}
                      type="email"
                      value={reg.email}
                      onChange={setRegField("email")}
                      autoComplete="email"
                      placeholder="you@school.edu"
                      autoCapitalize="none"
                      spellCheck={false}
                      required
                    />

                    <div className={`lg-row-2 ${reg.role === "student" ? "" : "lg-row-1"}`}>
                      <Field
                        id="lg-reg-username"
                        label="Username"
                        icon={AtSign}
                        type="text"
                        value={reg.username}
                        onChange={setRegField("username")}
                        autoComplete="username"
                        placeholder="Choose a username"
                        autoCapitalize="none"
                        autoCorrect="off"
                        spellCheck={false}
                        required
                      />
                      {reg.role === "student" && (
                        <div className="lg-field-in">
                          <Field
                            id="lg-reg-student-id"
                            label="Student ID"
                            icon={Hash}
                            type="text"
                            value={reg.student_id}
                            onChange={setRegField("student_id")}
                            placeholder="STU1000"
                            autoCapitalize="characters"
                            autoCorrect="off"
                            spellCheck={false}
                            required
                          />
                        </div>
                      )}
                    </div>

                    <div className="lg-field">
                      <PasswordField
                        id="lg-reg-password"
                        label="Password"
                        value={reg.password}
                        onChange={setRegField("password")}
                        autoComplete="new-password"
                        show={showPw}
                        onToggle={() => setShowPw((v) => !v)}
                        describedBy="lg-pw-rules"
                        placeholder="Create a password"
                      />
                      <div className="lg-rules" id="lg-pw-rules" aria-live="polite">
                        {rules.map((r) => (
                          <span key={r.label} className={`lg-rule ${r.ok ? "lg-rule-ok" : ""}`}>
                            {r.ok ? <CheckCircle2 size={12} aria-hidden="true" /> : <Circle size={12} aria-hidden="true" />}
                            {r.label}
                          </span>
                        ))}
                      </div>
                    </div>

                    <button type="submit" className="ep-btn-cta ep-lift lg-submit" disabled={loading}>
                      {loading ? (
                        <>
                          <Loader2 size={17} className="lg-spin" />
                          <span>Creating account…</span>
                        </>
                      ) : (
                        <>
                          <span>Create Account</span>
                          <ArrowRight size={16} />
                        </>
                      )}
                    </button>
                    <p className="lg-fine">New accounts are reviewed by an administrator before first sign-in.</p>
                  </form>
                )}

                <p className="lg-switch">
                  {isLogin ? "New to EduPredict? " : "Already have an account? "}
                  <button type="button" className="lg-link" onClick={() => switchMode(isLogin ? "register" : "login")}>
                    {isLogin ? "Create an account" : "Sign in"}
                  </button>
                </p>
              </div>
            </section>
          </div>
        </main>

        <footer className="lg-footer">
          <p>Built by Muhammad Habban Madani · © 2026 EduPredict</p>
        </footer>
      </div>

      {forgotOpen && <ForgotModal onClose={() => setForgotOpen(false)} />}
    </div>
  );
}

export default LoginScreen;
