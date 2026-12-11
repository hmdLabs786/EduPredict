import * as React from "react";
import { AppShell, ROLE_NAV } from "@/components/app-shell";
import { SettingsDialog } from "@/components/settings-dialog";
import { LiveAlertBanner, useLiveAlerts } from "@/components/live-alert";
import { Toaster } from "@/components/ui/sonner";
import { apiGet } from "@/lib/api";
import { InstitutionSelector } from "@/features/dashboard/InstitutionSelector";
import { AdminGovernance, AdminOverview, AdminRegister } from "@/features/dashboard/views/AdminView";
import { AdminAnalysts, AdminTeachers } from "@/features/dashboard/views/InstitutionsView";
import { NotificationsCenter } from "@/features/dashboard/views/NotificationsView";
import { WhatsAppMessages } from "@/features/dashboard/views/MessagesView";
import { TeacherPredictors, TeacherRoster } from "@/features/dashboard/views/TeacherView";
import { SettingsPage } from "@/features/dashboard/views/SettingsPage";
import { FeedbackSupportPage } from "@/features/dashboard/views/FeedbackSupportPage";
import { StudentGoals, StudentOverview, StudentPredictors } from "@/features/dashboard/views/StudentView";
import { AnalystCohorts, AnalystModel, AnalystOverview } from "@/features/dashboard/views/AnalystView";
import { AdminFeedbackQueue, AnalyticsTrend } from "@/features/dashboard/views/EngagementView";
import { ErrorScreen } from "@/features/errors/ErrorScreen";

/**
 * Authenticated workspace. Section is plain state (not a router) because
 * the app has no URL structure for deep links, and keeping it local
 * means switching roles can never leave a stale section mounted.
 */
export function DashboardApp({ user, onLogout }) {
  const nav = ROLE_NAV[user.role] || [];
  const [section, setSection] = React.useState(nav[0]?.id || "overview");
  const [settingsOpen, setSettingsOpen] = React.useState(false);
  const [dismissedAlert, setDismissedAlert] = React.useState(null);
  const [unreadCount, setUnreadCount] = React.useState(0);
  const [selectedInstitution, setSelectedInstitution] = React.useState(null);

  const liveAlert = useLiveAlerts(["admin", "teacher", "analyst"].includes(user.role));

  React.useEffect(() => {
    let active = true;
    const fetchUnread = () => {
      apiGet("/notifications")
        .then((res) => {
          if (active) setUnreadCount(res.unread_count || 0);
        })
        .catch(() => {});
    };
    fetchUnread();
    const timer = window.setInterval(fetchUnread, 30000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [user.username]);

  React.useEffect(() => {
    const openSettings = () => setSection("settings");
    const onOpenFeedback = () => setSection("support");
    window.addEventListener("ep:open-settings", openSettings);
    window.addEventListener("ep:open-feedback", onOpenFeedback);
    return () => {
      window.removeEventListener("ep:open-settings", openSettings);
      window.removeEventListener("ep:open-feedback", onOpenFeedback);
    };
  }, []);

  React.useEffect(() => {
    setSection(ROLE_NAV[user.role]?.[0]?.id || "overview");
    if (user.role !== "admin") setSelectedInstitution(null);
  }, [user.role]);

  if (user.role === "admin" && !selectedInstitution) {
    return (
      <>
        <InstitutionSelector
          user={user}
          onSelect={(inst) => {
            setSelectedInstitution(inst);
            setSection("overview");
          }}
          onLogout={onLogout}
        />
        <Toaster />
      </>
    );
  }

  const showAlert = liveAlert && liveAlert !== dismissedAlert;
  const institutionId = user.role === "admin" ? selectedInstitution?.institution_id : null;

  return (
    <>
      <AppShell
        user={user}
        section={section}
        onSectionChange={setSection}
        onLogout={onLogout}
        onOpenSettings={() => setSection("settings")}
        unreadCount={unreadCount}
        selectedInstitution={selectedInstitution}
        onSwitchInstitution={() => setSelectedInstitution(null)}
        alertSlot={
          showAlert ? (
            <LiveAlertBanner alert={liveAlert} onDismiss={() => setDismissedAlert(liveAlert)} />
          ) : null
        }
      >
        <div key={`${section}-${institutionId || "all"}`} className="animate-rise">
          <SectionView
            role={user.role}
            section={section}
            user={user}
            onNavigate={setSection}
            onUnreadChange={setUnreadCount}
            institutionId={institutionId}
          />
        </div>
      </AppShell>

      <SettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} />
      <Toaster />
    </>
  );
}

function SectionView({ role, section, user, onNavigate, onUnreadChange, institutionId }) {
  if (section === "settings") return <SettingsPage user={user} />;
  if (section === "support" && role !== "admin") return <FeedbackSupportPage user={user} />;
  if (section === "notifications") return <NotificationsCenter onUnreadChange={onUnreadChange} />;
  if (section === "messages") return <WhatsAppMessages user={user} institutionId={institutionId} />;

  if (role === "admin") {
    if (section === "students") return <AdminRegister institutionId={institutionId} />;
    if (section === "teachers") return <AdminTeachers institutionId={institutionId} />;
    if (section === "analysts") return <AdminAnalysts institutionId={institutionId} />;
    if (section === "feedback") return <AdminFeedbackQueue />;
    if (section === "trend") return <AnalyticsTrend institutionId={institutionId} />;
    if (section === "governance") return <AdminGovernance />;
    return <AdminOverview onNavigate={onNavigate} institutionId={institutionId} />;
  }
  if (role === "teacher") {
    if (section === "predictors") return <TeacherPredictors />;
    return <TeacherRoster />;
  }
  if (role === "student") {
    if (section === "predictors") return <StudentPredictors />;
    if (section === "goal") return <StudentGoals user={user} />;
    return <StudentOverview user={user} />;
  }
  if (role === "analyst") {
    if (section === "model") return <AnalystModel />;
    if (section === "cohorts") return <AnalystCohorts />;
    if (section === "trend") return <AnalyticsTrend />;
    return <AnalystOverview onNavigate={onNavigate} />;
  }
  return <ErrorScreen code={403} detail={`Unrecognized role: "${role}"`} onHome={() => window.location.reload()} />;
}
