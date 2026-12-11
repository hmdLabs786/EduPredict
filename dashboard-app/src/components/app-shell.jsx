import React, { useState, useEffect } from "react";
import {
  Bell,
  BookOpen,
  Building2,
  ChevronRight,
  ClipboardList,
  Compass,
  GraduationCap,
  LayoutDashboard,
  LifeBuoy,
  LineChart,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Settings,
  Shield,
  Sparkles,
  Sun,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { useTheme } from "../lib/theme";
import "../styles/workspace-glass.css";

/* ---------------------------- Navigation ---------------------------- */

export const ROLE_LABEL = {
  admin: "School Admin",
  teacher: "Class Teacher",
  student: "Student Portal",
  analyst: "Data Analyst",
};

export const ROLE_NAV = {
  admin: [
    { id: "overview", label: "Home Dashboard", icon: LayoutDashboard, group: "Workspace" },
    { id: "students", label: "All Students", icon: Users, group: "Workspace" },
    { id: "teachers", label: "Teachers", icon: GraduationCap, group: "Workspace" },
    { id: "analysts", label: "Analysts", icon: UserCheck, group: "Workspace" },
    { id: "messages", label: "Messages", icon: MessageSquare, group: "Communication" },
    { id: "notifications", label: "Notifications", icon: Bell, group: "Communication" },
    { id: "governance", label: "User Approvals & Logs", icon: Shield, group: "Governance" },
    { id: "feedback", label: "Help Requests", icon: LifeBuoy, group: "Governance" },
  ],
  teacher: [
    { id: "roster", label: "All Students", icon: ClipboardList, group: "Workspace" },
    { id: "predictors", label: "What-If Calculators", icon: Sparkles, group: "Workspace" },
    { id: "messages", label: "Messages", icon: MessageSquare, group: "Communication" },
    { id: "notifications", label: "Notifications", icon: Bell, group: "Communication" },
  ],
  student: [
    { id: "overview", label: "Home Dashboard", icon: GraduationCap, group: "Workspace" },
    { id: "goal", label: "Goals & Badges", icon: Compass, group: "Workspace" },
    { id: "predictors", label: "What-If Calculators", icon: LineChart, group: "Workspace" },
    { id: "messages", label: "Messages", icon: MessageSquare, group: "Communication" },
    { id: "notifications", label: "Notifications", icon: Bell, group: "Communication" },
  ],
  analyst: [
    { id: "overview", label: "Home Dashboard", icon: LayoutDashboard, group: "Workspace" },
    { id: "model", label: "Model Lab", icon: BookOpen, group: "Workspace" },
    { id: "cohorts", label: "Cohorts", icon: Users, group: "Workspace" },
    { id: "trend", label: "Progress & Risk Trends", icon: LineChart, group: "Workspace" },
    { id: "messages", label: "Messages", icon: MessageSquare, group: "Communication" },
    { id: "notifications", label: "Notifications", icon: Bell, group: "Communication" },
  ],
};

/* ---------------------------- Helpers ---------------------------- */

function itemId(item) {
  return item.id ?? item.key ?? item.path ?? item.to ?? item.label;
}

function groupItems(items) {
  const groups = [];
  items.forEach((item) => {
    const label = item.group || "";
    let g = groups.find((x) => x.label === label);
    if (!g) {
      g = { label, items: [] };
      groups.push(g);
    }
    g.items.push(item);
  });
  return groups;
}

function initialsOf(name) {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!parts.length) return "?";
  const first = parts[0][0] || "";
  const last = parts.length > 1 ? parts[parts.length - 1][0] : "";
  return (first + last).toUpperCase();
}

/* ---------------------------- Crest ---------------------------- */

function Crest({ className }) {
  return (
    <svg
      className={className}
      width="32"
      height="32"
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

/* ---------------------------- Shell ---------------------------- */

export function AppShell({
  user,
  section,
  activeTab,
  page,
  activePage,
  current,
  onSectionChange,
  onSelectTab,
  onNavigate,
  onLogout,
  onOpenSettings,
  alertSlot,
  children,
  sseConnected,
  live = true,
  unreadCount = 0,
  selectedInstitution = null,
  onSwitchInstitution,
}) {
  const [navOpen, setNavOpen] = useState(false);

  /* ---- theme (useTheme), tolerant of the common return shapes ---- */
  const themeCtx = useTheme() || {};
  const rawTheme = themeCtx.resolvedTheme || themeCtx.theme || "dark";
  const prefersDark =
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-color-scheme: dark)").matches;
  const resolvedTheme = rawTheme === "system" ? (prefersDark ? "dark" : "light") : rawTheme;
  const isDark = resolvedTheme === "dark";
  const themeClass = isDark ? "ep-theme-dark" : "ep-theme-light";

  const toggleTheme = () => {
    if (typeof themeCtx.toggleTheme === "function") themeCtx.toggleTheme();
    else if (typeof themeCtx.toggle === "function") themeCtx.toggle();
    else if (typeof themeCtx.setTheme === "function") themeCtx.setTheme(isDark ? "light" : "dark");
  };

  /* Radix portals (selects, menus, dialogs) and toasts mount on <body>: tag it so the glass applies there too. */
  useEffect(() => {
    const body = document.body;
    body.classList.remove("ep-theme-dark", "ep-theme-light");
    body.classList.add("ep-ws-portal", themeClass);
    return () => {
      body.classList.remove("ep-ws-portal", "ep-theme-dark", "ep-theme-light");
    };
  }, [themeClass]);

  /* Escape closes the mobile drawer. */
  useEffect(() => {
    if (!navOpen) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") setNavOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [navOpen]);

  /* ---- user + navigation ---- */
  const role = user?.role;
  const roleLabel = ROLE_LABEL[role] || (role ? String(role) : "Workspace");
  const displayName = user?.full_name || user?.name || user?.username || "Account";
  const subline = user?.email || user?.student_id || user?.username || "";
  const items = ROLE_NAV[role] || [];
  const groups = groupItems(items);
  const activeId = section ?? activeTab ?? activePage ?? page ?? current;
  const navigateFn = onSectionChange ?? onSelectTab ?? onNavigate;
  const isLive = sseConnected ?? live;
  const activeItem = items.find((it) => String(itemId(it)) === String(activeId));
  const activeLabel =
    activeItem?.label ||
    (activeId === "settings" ? "Settings & security" : activeId === "support" ? "Feedback & support" : null);

  const go = (item) => {
    const id = itemId(item);
    if (typeof navigateFn === "function") navigateFn(id, item);
    else if (item.href && typeof window !== "undefined") window.location.hash = item.href;
    setNavOpen(false);
  };

  const openSettings = () => {
    if (typeof onOpenSettings === "function") onOpenSettings();
    else if (typeof navigateFn === "function") navigateFn("settings");
    else if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("ep:open-settings"));
    setNavOpen(false);
  };

  const openFeedback = () => {
    if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("ep:open-feedback"));
    if (typeof navigateFn === "function") navigateFn("support");
    setNavOpen(false);
  };

  return (
    <div className={`ep-workspace ${themeClass}`}>
      <a className="ep-ws-skip" href="#ep-ws-content">
        Skip to content
      </a>
      <div className="ep-ws-aurora" aria-hidden="true" />

      {navOpen && <button type="button" className="ep-ws-scrim lg:hidden" aria-label="Close navigation" onClick={() => setNavOpen(false)} />}

      {/* ---------- floating glass sidebar rail ---------- */}
      <aside className="ep-glass ep-ws-sidebar" data-open={navOpen ? "true" : "false"} aria-label="Workspace navigation">
        <div className="ep-ws-brand">
          <Crest className="ep-ws-crest" />
          <div className="ep-ws-brand-text">
            <span className="ep-ws-brand-name">EduPredict</span>
            <span className="ep-ws-brand-sub">Academic Intelligence</span>
          </div>
        </div>

        <nav className="ep-ws-nav" aria-label="Main">
          {groups.map((g) => (
            <div className="ep-ws-group" key={g.label || "main"}>
              {g.label && <span className="ep-ws-group-label">{g.label}</span>}
              {g.items.map((item) => {
                const id = itemId(item);
                const Icon = item.icon;
                const isActive = String(id) === String(activeId);
                return (
                  <button
                    key={id}
                    type="button"
                    className="ep-ws-item"
                    aria-current={isActive ? "page" : undefined}
                    onClick={() => go(item)}
                  >
                    {Icon ? <Icon size={17} aria-hidden="true" /> : null}
                    <span className="ep-ws-item-label">{item.label}</span>
                    {id === "notifications" && unreadCount > 0 && (
                      <span
                        className="ep-pill ep-pill-info"
                        style={{ marginLeft: "auto", fontSize: 10, padding: "1px 6px" }}
                      >
                        {unreadCount > 99 ? "99+" : unreadCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}

          <div className="ep-ws-group">
            <span className="ep-ws-group-label">Account</span>
            <button
              type="button"
              className="ep-ws-item"
              aria-current={activeId === "settings" ? "page" : undefined}
              onClick={openSettings}
            >
              <Settings size={17} aria-hidden="true" />
              <span className="ep-ws-item-label">Settings &amp; security</span>
            </button>
            {role !== "admin" && (
              <button
                type="button"
                className="ep-ws-item"
                aria-current={activeId === "support" ? "page" : undefined}
                onClick={openFeedback}
              >
                <LifeBuoy size={17} aria-hidden="true" />
                <span className="ep-ws-item-label">Feedback &amp; support</span>
              </button>
            )}
          </div>
        </nav>

        <div className="ep-ws-profile">
          <div className="ep-ws-profile-row">
            <span className="ep-ws-avatar" aria-hidden="true">
              {initialsOf(displayName)}
            </span>
            <div className="ep-ws-profile-meta">
              <span className="ep-ws-profile-name">{displayName}</span>
              {subline && <span className="ep-ws-profile-sub ep-mono">{subline}</span>}
              <span className="ep-pill ep-pill-info" style={{ alignSelf: "flex-start" }}>
                {roleLabel}
              </span>
            </div>
          </div>
          <button type="button" className="ep-ws-signout" onClick={onLogout}>
            <LogOut size={15} aria-hidden="true" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {/* ---------- main column ---------- */}
      <div className="ep-ws-main">
        <header className="ep-glass ep-ws-topbar">
          <button
            type="button"
            className="ep-ws-iconbtn ep-ws-menu-btn lg:hidden"
            onClick={() => setNavOpen((v) => !v)}
            aria-label={navOpen ? "Close navigation" : "Open navigation"}
            aria-expanded={navOpen}
          >
            {navOpen ? <X size={17} /> : <Menu size={17} />}
          </button>

          <nav className="ep-ws-crumbs" aria-label="Breadcrumb">
            <ol>
              <li>
                <span>Workspace</span>
              </li>
              <li>
                <ChevronRight size={13} aria-hidden="true" />
                <span>{roleLabel}</span>
              </li>
              {activeLabel && (
                <li aria-current="page">
                  <ChevronRight size={13} aria-hidden="true" />
                  <span>{activeLabel}</span>
                </li>
              )}
            </ol>
          </nav>

          <div className="ep-ws-top-actions">
            {role === "admin" && selectedInstitution && (
              <div className="flex items-center gap-2">
                <span className="ep-pill ep-pill-info flex items-center gap-1.5">
                  <Building2 size={12} aria-hidden="true" />
                  <span>
                    {selectedInstitution.name} ({selectedInstitution.institution_id})
                  </span>
                </span>
                {typeof onSwitchInstitution === "function" && (
                  <button
                    type="button"
                    onClick={onSwitchInstitution}
                    className="rounded-lg border border-border/70 bg-background/40 px-2.5 py-1 text-xs font-medium hover:bg-muted/60 transition"
                  >
                    Switch Institution
                  </button>
                )}
              </div>
            )}
            <span className="ep-pill ep-pill-info ep-ws-role-pill">{roleLabel}</span>

            <span className="ep-ws-live" data-live={isLive ? "true" : "false"} role="status">
              <span className="ep-ws-live-dot" aria-hidden="true" />
              <span className="ep-ws-live-text">{isLive ? "Live monitoring" : "Monitoring paused"}</span>
            </span>

            <button
              type="button"
              className="ep-ws-iconbtn relative"
              onClick={() => go({ id: "notifications" })}
              aria-label="Notifications"
              title="Notifications"
            >
              <Bell size={16} />
              {unreadCount > 0 && (
                <span
                  className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white"
                >
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </button>

            <button
              type="button"
              className="ep-ws-iconbtn"
              onClick={toggleTheme}
              aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
              title={isDark ? "Switch to light mode" : "Switch to dark mode"}
            >
              {isDark ? <Sun size={16} /> : <Moon size={16} />}
            </button>

            <span className="ep-ws-avatar ep-ws-avatar-sm" title={displayName} aria-label={`Signed in as ${displayName}`}>
              {initialsOf(displayName)}
            </span>
          </div>
        </header>

        <main id="ep-ws-content" className="ep-ws-content" tabIndex={-1}>
          {alertSlot ? <div className="mb-4">{alertSlot}</div> : null}
          {children}
        </main>

        <footer className="ep-ws-footer">
          <p>Built by Muhammad Habban Madani · © 2026 EduPredict</p>
        </footer>
      </div>
    </div>
  );
}

export default AppShell;
