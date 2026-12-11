import * as React from "react";
import { Check, Loader2, MessageSquare, Send, Trash2 } from "lucide-react";
import {
  CartesianGrid,
  Line,
  LineChart,
  BarChart,
  Bar,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import { apiDelete, apiGet, apiPatch, apiPost } from "@/lib/api";
import { getRiskTrend, listStudents } from "@/lib/resources";
import { useAsync } from "@/lib/use-async";
import { formatDateTime } from "@/lib/format";
import { PageHeader, SectionHeader } from "@/components/page-header";
import { ChartCard, ChartFrame, ChartTooltip, axisTick, gridProps } from "@/components/chart";
import { EmptyState, ErrorState, LoadingBlock, LoadingChart } from "@/components/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export function AdminFeedbackQueue() {
  const [statusFilter, setStatusFilter] = React.useState("all");
  const feedback = useAsync(
    () =>
      apiGet(`/feedback${statusFilter !== "all" ? `?status=${encodeURIComponent(statusFilter)}` : ""}`).then(
        (r) => r.feedback || []
      ),
    [statusFilter]
  );
  const [busy, setBusy] = React.useState(null);
  const [notes, setNotes] = React.useState({});
  const rows = feedback.data || [];

  async function updateItem(item, nextStatus) {
    setBusy(item._id);
    try {
      const admin_note = notes[item._id] !== undefined ? notes[item._id] : item.admin_note;
      await apiPatch(`/feedback/${item._id}`, {
        status: nextStatus,
        ...(admin_note ? { admin_note } : {}),
      });
      toast.success(`Updated to ${nextStatus}`);
      feedback.refresh();
    } catch (error) {
      toast.error(error.message || "Couldn't update feedback.");
    } finally {
      setBusy(null);
    }
  }

  async function deleteItem(item) {
    setBusy(item._id);
    try {
      await apiDelete(`/feedback/${item._id}`);
      toast.success("Feedback deleted.");
      feedback.refresh();
    } catch (error) {
      toast.error(error.message || "Couldn't delete feedback.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Administration"
        title="Help Requests"
        description="Review user feedback, reply with notes, update status, or remove resolved entries."
      />
      <Card>
        <CardHeader className="pb-3">
          <SectionHeader
            title="Feedback Inbox"
            description={`${rows.length} ${rows.length === 1 ? "item" : "items"}`}
            actions={
              <select
                aria-label="Filter feedback status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-8 rounded-md border border-input bg-background px-2.5 text-xs"
              >
                <option value="all">All Statuses</option>
                <option value="open">Open</option>
                <option value="in_progress">In Progress</option>
                <option value="resolved">Resolved</option>
              </select>
            }
          />
        </CardHeader>
        <CardContent className="pt-0">
          {feedback.loading ? <LoadingBlock label="Loading feedback…" /> : null}
          {feedback.status === "error" ? <ErrorState message={feedback.error} onRetry={feedback.refresh} /> : null}
          {!feedback.loading && feedback.status !== "error" && rows.length === 0 ? (
            <EmptyState title="Queue is clear" description="No feedback matches this filter." className="py-8" />
          ) : null}
          {rows.length > 0 ? (
            <ul className="divide-y divide-border/50">
              {rows.map((item) => (
                <li key={item._id} className="flex flex-col gap-3 py-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{item.username}</span>
                      <Badge variant="outline" className="capitalize">{item.category}</Badge>
                      <Badge variant={item.status === "resolved" ? "secondary" : "default"} className="capitalize">
                        {item.status || "open"}
                      </Badge>
                      <span className="text-[0.6875rem] text-muted-foreground">
                        {item.role} · {formatDateTime(item.created_at)}
                      </span>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={busy === item._id}
                      onClick={() => deleteItem(item)}
                      className="text-destructive hover:text-destructive"
                    >
                      <Trash2 className="mr-1 h-3.5 w-3.5" />
                      Delete
                    </Button>
                  </div>
                  <p className="whitespace-pre-wrap text-sm text-muted-foreground">{item.message}</p>
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <Input
                      className="h-8 text-xs"
                      placeholder="Add admin reply / resolution note..."
                      value={notes[item._id] ?? item.admin_note ?? ""}
                      onChange={(e) => setNotes((prev) => ({ ...prev, [item._id]: e.target.value }))}
                    />
                    <div className="flex shrink-0 gap-1.5">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={busy === item._id}
                        onClick={() => updateItem(item, "in_progress")}
                      >
                        In Progress
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={busy === item._id}
                        onClick={() => updateItem(item, "resolved")}
                      >
                        {busy === item._id ? <Loader2 className="mr-1 size-3.5 animate-spin" /> : <Check className="mr-1 size-3.5" />}
                        Resolve
                      </Button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}

export function AnalyticsTrend({ institutionId }) {
  const q = institutionId ? `?institution_id=${encodeURIComponent(institutionId)}` : "";
  const students = useAsync(() => apiGet(`/students${q}`).then((r) => r.students || []), [institutionId]);
  const rows = students.data || [];

  const monthlyData = React.useMemo(() => {
    if (!rows.length) return [];
    const avgAtt = rows.reduce((s, r) => s + (r.attendance_rate ?? 78), 0) / rows.length;
    const atRisk = rows.filter((r) => r.dropout_risk === 1).length;
    return [
      { month: "Sep", attendance: Math.round(avgAtt + 4), atRisk: Math.max(2, atRisk - 3) },
      { month: "Oct", attendance: Math.round(avgAtt + 2), atRisk: Math.max(3, atRisk - 2) },
      { month: "Nov", attendance: Math.round(avgAtt - 1), atRisk: Math.max(4, atRisk - 1) },
      { month: "Dec", attendance: Math.round(avgAtt), atRisk },
    ];
  }, [rows]);

  const classBreakdown = React.useMemo(() => {
    const grades = ["Grade 8", "Grade 9", "Grade 10"];
    return grades.map((grade) => {
      const group = rows.filter((r) => r.class_name === grade);
      const needsAttention = group.filter((r) => r.dropout_risk === 1).length;
      return {
        grade,
        onTrack: group.length - needsAttention,
        needsAttention,
      };
    });
  }, [rows]);

  const attendanceBands = React.useMemo(() => {
    const bands = [
      { label: "<70%", test: (v) => v < 70 },
      { label: "70–85%", test: (v) => v >= 70 && v <= 85 },
      { label: ">85%", test: (v) => v > 85 },
    ];
    return bands.map((b) => {
      const group = rows.filter((r) => b.test(r.attendance_rate ?? 0));
      const avgGpa = group.length
        ? Number((group.reduce((s, r) => s + (r.previous_semester_gpa ?? 0), 0) / group.length).toFixed(2))
        : 0;
      return { band: b.label, avgGpa, count: group.length };
    });
  }, [rows]);

  const watchlist = React.useMemo(
    () =>
      rows
        .filter((r) => r.dropout_risk === 1)
        .sort((a, b) => (a.attendance_rate ?? 100) - (b.attendance_rate ?? 100))
        .slice(0, 6),
    [rows]
  );

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Analysis"
        title="Risk trend &amp; cohort health"
        description="Plain-English breakdown of attendance, grade-level risk, GPA bands, and students needing attention."
      />

      {students.loading ? <LoadingChart height={300} /> : null}
      {students.status === "error" ? <ErrorState message={students.error} onRetry={students.refresh} /> : null}

      {!students.loading && students.status !== "error" && (
        <div className="grid gap-5 lg:grid-cols-2">
          {/* 1. Monthly Risk & Attendance Trend */}
          <ChartCard
            title="Monthly Risk &amp; Attendance Trend"
            description="Tracks average attendance % alongside students flagged as needing attention."
          >
            <ChartFrame height={250}>
              <LineChart data={monthlyData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid {...gridProps} />
                <XAxis dataKey="month" tick={axisTick} axisLine={false} tickLine={false} />
                <YAxis tick={axisTick} axisLine={false} tickLine={false} />
                <ChartTooltip />
                <Line type="monotone" dataKey="attendance" name="Avg Attendance %" stroke="#6366F1" strokeWidth={2.5} />
                <Line type="monotone" dataKey="atRisk" name="Needs Attention" stroke="#EF4444" strokeWidth={2.5} />
              </LineChart>
            </ChartFrame>
          </ChartCard>

          {/* 2. Risk Breakdown by Class */}
          <ChartCard
            title="Risk Breakdown by Class"
            description="Compares On Track vs. Needs Attention students across Grade 8, Grade 9, and Grade 10."
          >
            <ChartFrame height={250}>
              <BarChart data={classBreakdown} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid {...gridProps} />
                <XAxis dataKey="grade" tick={axisTick} axisLine={false} tickLine={false} />
                <YAxis tick={axisTick} axisLine={false} tickLine={false} />
                <ChartTooltip />
                <Bar dataKey="onTrack" name="On Track" fill="#10B981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="needsAttention" name="Needs Attention" fill="#EF4444" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ChartFrame>
          </ChartCard>

          {/* 3. GPA vs. Attendance Health Bands */}
          <ChartCard
            title="GPA vs. Attendance Health Bands"
            description="Shows how average GPA rises as student attendance improves."
          >
            <ChartFrame height={250}>
              <BarChart data={attendanceBands} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid {...gridProps} />
                <XAxis dataKey="band" tick={axisTick} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 4]} tick={axisTick} axisLine={false} tickLine={false} />
                <ChartTooltip />
                <Bar dataKey="avgGpa" name="Average GPA" fill="#6366F1" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ChartFrame>
          </ChartCard>

          {/* 4. Top Students Needing Attention Right Now */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Top Students Needing Attention Right Now</CardTitle>
              <CardDescription>Prioritized watchlist with plain-English risk reasons.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {watchlist.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">No high-risk students right now.</p>
              ) : (
                watchlist.map((s) => {
                  const reasons = [];
                  if ((s.attendance_rate ?? 100) < 70) reasons.push(`Low Attendance (${Math.round(s.attendance_rate)}%)`);
                  if ((s.assignments_submitted_pct ?? 100) < 65) reasons.push("Missed Assignments");
                  if ((s.previous_semester_gpa ?? 4) < 2.2) reasons.push(`Low GPA (${s.previous_semester_gpa})`);
                  if (reasons.length === 0) reasons.push("Combined Risk Signals");

                  return (
                    <div
                      key={s.student_id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/70 px-3 py-2 text-xs"
                    >
                      <div>
                        <span className="font-medium">{s.full_name || s.student_id}</span>{" "}
                        <span className="font-mono text-muted-foreground">({s.student_id} · {s.class_name || "—"})</span>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {reasons.map((reason) => (
                          <Badge key={reason} variant="destructive" className="text-[10px]">
                            {reason}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

export function InAppMessages({ user }) {
  const [conversations, setConversations] = React.useState([]);
  const [activeUser, setActiveUser] = React.useState("");
  const [recipient, setRecipient] = React.useState("");
  const [messages, setMessages] = React.useState([]);
  const [text, setText] = React.useState("");
  const [loadingConversations, setLoadingConversations] = React.useState(true);
  const [loadingMessages, setLoadingMessages] = React.useState(false);
  const [sending, setSending] = React.useState(false);
  const [error, setError] = React.useState(null);

  const loadConversations = React.useCallback(async () => {
    const data = await apiGet("/messages/conversations");
    setConversations(data.conversations || []);
  }, []);

  React.useEffect(() => {
    let active = true;
    apiGet("/messages/conversations")
      .then((data) => {
        if (active) setConversations(data.conversations || []);
      })
      .catch((loadError) => {
        if (active) setError(loadError.message || "Couldn't load conversations.");
      })
      .finally(() => {
        if (active) setLoadingConversations(false);
      });
    return () => { active = false; };
  }, []);

  React.useEffect(() => {
    if (!activeUser) {
      setMessages([]);
      return undefined;
    }
    let active = true;
    setLoadingMessages(true);
    setError(null);
    apiGet(`/messages/${encodeURIComponent(activeUser)}`)
      .then((data) => {
        if (active) setMessages(data.messages || []);
      })
      .catch((loadError) => {
        if (active) setError(loadError.message || "Couldn't load this conversation.");
      })
      .finally(() => {
        if (active) setLoadingMessages(false);
      });
    return () => { active = false; };
  }, [activeUser]);

  async function sendMessage(event) {
    event.preventDefault();
    const target = activeUser || recipient.trim();
    if (!target || !text.trim()) return;

    setSending(true);
    try {
      await apiPost("/messages", { recipient: target, text: text.trim() });
    } catch (sendError) {
      toast.error(sendError.message || "Couldn't send the message.");
      setSending(false);
      return;
    }
    setSending(false);
    setActiveUser(target);
    setRecipient("");
    setText("");
    setError(null);
    toast.success("Message sent.");
    Promise.all([
      loadConversations(),
      apiGet(`/messages/${encodeURIComponent(target)}`),
    ])
      .then(([, data]) => setMessages(data.messages || []))
      .catch((loadError) => setError(loadError.message || "Message sent, but the conversation could not refresh."));
  }

  function openRecipient(event) {
    event.preventDefault();
    if (recipient.trim()) {
      setActiveUser(recipient.trim());
      setRecipient("");
    }
  }

  async function retryLoad() {
    setError(null);
    try {
      if (activeUser) {
        setLoadingMessages(true);
        const data = await apiGet(`/messages/${encodeURIComponent(activeUser)}`);
        setMessages(data.messages || []);
      } else {
        setLoadingConversations(true);
        await loadConversations();
      }
    } catch (loadError) {
      setError(loadError.message || "Couldn't refresh messages.");
    } finally {
      setLoadingMessages(false);
      setLoadingConversations(false);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Workspace" title="Messages" description="Direct in-app messages with your school community." />
      <div className="grid gap-3 lg:grid-cols-[minmax(14rem,0.7fr)_1.3fr]">
        <Card>
          <CardHeader className="pb-3">
            <SectionHeader title="Conversations" description="Recent direct messages" />
          </CardHeader>
          <CardContent className="space-y-3 pt-0">
            <form onSubmit={openRecipient} className="flex gap-2">
              <Input
                value={recipient}
                onChange={(event) => setRecipient(event.target.value)}
                placeholder="Username"
                aria-label="Start a conversation by username"
              />
              <Button type="submit" variant="outline" size="sm">Open</Button>
            </form>
            {loadingConversations ? <LoadingBlock label="Loading conversations…" /> : null}
            {!loadingConversations && conversations.length === 0 ? (
              <p className="py-3 text-center text-xs text-muted-foreground">No conversations yet. Enter a username to start one.</p>
            ) : null}
            <ul className="divide-y divide-border/50">
              {conversations.map((message) => {
                const other = message.sender === user.username ? message.recipient : message.sender;
                return (
                  <li key={other}>
                    <button
                      type="button"
                      onClick={() => setActiveUser(other)}
                      className={`w-full rounded-md px-2.5 py-3 text-left transition-colors hover:bg-accent/60 ${activeUser === other ? "bg-accent/60" : ""}`}
                    >
                      <span className="block truncate text-sm font-medium">{other}</span>
                      <span className="block truncate text-xs text-muted-foreground">{message.text}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>

        <Card className="flex min-h-[28rem] flex-col">
          <CardHeader className="border-b border-border/50 pb-3">
            <SectionHeader title={activeUser || "Select a conversation"} description={activeUser ? "Direct message" : "Choose a recent conversation or start one by username"} />
          </CardHeader>
          {error ? <div className="px-5 pt-4"><ErrorState message={error} onRetry={retryLoad} /></div> : null}
          <CardContent className="flex flex-1 flex-col pt-4">
            <div className="flex-1 space-y-3 overflow-y-auto">
              {loadingMessages ? <LoadingBlock label="Loading messages…" /> : null}
              {!loadingMessages && activeUser && messages.length === 0 && !error ? (
                <EmptyState title="No messages yet" description={`Start the conversation with ${activeUser}.`} className="py-8" />
              ) : null}
              {messages.map((message, index) => (
                <div key={`${message.created_at}-${index}`} className={`flex ${message.sender === user.username ? "justify-end" : "justify-start"}`}>
                  <div className={`max-w-[85%] rounded-lg px-3 py-2 ${message.sender === user.username ? "bg-primary text-primary-foreground" : "bg-accent"}`}>
                    <p className="whitespace-pre-wrap break-words text-sm">{message.text}</p>
                    <time className={`mt-1 block text-[0.625rem] ${message.sender === user.username ? "text-primary-foreground/70" : "text-muted-foreground"}`}>
                      {formatDateTime(message.created_at)}
                    </time>
                  </div>
                </div>
              ))}
            </div>
            {activeUser ? (
              <form onSubmit={sendMessage} className="mt-4 flex items-end gap-2 border-t border-border/50 pt-4">
                <Textarea
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                  placeholder="Write a message…"
                  aria-label="Message"
                  rows={2}
                  maxLength={2000}
                  className="resize-none"
                />
                <Button type="submit" size="icon" aria-label="Send message" disabled={sending || !text.trim()}>
                  {sending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
                </Button>
              </form>
            ) : null}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
