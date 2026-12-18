import * as React from "react";
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Ban,
  Building2,
  Check,
  Copy,
  Download,
  FileClock,
  GraduationCap,
  ServerCog,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserCog,
  UserMinus,
  Users,
  X,
} from "lucide-react";
import {
  Bar,
  BarChart,
  Cell,
  CartesianGrid,
  Pie,
  PieChart,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import { apiDelete, apiGet, apiPatch } from "@/lib/api";
import {
  decidePendingUser,
  getSystemStats,
  getSummary,
  listAuditLog,
  listPendingUsers,
  listStudents,
} from "@/lib/resources";
import { useAsync } from "@/lib/use-async";
import { useTheme } from "@/lib/theme";
import { formatDateTime, formatNumber } from "@/lib/format";
import { PageHeader, SectionHeader } from "@/components/page-header";
import { StatCard, StatGrid } from "@/components/stat-card";
import { SpotlightCard } from "@/components/bits/SpotlightCard";
import { CountUp } from "@/components/bits/CountUp";
import { RiskBadge } from "@/components/risk-badge";
import { ChartCard, ChartFrame, ChartTooltip, axisTick, gridProps } from "@/components/chart";
import { EmptyState, ErrorState, LoadingBlock, LoadingCards, LoadingChart } from "@/components/states";
import { ExportButton, SearchField } from "@/components/data-tools";
import { CsvUpload } from "@/features/dashboard/CsvUpload";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export function AdminOverview({ onNavigate, institutionId }) {
  const { theme } = useTheme();
  const activeTheme = theme === "dark" ? "dark" : "light";
  const spotColor = activeTheme === "dark" ? "#3b82f6" : "#2457d6";
  const q = institutionId ? `?institution_id=${encodeURIComponent(institutionId)}` : "";
  const summary = useAsync(() => apiGet(`/dashboard/summary${q}`), [institutionId]);
  const students = useAsync(() => apiGet(`/students${q}`).then((r) => r.students || []), [institutionId]);
  const institutions = useAsync(() => apiGet("/institutions").then((r) => r.institutions || []), [institutionId]);
  const teachers = useAsync(() => apiGet(`/admin/teachers${q}`).then((r) => r.teachers || []), [institutionId]);
  const analysts = useAsync(() => apiGet(`/admin/analysts${q}`).then((r) => r.analysts || []), [institutionId]);

  if (summary.status === "error") {
    return (
      <div className="space-y-6">
        <Header />
        <ErrorState message={summary.error} onRetry={summary.refresh} />
      </div>
    );
  }

  if (summary.loading || !summary.data) {
    return (
      <div className="space-y-6">
        <Header />
        <LoadingCards />
        <div className="grid gap-3 lg:grid-cols-[1fr_1.4fr]">
          <LoadingChart />
          <LoadingChart />
        </div>
      </div>
    );
  }

  const s = summary.data;
  const riskShare = s.total_students ? s.high_risk_count / s.total_students : 0;
  const donut = [
    { name: "On track", value: s.safe_count, fill: "var(--chart-2)" },
    { name: "High risk", value: s.high_risk_count, fill: "var(--chart-3)" },
  ];
  const attendanceBuckets = buildAttendanceBuckets(students.data || []);
  const streamForecast = buildStreamDemandForecast(students.data || []);

  return (
    <div className="space-y-6">
      <Header />

      <StatGrid>
        <SpotlightCard
          theme={activeTheme}
          spotlightColor={spotColor}
          intensity={0.14}
          borderGlow={0.5}
          className="rounded-[var(--radius)]"
        >
          <StatCard
            label="Total Institutions"
            value={<CountUp to={(institutions.data || []).length} duration={0.9} />}
            icon={Building2}
            hint="Schools & universities"
          />
        </SpotlightCard>
        <SpotlightCard
          theme={activeTheme}
          spotlightColor={spotColor}
          intensity={0.14}
          borderGlow={0.5}
          className="rounded-[var(--radius)]"
        >
          <StatCard
            label="Total Students"
            value={<CountUp to={s.total_students || 0} duration={0.9} />}
            icon={Users}
            hint={`${formatNumber(s.high_risk_count)} high risk`}
          />
        </SpotlightCard>
        <SpotlightCard
          theme={activeTheme}
          spotlightColor={spotColor}
          intensity={0.14}
          borderGlow={0.5}
          className="rounded-[var(--radius)]"
        >
          <StatCard
            label="Total Teachers"
            value={<CountUp to={(teachers.data || []).length} duration={0.9} />}
            icon={GraduationCap}
            hint="Approved faculty"
          />
        </SpotlightCard>
        <SpotlightCard
          theme={activeTheme}
          spotlightColor={spotColor}
          intensity={0.14}
          borderGlow={0.5}
          className="rounded-[var(--radius)]"
        >
          <StatCard
            label="Total Analysts"
            value={<CountUp to={(analysts.data || []).length} duration={0.9} />}
            icon={UserCheck}
            hint="Institutional analysts"
          />
        </SpotlightCard>
      </StatGrid>

      <div className="grid gap-3 lg:grid-cols-3">
        <ChartCard title="Risk distribution" description="Share of the register flagged high risk">
          {s.total_students > 0 ? (
            <div className="relative">
              <ChartFrame height={228}>
                <PieChart>
                  <Pie
                    data={donut}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={64}
                    outerRadius={92}
                    paddingAngle={2}
                    strokeWidth={0}
                  >
                    {donut.map((entry) => (
                      <Cell key={entry.name} fill={entry.fill} />
                    ))}
                  </Pie>
                  <ChartTooltip formatter={(value) => formatNumber(value)} />
                </PieChart>
              </ChartFrame>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-mono text-[1.5rem] leading-none font-medium tnum">
                  {Math.round(riskShare * 100)}%
                </span>
                <span className="mt-1 text-[0.6875rem] text-muted-foreground">high risk</span>
              </div>
            </div>
          ) : (
            <EmptyState title="No student records yet" description="Upload a roster to see the distribution." />
          )}
          <div className="mt-3 flex items-center justify-center gap-4 text-[0.75rem]">
            {donut.map((entry) => (
              <span key={entry.name} className="flex items-center gap-1.5 text-muted-foreground">
                <span className="size-2 rounded-full" style={{ background: entry.fill }} />
                {entry.name}
                <span className="font-mono tnum text-foreground">{formatNumber(entry.value)}</span>
              </span>
            ))}
          </div>
        </ChartCard>

        <ChartCard title="Attendance distribution" description="Students grouped by attendance band">
          {attendanceBuckets.some((b) => b.count > 0) ? (
            <ChartFrame height={228}>
              <BarChart data={attendanceBuckets} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid {...gridProps} />
                <XAxis dataKey="bucket" tick={axisTick} axisLine={false} tickLine={false} />
                <YAxis tick={axisTick} axisLine={false} tickLine={false} allowDecimals={false} />
                <ChartTooltip formatter={(value) => `${value} students`} />
                <Bar dataKey="count" name="Students" radius={[4, 4, 0, 0]}>
                  {attendanceBuckets.map((bucket, i) => (
                    <Cell key={bucket.bucket} fill={i === 0 ? "var(--chart-3)" : "var(--chart-1)"} />
                  ))}
                </Bar>
              </BarChart>
            </ChartFrame>
          ) : (
            <EmptyState title="Nothing to chart yet" description="Attendance bands appear once students are ingested." />
          )}
        </ChartCard>

        <ChartCard title="Course/Stream Demand Forecast" description="Projected stream demand based on cohort readiness">
          {streamForecast.some((b) => b.projected > 0) ? (
            <ChartFrame height={228}>
              <BarChart data={streamForecast} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid {...gridProps} />
                <XAxis dataKey="stream" tick={axisTick} axisLine={false} tickLine={false} />
                <YAxis tick={axisTick} axisLine={false} tickLine={false} allowDecimals={false} />
                <ChartTooltip formatter={(value) => `${value} students`} />
                <Bar dataKey="projected" name="Projected" fill="var(--chart-2)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ChartFrame>
          ) : (
            <EmptyState title="No forecast data yet" description="Ingest students to generate stream demand." />
          )}
        </ChartCard>
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-3">
            <SectionHeader
              title="Recent students"
              description="Latest rows in the register"
              actions={
                <Button variant="ghost" size="sm" onClick={() => onNavigate?.("students")}>
                  Open register
                  <ArrowUpRight className="size-3.5" />
                </Button>
              }
            />
          </CardHeader>
          <CardContent className="pt-0">
            {students.loading ? (
              <LoadingBlock label="Loading students…" />
            ) : (
              <ul className="divide-y divide-border/50">
                {(students.data || []).slice(0, 6).map((student) => (
                  <li key={student.student_id} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <div className="font-mono text-[0.8125rem]">{student.student_id}</div>
                      <div className="truncate text-[0.6875rem] text-muted-foreground">
                        {student.full_name || "No name on file"}
                      </div>
                    </div>
                    <RiskBadge risk={student.dropout_risk} />
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <SystemHealth compact />
      </div>
    </div>
  );
}

function Header() {
  return (
    <PageHeader
      eyebrow="Administration"
      title="System overview"
      description="Cohort health, risk distribution and platform activity at a glance."
    />
  );
}

export function AdminRegister({ institutionId }) {
  const [search, setSearch] = React.useState("");
  const [sortBy, setSortBy] = React.useState("recent");
  const [classFilter, setClassFilter] = React.useState("all");
  const [ageFilter, setAgeFilter] = React.useState("all");
  const [riskFilter, setRiskFilter] = React.useState("all");
  const [pageSize, setPageSize] = React.useState(15);
  const [page, setPage] = React.useState(1);
  const [selectedStudent, setSelectedStudent] = React.useState(null);
  const [busyAction, setBusyAction] = React.useState(false);

  const q = institutionId ? `?institution_id=${encodeURIComponent(institutionId)}` : "";
  const students = useAsync(() => apiGet(`/students${q}`).then((r) => r.students || []), [institutionId]);
  const institutions = useAsync(() => apiGet("/institutions").then((r) => r.institutions || []), []);
  const instMap = React.useMemo(() => {
    const map = {};
    (institutions.data || []).forEach((i) => {
      map[i.institution_id] = i.name;
    });
    return map;
  }, [institutions.data]);

  const allRows = students.data || [];

  const filteredRows = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    let result = allRows.filter((s) => {
      if (classFilter !== "all" && s.class_name !== classFilter) return false;
      if (ageFilter !== "all" && String(s.age) !== ageFilter) return false;
      if (riskFilter === "high" && s.dropout_risk !== 1) return false;
      if (riskFilter === "low" && s.dropout_risk !== 0) return false;
      if (!q) return true;
      return (
        (s.student_id || "").toLowerCase().includes(q) ||
        (s.full_name || "").toLowerCase().includes(q) ||
        (s.father_name || "").toLowerCase().includes(q) ||
        (s.email || "").toLowerCase().includes(q) ||
        (s.phone || "").toLowerCase().includes(q)
      );
    });

    if (sortBy === "gpa_desc") {
      result = [...result].sort((a, b) => (b.previous_semester_gpa ?? 0) - (a.previous_semester_gpa ?? 0));
    } else if (sortBy === "gpa_asc") {
      result = [...result].sort((a, b) => (a.previous_semester_gpa ?? 0) - (b.previous_semester_gpa ?? 0));
    } else if (sortBy === "att_asc") {
      result = [...result].sort((a, b) => (a.attendance_rate ?? 0) - (b.attendance_rate ?? 0));
    }
    return result;
  }, [allRows, search, sortBy, classFilter, ageFilter, riskFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const visible = filteredRows.slice(startIdx, startIdx + pageSize);

  React.useEffect(() => {
    setPage(1);
  }, [search, sortBy, classFilter, ageFilter, riskFilter, pageSize]);

  const handleRemoveFromClass = async (studentId) => {
    setBusyAction(true);
    try {
      await apiPatch(`/students/${encodeURIComponent(studentId)}/remove-class`, {});
      toast.success(`${studentId} removed from class`);
      setSelectedStudent(null);
      students.refresh();
    } catch (err) {
      toast.error(err.message || "Could not remove student from class");
    } finally {
      setBusyAction(false);
    }
  };

  const handleRemoveFromInstitution = async (studentId) => {
    setBusyAction(true);
    try {
      await apiDelete(`/students/${encodeURIComponent(studentId)}`);
      toast.success(`${studentId} removed from institution`);
      setSelectedStudent(null);
      students.refresh();
    } catch (err) {
      toast.error(err.message || "Could not remove student");
    } finally {
      setBusyAction(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Administration"
        title="All Students"
        description="Search, filter, inspect full academic profiles, or ingest the school directory."
        actions={<ExportButton data={filteredRows} filename="students.csv" />}
      />

      <CsvUpload onUploaded={students.refresh} />

      <Card className="overflow-hidden">
        <CardHeader className="gap-3 pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <SectionHeader title="Directory" description="Click any student row to view full details" />
              {students.data ? (
                <Badge variant="outline" className="font-mono tnum">
                  {formatNumber(filteredRows.length)}
                </Badge>
              ) : null}
            </div>
            <SearchField
              value={search}
              onChange={setSearch}
              placeholder="Search ID, name, father, email, phone…"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
            <select
              aria-label="Sort by"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="h-8 rounded-md border border-input bg-background px-2.5 text-xs"
            >
              <option value="recent">Sort: Recent</option>
              <option value="gpa_desc">Sort: Highest GPA</option>
              <option value="gpa_asc">Sort: Lowest GPA</option>
              <option value="att_asc">Sort: Lowest Attendance</option>
            </select>

            <select
              aria-label="Filter by class"
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="h-8 rounded-md border border-input bg-background px-2.5 text-xs"
            >
              <option value="all">All Classes</option>
              <option value="Grade 8">Grade 8</option>
              <option value="Grade 9">Grade 9</option>
              <option value="Grade 10">Grade 10</option>
            </select>

            <select
              aria-label="Filter by age"
              value={ageFilter}
              onChange={(e) => setAgeFilter(e.target.value)}
              className="h-8 rounded-md border border-input bg-background px-2.5 text-xs"
            >
              <option value="all">All Ages</option>
              <option value="13">Age 13</option>
              <option value="14">Age 14</option>
              <option value="15">Age 15</option>
              <option value="16">Age 16</option>
              <option value="17">Age 17</option>
            </select>

            <select
              aria-label="Filter by risk status"
              value={riskFilter}
              onChange={(e) => setRiskFilter(e.target.value)}
              className="h-8 rounded-md border border-input bg-background px-2.5 text-xs"
            >
              <option value="all">All Statuses</option>
              <option value="high">Needs Attention</option>
              <option value="low">On Track</option>
            </select>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {students.status === "error" ? (
            <div className="p-4">
              <ErrorState message={students.error} onRetry={students.refresh} />
            </div>
          ) : students.loading ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-9 w-full" />
              ))}
            </div>
          ) : filteredRows.length === 0 ? (
            <EmptyState
              title={search ? "No matching students" : "No students registered yet"}
              description={
                search
                  ? `Nothing matched “${search}”. Try a different ID, name, or filter.`
                  : "Upload a CSV or JSON file above to seed the register."
              }
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead>Student ID &amp; Name</TableHead>
                      <TableHead>Father&apos;s Name</TableHead>
                      <TableHead>Email &amp; Phone</TableHead>
                      <TableHead>Class &amp; Age</TableHead>
                      <TableHead>Gender</TableHead>
                      <TableHead>Attendance</TableHead>
                      <TableHead>GPA</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {visible.map((student) => (
                      <TableRow
                        key={student.student_id}
                        className="cursor-pointer hover:bg-muted/40"
                        onClick={() => setSelectedStudent(student)}
                      >
                        <TableCell>
                          <div className="font-medium">{student.full_name || "-"}</div>
                          <div className="font-mono text-xs text-muted-foreground">{student.student_id}</div>
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {student.father_name || "-"}
                        </TableCell>
                        <TableCell>
                          <div className="text-xs">{student.email || "-"}</div>
                          <div className="font-mono text-[11px] text-muted-foreground">{student.phone || "-"}</div>
                        </TableCell>
                        <TableCell>
                          <div className="text-xs font-medium">{student.class_name || student.class_id || "-"}</div>
                          <div className="text-[11px] text-muted-foreground">Age {student.age ?? "-"}</div>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">{student.gender || "-"}</TableCell>
                        <TableCell className="font-mono tnum">
                          {student.attendance_rate != null ? `${formatNumber(student.attendance_rate, 1)}%` : "-"}
                        </TableCell>
                        <TableCell className="font-mono tnum">
                          {student.previous_semester_gpa != null ? formatNumber(student.previous_semester_gpa, 2) : "-"}
                        </TableCell>
                        <TableCell>
                          <Badge variant={student.dropout_risk === 1 ? "destructive" : "outline"}>
                            {student.dropout_risk === 1 ? "Needs Attention" : "On Track"}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 px-5 py-3 text-xs">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <span>
                    Showing {startIdx + 1}–{Math.min(startIdx + pageSize, filteredRows.length)} of{" "}
                    {formatNumber(filteredRows.length)}
                  </span>
                  <select
                    aria-label="Entries per page"
                    value={pageSize}
                    onChange={(e) => setPageSize(Number(e.target.value))}
                    className="h-7 rounded border border-input bg-background px-2 text-xs"
                  >
                    <option value={15}>Show: 15</option>
                    <option value={25}>Show: 25</option>
                    <option value={50}>Show: 50</option>
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    &lt; Previous
                  </Button>
                  <span className="font-mono text-muted-foreground">
                    {safePage} / {totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  >
                    Next &gt;
                  </Button>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Dialog open={!!selectedStudent} onOpenChange={(open) => !open && setSelectedStudent(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{selectedStudent?.full_name || selectedStudent?.student_id}</DialogTitle>
            <DialogDescription className="font-mono">
              {selectedStudent?.student_id} ·{" "}
              {selectedStudent?.dropout_risk === 1 ? "Needs Attention" : "On Track"}
            </DialogDescription>
          </DialogHeader>
          {selectedStudent && (
            <div className="space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-3 rounded-lg border p-3">
                <div>
                  <span className="text-xs text-muted-foreground">Institution</span>
                  <p className="font-medium">
                    {instMap[selectedStudent.institution_id || selectedStudent.school_id]
                      ? `${instMap[selectedStudent.institution_id || selectedStudent.school_id]} (${selectedStudent.institution_id || selectedStudent.school_id})`
                      : selectedStudent.institution_id || selectedStudent.school_id || "-"}
                  </p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground">Class &amp; Teacher</span>
                  <p className="font-medium">
                    {selectedStudent.class_name || selectedStudent.class_id || "Unassigned"}
                    {selectedStudent.teacher ? ` · @${selectedStudent.teacher}` : ""}
                  </p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground">Father&apos;s Name</span>
                  <p className="font-medium">{selectedStudent.father_name || "-"}</p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground">Age / Gender</span>
                  <p className="font-medium">
                    {selectedStudent.age ?? "-"} / {selectedStudent.gender || "-"}
                  </p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground">Email</span>
                  <p className="font-medium">{selectedStudent.email || "-"}</p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground">Phone</span>
                  <p className="font-mono text-xs">{selectedStudent.phone || "-"}</p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground">Attendance Rate</span>
                  <p className="font-mono font-medium">
                    {selectedStudent.attendance_rate != null ? `${formatNumber(selectedStudent.attendance_rate, 1)}%` : "-"}
                  </p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground">Previous GPA</span>
                  <p className="font-mono font-medium">
                    {selectedStudent.previous_semester_gpa != null
                      ? formatNumber(selectedStudent.previous_semester_gpa, 2)
                      : "-"}
                  </p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground">Avg Test Score</span>
                  <p className="font-mono font-medium">
                    {selectedStudent.avg_test_score != null ? formatNumber(selectedStudent.avg_test_score, 1) : "-"}
                  </p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground">Assignments Submitted</span>
                  <p className="font-mono font-medium">
                    {selectedStudent.assignments_submitted_pct != null
                      ? `${formatNumber(selectedStudent.assignments_submitted_pct, 1)}%`
                      : "-"}
                  </p>
                </div>
              </div>
              <DialogFooter className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  disabled={busyAction}
                  onClick={() => handleRemoveFromClass(selectedStudent.student_id)}
                >
                  <UserMinus className="mr-1.5 h-4 w-4" />
                  Remove from Class
                </Button>
                <Button
                  variant="destructive"
                  disabled={busyAction}
                  onClick={() => handleRemoveFromInstitution(selectedStudent.student_id)}
                >
                  <Trash2 className="mr-1.5 h-4 w-4" />
                  Remove from Institution
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function MetricCell({ value, suffix = "", threshold, max = 100 }) {
  if (value == null) return <span className="text-muted-foreground">-</span>;
  const below = value < threshold;
  return (
    <div className="w-24">
      <div className="mb-1 font-mono text-[0.75rem] tnum" style={{ color: below ? "var(--risk)" : undefined }}>
        {formatNumber(value, 1)}
        {suffix}
      </div>
      <Progress
        value={Math.min(100, (value / max) * 100)}
        className="h-1"
        indicatorClassName={below ? "bg-risk" : "bg-safe"}
      />
    </div>
  );
}

export function AdminGovernance() {
  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Administration"
        title="Governance"
        description="Approve pending accounts, review the audit trail and watch platform health."
      />
      <div className="grid gap-3 lg:grid-cols-2">
        <PendingApprovals />
        <AuditLog />
      </div>
      <SystemHealth />
    </div>
  );
}

function PendingApprovals() {
  const pending = useAsync(listPendingUsers);
  const institutions = useAsync(() => apiGet("/institutions").then((r) => r.institutions || []), []);
  const instMap = React.useMemo(() => {
    const map = {};
    (institutions.data || []).forEach((i) => {
      map[i.institution_id] = i.name;
    });
    return map;
  }, [institutions.data]);

  const [busy, setBusy] = React.useState(null);
  const [assignments, setAssignments] = React.useState({});

  function updateAssignment(username, field, value) {
    setAssignments((current) => ({
      ...current,
      [username]: { ...current[username], [field]: value },
    }));
  }

  async function decide(user, approve) {
    const userDefaults = {
      school_id: user.institution_id || user.school_id || "",
      class_id: user.class_name || user.class_id || "",
    };
    const assignment = { ...userDefaults, ...(assignments[user.username] || {}) };
    if (approve && user.role === "teacher" && (!assignment.school_id?.trim() || !assignment.class_id?.trim())) {
      toast.error("Assign the teacher to a school and class before approval.");
      return;
    }
    if (approve && user.role === "analyst" && !assignment.school_id?.trim()) {
      toast.error("Assign the analyst to a school before approval.");
      return;
    }

    const username = user.username;
    setBusy(username);
    try {
      await decidePendingUser(
        username,
        approve,
        user.role === "teacher" || user.role === "analyst" ? assignment : {}
      );
      toast.success(
        user.needs_scope_assignment
          ? `${username} scope assigned`
          : approve ? `${username} approved` : `${username} rejected`
      );
      pending.refresh();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(null);
    }
  }

  const rows = pending.data || [];

  return (
    <Card>
      <CardHeader className="pb-3">
        <SectionHeader
          title="Pending approvals"
          description="Review signups with requested institution & class"
          actions={
            rows.length > 0 ? (
              <Badge variant="warn" className="font-mono tnum">
                {rows.length}
              </Badge>
            ) : null
          }
        />
      </CardHeader>
      <CardContent className="pt-0">
        {pending.loading ? <LoadingBlock label="Loading pending accounts…" /> : null}
        {pending.status === "error" ? <ErrorState message={pending.error} onRetry={pending.refresh} /> : null}
        {!pending.loading && pending.status !== "error" && rows.length === 0 ? (
          <EmptyState
            icon={UserCog}
            title="No accounts waiting"
            description="New signups will appear here for review."
            className="py-8"
          />
        ) : null}
        {rows.length > 0 ? (
          <ul className="divide-y divide-border/50">
            {rows.map((user) => {
              const reqInst = user.institution_id || user.school_id;
              const reqClass = user.class_name || user.class_id;
              const instName = reqInst ? instMap[reqInst] : null;
              return (
                <li key={user.username} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 space-y-0.5">
                    <div className="truncate font-mono text-[0.8125rem]">{user.username}</div>
                    <div className="truncate text-[0.6875rem] capitalize text-muted-foreground">
                      {user.role} · {user.full_name || "No name given"}
                      {user.email ? ` · ${user.email}` : ""}
                    </div>
                    <div className="truncate text-[0.6875rem] text-muted-foreground">
                      {reqInst ? `Institution: ${instName ? `${instName} (${reqInst})` : reqInst}` : "No institution selected"}
                      {reqClass ? ` · Class: ${reqClass}` : ""}
                      {user.student_id ? ` · ID: ${user.student_id}` : ""}
                      {user.needs_scope_assignment ? " · scope required" : ""}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {user.role === "teacher" || user.role === "analyst" ? (
                      <Input
                        className="h-8 w-32 text-xs"
                        aria-label={`School ID for ${user.username}`}
                        placeholder="Institution ID"
                        value={assignments[user.username]?.school_id ?? reqInst ?? ""}
                        onChange={(event) => updateAssignment(user.username, "school_id", event.target.value)}
                      />
                    ) : null}
                    {user.role === "teacher" ? (
                      <Input
                        className="h-8 w-32 text-xs"
                        aria-label={`Class ID for ${user.username}`}
                        placeholder="Class Name"
                        value={assignments[user.username]?.class_id ?? reqClass ?? ""}
                        onChange={(event) => updateAssignment(user.username, "class_id", event.target.value)}
                      />
                    ) : null}
                    <div className="ml-auto flex shrink-0 gap-1.5">
                      <Button
                        variant="outline"
                        size="icon-sm"
                        className="border-safe/40 text-safe hover:bg-safe/10 hover:text-safe"
                        onClick={() => decide(user, true)}
                        disabled={busy === user.username}
                        aria-label={`Approve ${user.username}`}
                      >
                        <Check className="size-3.5" />
                      </Button>
                      {!user.needs_scope_assignment ? (
                        <Button
                          variant="outline"
                          size="icon-sm"
                          className="border-risk/40 text-risk hover:bg-risk/10 hover:text-risk"
                          onClick={() => decide(user, false)}
                          disabled={busy === user.username}
                          aria-label={`Reject ${user.username}`}
                        >
                          <X className="size-3.5" />
                        </Button>
                      ) : null}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : null}
      </CardContent>
    </Card>
  );
}

function formatReadableAction(entry) {
  const actor = `${entry.actor_username || "system"} (${entry.actor_role || "system"})`;
  const target = entry.target ? ` on ${entry.target}` : "";
  const details = entry.details ? ` - ${entry.details}` : "";
  return `${actor} performed ${entry.action}${target}${details}`;
}

function AuditLog() {
  const [page, setPage] = React.useState(1);
  const log = useAsync(() => listAuditLog(page), [page]);
  const rows = log.data?.log || [];
  const pageCount = Math.ceil((log.data?.count || 0) / (log.data?.per_page || 10));

  const handleCopyLogs = async () => {
    if (!rows.length) return;
    const text = rows
      .map((e) => `[${formatDateTime(e.created_at)}] ${formatReadableAction(e)}`)
      .join("\n");
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Audit logs copied to clipboard");
    } catch {
      toast.error("Could not copy logs");
    }
  };

  const handleDownloadStyledPdf = () => {
    if (!rows.length) return;
    const htmlRows = rows
      .map(
        (e) => `
        <tr>
          <td>${formatDateTime(e.created_at)}</td>
          <td><strong>${e.actor_username || "-"}</strong> <span class="role">(${e.actor_role || "-"})</span></td>
          <td><span class="action">${e.action || "-"}</span></td>
          <td>${e.target || "-"}</td>
          <td>${e.details || "-"}</td>
        </tr>`
      )
      .join("");

    const docHtml = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>EduPredict - Audit Log Report</title>
  <style>
    body { font-family: 'Plus Jakarta Sans', system-ui, sans-serif; color: #0f172a; margin: 32px; background: #fff; }
    .header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #0d9488; padding-bottom: 14px; margin-bottom: 20px; }
    .brand { font-size: 22px; font-weight: 700; color: #0f172a; letter-spacing: -0.02em; }
    .brand span { color: #0d9488; }
    .meta { font-size: 12px; color: #475569; text-align: right; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th { text-align: left; padding: 10px 8px; background: #f1f5f9; color: #334155; border-bottom: 1px solid #cbd5e1; font-weight: 600; }
    td { padding: 9px 8px; border-bottom: 1px solid #e2e8f0; vertical-align: top; }
    .role { color: #64748b; font-size: 11px; }
    .action { font-family: 'JetBrains Mono', monospace; background: #ccfbf1; color: #0f766e; padding: 2px 6px; border-radius: 4px; font-size: 11px; }
    .footer { margin-top: 24px; font-size: 11px; color: #64748b; text-align: center; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">Edu<span>Predict</span> · Audit Trail Report</div>
      <div style="font-size:12px;color:#475569;margin-top:4px;">Governance &amp; Platform Activity Log (Page ${page})</div>
    </div>
    <div class="meta">Generated: ${new Date().toLocaleString()}<br/>Entries: ${rows.length}</div>
  </div>
  <table>
    <thead>
      <tr><th>Timestamp</th><th>Actor</th><th>Action</th><th>Target</th><th>Details</th></tr>
    </thead>
    <tbody>${htmlRows}</tbody>
  </table>
  <div class="footer">EduPredict Academic Intelligence · © 2026</div>
</body>
</html>`;

    const win = window.open("", "_blank", "width=960,height=720");
    if (win) {
      win.document.write(docHtml);
      win.document.close();
      win.focus();
      setTimeout(() => win.print(), 250);
    } else {
      const blob = new Blob([docHtml], { type: "text/html;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `edupredict-audit-log-page-${page}.html`;
      a.click();
      URL.revokeObjectURL(url);
    }
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <SectionHeader
          title="Audit log"
          description="Human-readable trail of platform actions"
          actions={
            <div className="flex items-center gap-1.5">
              <Button variant="outline" size="sm" onClick={handleCopyLogs} disabled={!rows.length}>
                <Copy className="mr-1 h-3.5 w-3.5" />
                Copy Logs
              </Button>
              <Button variant="outline" size="sm" onClick={handleDownloadStyledPdf} disabled={!rows.length}>
                <Download className="mr-1 h-3.5 w-3.5" />
                Download Styled PDF
              </Button>
            </div>
          }
        />
      </CardHeader>
      <CardContent className="pt-0">
        {log.loading ? <LoadingBlock label="Loading audit log…" /> : null}
        {log.status === "error" ? <ErrorState message={log.error} onRetry={log.refresh} /> : null}
        {!log.loading && log.status !== "error" && rows.length === 0 ? (
          <EmptyState icon={FileClock} title="No activity recorded yet" className="py-8" />
        ) : null}
        {rows.length > 0 ? (
          <ul className="divide-y divide-border/50">
            {rows.map((entry, i) => (
              <li key={i} className="flex flex-col gap-0.5 py-2.5">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[0.6875rem] text-muted-foreground">
                    {formatDateTime(entry.created_at)}
                  </span>
                  <Badge variant="outline" className="font-mono text-[10px]">
                    {entry.action}
                  </Badge>
                </div>
                <div className="text-[0.75rem] text-foreground">
                  {formatReadableAction(entry)}
                </div>
              </li>
            ))}
          </ul>
        ) : null}
        {log.data?.count > 0 ? (
          <div className="mt-3 flex items-center justify-between border-t border-border/50 pt-3">
            <span className="text-[0.6875rem] text-muted-foreground">
              Page {page} of {pageCount} · {log.data.count} entries
            </span>
            <div className="flex gap-1">
              <Button variant="outline" size="sm" disabled={page <= 1 || log.loading} onClick={() => setPage((value) => value - 1)}>
                Previous
              </Button>
              <Button variant="outline" size="sm" disabled={page >= pageCount || log.loading} onClick={() => setPage((value) => value + 1)}>
                Next
              </Button>
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

export function SystemHealth({ compact = false }) {
  const stats = useAsync(getSystemStats);

  if (stats.status === "error" || (stats.loading && !stats.data)) {
    if (compact) {
      return (
        <Card>
          <CardHeader className="pb-3">
            <SectionHeader title="System health" description="Live API telemetry" actions={<ServerCog className="size-3.5 text-muted-foreground" />} />
          </CardHeader>
          <CardContent className="pt-0">
            {stats.loading ? <LoadingBlock label="Loading telemetry…" /> : <ErrorState message={stats.error} onRetry={stats.refresh} />}
          </CardContent>
        </Card>
      );
    }
    return (
      <Card className="p-4">
        <ErrorState message={stats.error || "Telemetry unavailable."} onRetry={stats.refresh} />
      </Card>
    );
  }

  if (!stats.data) {
    return <LoadingCards />;
  }

  const s = stats.data;
  const uptime =
    s.uptime_seconds > 3600
      ? `${(s.uptime_seconds / 3600).toFixed(1)}h`
      : `${Math.round(s.uptime_seconds / 60)}m`;

  const items = [
    { label: "Uptime", value: uptime, icon: Activity },
    { label: "Requests", value: formatNumber(s.request_count), icon: ArrowUpRight },
    { label: "Avg response", value: `${formatNumber(s.avg_response_ms, 0)}ms`, icon: ServerCog },
    { label: "Errors", value: formatNumber(s.error_count), icon: Ban, tone: s.error_count > 0 ? "risk" : "safe" },
  ];

  const body = (
    <div className="grid grid-cols-2 gap-x-4 gap-y-3">
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <div key={item.label} className="flex items-center gap-2.5">
            <div className="flex size-7 shrink-0 items-center justify-center rounded-md bg-muted">
              <Icon className="size-3.5 text-muted-foreground" />
            </div>
            <div className="min-w-0">
              <div className="text-[0.625rem] tracking-wide text-muted-foreground uppercase">{item.label}</div>
              <div
                className="font-mono text-[0.875rem] tnum"
                style={item.tone === "risk" ? { color: "var(--risk)" } : item.tone === "safe" ? { color: "var(--safe)" } : undefined}
              >
                {item.value}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );

  if (compact) {
    return (
      <Card>
        <CardHeader className="pb-3">
          <SectionHeader
            title="System health"
            description={s.unresolved_alerts != null ? `${s.unresolved_alerts} unresolved alerts · ${s.user_count ?? "-"} accounts` : "Live API telemetry"}
            actions={<ServerCog className="size-3.5 text-muted-foreground" />}
          />
        </CardHeader>
        <CardContent className="pt-0">{body}</CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <SectionHeader title="System health" description="Rolling telemetry since the last restart" />
      </CardHeader>
      <CardContent className="flex flex-col gap-4 pt-0 sm:flex-row sm:items-center sm:justify-between">
        {body}
        <div className="flex gap-2 text-[0.75rem] text-muted-foreground sm:flex-col sm:text-right">
          <span>{formatNumber(s.student_count ?? 0)} students</span>
          <span>{formatNumber(s.user_count ?? 0)} accounts</span>
          <span>{formatNumber(s.unresolved_alerts ?? 0)} open alerts</span>
        </div>
      </CardContent>
    </Card>
  );
}

function buildAttendanceBuckets(students) {
  const buckets = [
    { bucket: "<40%", count: 0, min: -Infinity, max: 40 },
    { bucket: "40–60%", count: 0, min: 40, max: 60 },
    { bucket: "60–80%", count: 0, min: 60, max: 80 },
    { bucket: "80–100%", count: 0, min: 80, max: Infinity },
  ];
  students.forEach((student) => {
    const value = Number(student.attendance_rate);
    if (Number.isNaN(value)) return;
    const bucket = buckets.find((b) => value >= b.min && value < b.max);
    if (bucket) bucket.count += 1;
  });
  return buckets.map(({ bucket, count }) => ({ bucket, count }));
}

function buildStreamDemandForecast(students) {
  const streams = {
    "Comp Sci": 0,
    "Pre-Eng": 0,
    "Pre-Med": 0,
    Commerce: 0,
    Humanities: 0,
  };
  students.forEach((s) => {
    const gpa = Number(s.previous_semester_gpa ?? 2.5);
    const score = Number(s.avg_test_score ?? 70);
    if (gpa >= 3.2 && score >= 75) streams["Comp Sci"] += 1;
    else if (gpa >= 2.8 && score >= 70) streams["Pre-Eng"] += 1;
    else if (gpa >= 2.6 && s.extracurricular === "Yes") streams["Pre-Med"] += 1;
    else if (gpa >= 2.0) streams.Commerce += 1;
    else streams.Humanities += 1;
  });
  return Object.entries(streams).map(([stream, projected]) => ({ stream, projected }));
}

export { Download };
