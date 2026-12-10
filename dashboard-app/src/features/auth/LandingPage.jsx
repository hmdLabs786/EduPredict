import * as React from "react";
import {
  ArrowRight,
  BarChart3,
  Calculator,
  CheckCircle2,
  Database,
  GraduationCap,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  Users,
  AlertTriangle,
} from "lucide-react";
import { Wordmark } from "@/components/brand";
import { useTheme } from "@/lib/theme";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const ROLE_TABS = [
  {
    id: "admin",
    label: "School Admin",
    icon: ShieldCheck,
    headline: "Full 100-Student Directory, Staff Approvals & Cohort Health",
    summary:
      "Search and filter all 100 students by grade, age, or risk status, upload new CSV rosters, export reports, and approve teacher/analyst accounts.",
    highlights: [
      "Paginated 100-student school directory with instant search & CSV export",
      "Role-approval governance queue & audit trail",
      "Real-time high-risk alerts & support request queue",
    ],
  },
  {
    id: "teacher",
    label: "Class Teacher",
    icon: Users,
    headline: "Track Class Attendance, Run What-If Checks & Message Students",
    summary:
      "Monitor your assigned class roster, test how attendance or assignment improvements change a student's risk score, and send direct notes.",
    highlights: [
      "Class-scoped student roster with attendance & GPA badges",
      "What-If Calculators for Dropout Risk and Next-Term GPA",
      "Direct in-app messaging with students and admins",
    ],
  },
  {
    id: "student",
    label: "Student Portal",
    icon: GraduationCap,
    headline: "See Your Standing, Set Study Goals & Plan College Pathways",
    summary:
      "View your own attendance and GPA standing, track progress badges, and explore subject stream and university recommendations.",
    highlights: [
      "Personal standing dashboard with clear progress indicators",
      "Study goals & achievement badges",
      "Subject Stream Advisor & College Readiness Check",
    ],
  },
  {
    id: "analyst",
    label: "Data Analyst",
    icon: BarChart3,
    headline: "Inspect Model Metrics, Compare Cohorts & Track Risk Trends",
    summary:
      "Compare Grade 8, Grade 9, and Grade 10 cohorts side by side, inspect Random Forest & Regression metrics, and monitor monthly trends.",
    highlights: [
      "Multi-chart Progress & Risk Trends across grades",
      "Model accuracy, precision, recall, and feature importance metrics",
      "Side-by-side cohort comparison & correlation analysis",
    ],
  },
];

export function LandingPage({ onLogin, onSignup }) {
  const { theme, toggleTheme } = useTheme();
  const [attendance, setAttendance] = React.useState(82);
  const [gpa, setGpa] = React.useState(2.8);
  const [activeRole, setActiveRole] = React.useState("admin");

  const riskScore = Math.min(100, Math.max(0, Math.round((100 - attendance) * 0.65 + (4.0 - gpa) * 15)));
  const isAtRisk = attendance < 70 || gpa < 2.2 || riskScore >= 38;
  const selectedRole = ROLE_TABS.find((r) => r.id === activeRole) || ROLE_TABS[0];

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-background text-foreground">
      {/* Subtle Ambient Radial Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 left-1/2 h-[32rem] w-[54rem] -translate-x-1/2 rounded-full opacity-20 blur-[120px]"
        style={{ background: "radial-gradient(circle, #2563EB 0%, #D97706 70%, transparent 100%)" }}
      />

      {/* Glassmorphic Sticky Header */}
      <header className="sticky top-0 z-40 border-b border-border/80 bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Wordmark sub="Academic Intelligence" />
          <nav className="hidden items-center gap-7 text-sm font-medium text-muted-foreground md:flex">
            <a href="#features" className="transition-colors hover:text-foreground">Features</a>
            <a href="#roles" className="transition-colors hover:text-foreground">Roles</a>
            <a href="#live-preview" className="transition-colors hover:text-foreground">Live Preview</a>
          </nav>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              aria-label="Toggle light or dark mode"
              title="Toggle Light / Dark Mode"
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
            <Button variant="ghost" size="sm" onClick={onLogin}>
              Sign In
            </Button>
            <Button size="sm" onClick={onSignup} className="gap-1.5">
              Get Started
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </header>

      {/* Asymmetrical Hero with Floating Mock Dashboard Card */}
      <section className="relative mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-20">
        <div className="grid items-center gap-10 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-6">
            <Badge variant="outline" className="border-amber-600/30 bg-amber-500/10 text-amber-600 dark:text-amber-400">
              100-Student Cohort Ready · Early Warning Platform
            </Badge>
            <h1 className="font-display text-4xl font-bold tracking-tight sm:text-5xl lg:text-[3.35rem] lg:leading-[1.1]">
              Helping Every Student Stay on Track — Before Exam Day
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              EduPredict turns daily attendance, test scores, and assignment habits into clear,
              plain-English alerts so teachers and school leaders can step in weeks before grades slip.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button size="lg" onClick={onLogin} className="gap-2">
                Open Workspace
                <ArrowRight className="h-4 w-4" />
              </Button>
              <Button size="lg" variant="outline" onClick={onSignup}>
                Create Account
              </Button>
            </div>
            <div className="flex flex-wrap items-center gap-5 pt-2 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                Plain-English Risk Alerts
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                4 Role Workspaces
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                Hadoop · Impala · MongoDB
              </span>
            </div>
          </div>

          {/* Floating Multi-Card Live Academic Intelligence Preview */}
          <div id="live-preview" className="lg:col-span-6">
            <Card className="border-border/90 shadow-xl">
              <CardHeader className="border-b border-border/60 pb-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-primary" />
                    <CardTitle className="text-base">Live Academic Intelligence Preview</CardTitle>
                  </div>
                  <Badge
                    variant={isAtRisk ? "destructive" : "outline"}
                    className={!isAtRisk ? "border-emerald-600/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" : ""}
                  >
                    {isAtRisk ? "Needs Attention" : "On Track"}
                  </Badge>
                </div>
                <CardDescription>
                  Adjust Attendance and GPA sliders to see live risk scoring and alert triggers.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-5 pt-5">
                {/* Mini KPI Strip */}
                <div className="grid grid-cols-3 gap-2.5 text-center">
                  <div className="rounded-lg border border-border/70 bg-secondary/40 p-2.5">
                    <div className="text-[11px] text-muted-foreground">Cohort Size</div>
                    <div className="font-mono text-base font-bold">100</div>
                  </div>
                  <div className="rounded-lg border border-border/70 bg-secondary/40 p-2.5">
                    <div className="text-[11px] text-muted-foreground">Risk Index</div>
                    <div className="font-mono text-base font-bold text-primary">{riskScore}/100</div>
                  </div>
                  <div className="rounded-lg border border-border/70 bg-secondary/40 p-2.5">
                    <div className="text-[11px] text-muted-foreground">Standing</div>
                    <div className="text-xs font-semibold pt-1">
                      {isAtRisk ? "High Risk" : "Healthy"}
                    </div>
                  </div>
                </div>

                {/* Sliders */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium">Attendance Rate</span>
                    <span className="font-mono font-semibold text-primary">{attendance}%</span>
                  </div>
                  <input
                    type="range"
                    min={50}
                    max={100}
                    value={attendance}
                    onChange={(e) => setAttendance(Number(e.target.value))}
                    className="w-full accent-blue-600"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium">Previous Semester GPA</span>
                    <span className="font-mono font-semibold text-primary">{gpa.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={1.5}
                    max={4.0}
                    step={0.05}
                    value={gpa}
                    onChange={(e) => setGpa(Number(e.target.value))}
                    className="w-full accent-blue-600"
                  />
                </div>

                {/* Risk Meter Bar */}
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>Risk Meter</span>
                    <span className="font-mono">{riskScore}%</span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-secondary">
                    <div
                      className={`h-full transition-all duration-300 ${isAtRisk ? "bg-red-500" : "bg-emerald-500"}`}
                      style={{ width: `${riskScore}%` }}
                    />
                  </div>
                </div>

                {/* Alert Pill */}
                <div className="flex items-start gap-2.5 rounded-lg border border-border/70 bg-secondary/50 p-3 text-xs">
                  <AlertTriangle className={`mt-0.5 h-4 w-4 shrink-0 ${isAtRisk ? "text-red-500" : "text-emerald-500"}`} />
                  <span className="text-muted-foreground">
                    {isAtRisk
                      ? "Flagged: Schedule a 1-on-1 teacher check-in and review missed assignments."
                      : "On Track: Attendance and GPA are within healthy academic thresholds."}
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Bento Feature Grid */}
      <section id="features" className="border-y border-border/80 bg-card/60 py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mb-10 max-w-2xl space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">Platform Capabilities</p>
            <h2 className="font-display text-2xl font-bold sm:text-3xl">Everything needed to spot risk and act early</h2>
          </div>

          <div className="grid gap-5 md:grid-cols-12">
            <Card className="md:col-span-7 transition-all hover:-translate-y-0.5 hover:shadow-md">
              <CardHeader>
                <Sparkles className="h-5 w-5 text-primary" />
                <CardTitle className="pt-2 text-lg">Dropout Early Warning Engine</CardTitle>
                <CardDescription>
                  Scores every student using attendance, test averages, assignment completion, GPA, and LMS logins —
                  surfacing plain-English reason tags instead of black-box numbers.
                </CardDescription>
              </CardHeader>
            </Card>

            <Card className="md:col-span-5 transition-all hover:-translate-y-0.5 hover:shadow-md">
              <CardHeader>
                <Calculator className="h-5 w-5 text-amber-600" />
                <CardTitle className="pt-2 text-lg">What-If GPA &amp; Pathway Calculators</CardTitle>
                <CardDescription>
                  Test how raising attendance or study hours impacts next-semester GPA, subject stream fit, and college readiness.
                </CardDescription>
              </CardHeader>
            </Card>

            <Card className="md:col-span-5 transition-all hover:-translate-y-0.5 hover:shadow-md">
              <CardHeader>
                <Users className="h-5 w-5 text-emerald-600" />
                <CardTitle className="pt-2 text-lg">Role-Scoped Workspaces</CardTitle>
                <CardDescription>
                  Dedicated views for School Admins, Class Teachers, Students, and Data Analysts with strict access control.
                </CardDescription>
              </CardHeader>
            </Card>

            <Card className="md:col-span-7 transition-all hover:-translate-y-0.5 hover:shadow-md">
              <CardHeader>
                <Database className="h-5 w-5 text-primary" />
                <CardTitle className="pt-2 text-lg">Hadoop HDFS, Apache Impala &amp; MongoDB Pipeline</CardTitle>
                <CardDescription>
                  Built on a unified 100-student cohort stored in MongoDB, ingested into Hadoop HDFS, queried with Apache Impala,
                  and analyzed in RStudio, Google Colab, and Tableau.
                </CardDescription>
              </CardHeader>
            </Card>
          </div>
        </div>
      </section>

      {/* Interactive Role Explorer Tabs */}
      <section id="roles" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="mb-8 max-w-2xl space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">Interactive Role Explorer</p>
          <h2 className="font-display text-2xl font-bold sm:text-3xl">Click a role to preview its workspace</h2>
        </div>

        <div className="flex flex-wrap gap-2 pb-6">
          {ROLE_TABS.map((role) => {
            const Icon = role.icon;
            const active = role.id === activeRole;
            return (
              <Button
                key={role.id}
                variant={active ? "default" : "outline"}
                size="sm"
                onClick={() => setActiveRole(role.id)}
                className="gap-2"
              >
                <Icon className="h-4 w-4" />
                {role.label}
              </Button>
            );
          })}
        </div>

        <Card className="border-border shadow-md">
          <CardHeader>
            <div className="flex items-center gap-2">
              <selectedRole.icon className="h-5 w-5 text-primary" />
              <CardTitle className="text-xl">{selectedRole.headline}</CardTitle>
            </div>
            <CardDescription className="text-sm">{selectedRole.summary}</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="grid gap-3 sm:grid-cols-3">
              {selectedRole.highlights.map((item) => (
                <li key={item} className="flex items-start gap-2 rounded-lg border border-border/70 bg-secondary/40 p-3 text-xs">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </section>

      {/* Footer */}
      <footer className="border-t border-border/80 py-6 text-center text-xs text-muted-foreground">
        Built by Muhammad Habban Madani · © 2026 EduPredict
      </footer>
    </div>
  );
}
