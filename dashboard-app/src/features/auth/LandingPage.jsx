import * as React from "react";
import { ArrowRight, CheckCircle2, ShieldCheck, Users, GraduationCap, BarChart3, Sparkles } from "lucide-react";
import { Wordmark } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

export function LandingPage({ onLogin, onSignup }) {
  const [attendance, setAttendance] = React.useState(82);
  const [gpa, setGpa] = React.useState(2.8);

  const riskScore = Math.round((100 - attendance) * 0.65 + (4.0 - gpa) * 15);
  const isAtRisk = attendance < 70 || gpa < 2.2 || riskScore >= 38;

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Top Navigation */}
      <header className="sticky top-0 z-40 border-b border-border/80 bg-background/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Wordmark sub="Academic Intelligence" />
          <nav className="hidden items-center gap-6 text-sm font-medium text-muted-foreground md:flex">
            <a href="#how-it-works" className="transition-colors hover:text-foreground">How It Works</a>
            <a href="#who-uses-it" className="transition-colors hover:text-foreground">Who Uses It</a>
            <a href="#live-preview" className="transition-colors hover:text-foreground">Live Preview</a>
          </nav>
          <div className="flex items-center gap-2.5">
            <Button variant="ghost" size="sm" onClick={onLogin}>
              Sign In
            </Button>
            <Button size="sm" onClick={onSignup} className="gap-1.5">
              Create Account
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </header>

      {/* Split Editorial Hero */}
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-20">
        <div className="grid items-center gap-10 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <Badge variant="outline" className="border-amber-600/30 bg-amber-500/10 text-amber-700">
              100-Student Cohort Ready · Early Intervention
            </Badge>
            <h1 className="font-display text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl lg:text-[3.25rem] lg:leading-[1.12]">
              Helping Every Student Stay on Track — Before Exam Day
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              EduPredict turns everyday attendance, test scores, and assignment habits into clear,
              early-warning insights so teachers and school leaders can step in weeks before grades slip.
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
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Plain-English Risk Alerts
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                4 Role Workspaces
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                What-If Calculators
              </span>
            </div>
          </div>

          {/* Interactive Live Student Risk Preview Card */}
          <div id="live-preview" className="lg:col-span-5">
            <Card className="border-border shadow-lg">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-primary" />
                    <CardTitle className="text-base">Interactive Risk Preview</CardTitle>
                  </div>
                  <Badge variant={isAtRisk ? "destructive" : "outline"} className={!isAtRisk ? "border-emerald-600/30 bg-emerald-500/10 text-emerald-700" : ""}>
                    {isAtRisk ? "Needs Attention" : "On Track"}
                  </Badge>
                </div>
                <CardDescription>
                  Drag the sliders to see how attendance and GPA affect student standing in real time.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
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

                <div className="rounded-lg border border-border bg-secondary/60 p-3.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Estimated Risk Index</span>
                    <span className="font-mono text-sm font-semibold">{riskScore} / 100</span>
                  </div>
                  <p className="mt-1.5 text-muted-foreground">
                    {isAtRisk
                      ? "Recommended action: Schedule a 1-on-1 check-in and review recent missed assignments."
                      : "Student is maintaining healthy attendance and steady academic progress."}
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="border-y border-border/80 bg-card py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mb-8 max-w-2xl space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">How It Works</p>
            <h2 className="font-display text-2xl font-bold sm:text-3xl">Three simple steps from roster to action</h2>
          </div>
          <div className="grid gap-6 md:grid-cols-3">
            {[
              { step: "01", title: "Upload or Sync Roster", desc: "Import your 100-student school directory CSV or manage records directly in the browser." },
              { step: "02", title: "Spot Early Warning Signs", desc: "Our trained models highlight students with slipping attendance, missed work, or falling GPA." },
              { step: "03", title: "Step In Before Exams", desc: "Teachers, admins, and students use plain-English calculators and notes to get back on track." },
            ].map((item) => (
              <div key={item.step} className="rounded-xl border border-border bg-background p-5 transition-shadow hover:shadow-md">
                <span className="font-mono text-xs font-semibold text-amber-700">{item.step}</span>
                <h3 className="mt-2 text-base font-semibold">{item.title}</h3>
                <p className="mt-1.5 text-sm text-muted-foreground">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Who Uses It */}
      <section id="who-uses-it" className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="mb-8 max-w-2xl space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">Who Uses It</p>
          <h2 className="font-display text-2xl font-bold sm:text-3xl">Built for every person in the school</h2>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: ShieldCheck, title: "School Admin", desc: "Manage the full student directory, approve staff accounts, and review help requests." },
            { icon: Users, title: "Class Teacher", desc: "Track class attendance, run What-If Calculators, and message students directly." },
            { icon: GraduationCap, title: "Student Portal", desc: "Check personal academic standing, set study goals, and explore college pathways." },
            { icon: BarChart3, title: "Data Analyst", desc: "Compare grade-level cohorts, inspect model accuracy, and monitor risk trends." },
          ].map((role) => (
            <Card key={role.title} className="transition-all hover:-translate-y-0.5 hover:shadow-md">
              <CardHeader className="pb-2">
                <role.icon className="h-5 w-5 text-primary" />
                <CardTitle className="pt-2 text-base">{role.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">{role.desc}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border/80 py-6 text-center text-xs text-muted-foreground">
        Built by Muhammad Habban Madani · © 2026 EduPredict
      </footer>
    </div>
  );
}
