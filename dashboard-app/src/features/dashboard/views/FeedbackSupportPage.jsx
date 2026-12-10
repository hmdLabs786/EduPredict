import * as React from "react";
import { MessageSquarePlus, Send, Inbox } from "lucide-react";
import { toast } from "sonner";
import { apiPost } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function FeedbackSupportPage({ user }) {
  const storageKey = `edupredict_tickets_${user?.username || "anon"}`;
  const [category, setCategory] = React.useState("General");
  const [subject, setSubject] = React.useState("");
  const [message, setMessage] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [tickets, setTickets] = React.useState(() => {
    try {
      return JSON.parse(localStorage.getItem(storageKey) || "[]");
    } catch {
      return [];
    }
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!subject.trim() || !message.trim()) return;
    setSubmitting(true);
    try {
      await apiPost("/feedback", {
        category,
        subject: subject.trim(),
        message: message.trim(),
      });
      const next = [
        {
          id: Date.now(),
          category,
          subject: subject.trim(),
          message: message.trim(),
          status: "Open",
          createdAt: new Date().toLocaleString(),
        },
        ...tickets,
      ];
      setTickets(next);
      localStorage.setItem(storageKey, JSON.stringify(next));
      setSubject("");
      setMessage("");
      toast.success("Feedback submitted.");
    } catch (err) {
      toast.error(err.message || "Could not submit feedback.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Support</p>
        <h1 className="text-2xl font-semibold tracking-tight">Feedback &amp; support</h1>
        <p className="text-sm text-muted-foreground">
          Submit a bug report, feature request, or data question and track your submitted requests.
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <MessageSquarePlus className="h-4 w-4 text-primary" />
              <CardTitle className="text-base">Submit Feedback or Support Request</CardTitle>
            </div>
            <CardDescription>Sent directly to the platform administration queue.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="fb-category">Category</Label>
                <select
                  id="fb-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                >
                  <option value="General">General</option>
                  <option value="Bug Report">Bug Report</option>
                  <option value="Data & Predictions">Data &amp; Predictions</option>
                  <option value="Account & Access">Account &amp; Access</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="fb-subject">Subject</Label>
                <Input
                  id="fb-subject"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Brief summary of your request"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="fb-message">Message</Label>
                <textarea
                  id="fb-message"
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Describe what happened or what you need..."
                  required
                  className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                />
              </div>
              <Button type="submit" disabled={submitting} className="gap-1.5">
                <Send className="h-4 w-4" />
                {submitting ? "Submitting..." : "Submit request"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Inbox className="h-4 w-4 text-primary" />
              <CardTitle className="text-base">My Submitted Requests</CardTitle>
            </div>
            <CardDescription>Requests you have submitted from this workspace.</CardDescription>
          </CardHeader>
          <CardContent>
            {tickets.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No requests submitted yet.
              </p>
            ) : (
              <div className="space-y-3">
                {tickets.map((t) => (
                  <div key={t.id} className="rounded-lg border border-border/70 p-3 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium">{t.subject}</span>
                      <Badge variant={t.status === "Resolved" ? "default" : "outline"}>
                        {t.status}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {t.category} · {t.createdAt}
                    </p>
                    <p className="mt-2 text-xs text-foreground/90">{t.message}</p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
