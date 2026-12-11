import * as React from "react";
import { Bell, Check, CheckCheck } from "lucide-react";
import { toast } from "sonner";
import { apiGet, apiPatch } from "@/lib/api";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState, LoadingBlock } from "@/components/states";

export function NotificationsCenter({ onUnreadChange }) {
  const [items, setItems] = React.useState([]);
  const [unreadCount, setUnreadCount] = React.useState(0);
  const [loading, setLoading] = React.useState(true);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiGet("/notifications");
      setItems(res.notifications || []);
      const count = res.unread_count || 0;
      setUnreadCount(count);
      if (onUnreadChange) onUnreadChange(count);
    } catch (err) {
      toast.error(err.message || "Failed to load notifications");
    } finally {
      setLoading(false);
    }
  }, [onUnreadChange]);

  React.useEffect(() => {
    load();
  }, [load]);

  const markRead = async (id) => {
    try {
      await apiPatch(`/notifications/${id}/read`);
      setItems((prev) => prev.map((n) => (n._id === id ? { ...n, is_read: true } : n)));
      const next = Math.max(0, unreadCount - 1);
      setUnreadCount(next);
      if (onUnreadChange) onUnreadChange(next);
    } catch (err) {
      toast.error(err.message || "Failed to mark notification as read");
    }
  };

  const markAllRead = async () => {
    try {
      await apiPatch("/notifications/read-all");
      setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
      setUnreadCount(0);
      if (onUnreadChange) onUnreadChange(0);
      toast.success("All notifications marked as read");
    } catch (err) {
      toast.error(err.message || "Failed to mark all as read");
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        description="Activity alerts for registrations, approvals, roster updates, and academic events."
        actions={
          unreadCount > 0 ? (
            <Button variant="outline" onClick={markAllRead}>
              <CheckCheck className="mr-1.5 h-4 w-4" />
              Mark All Read ({unreadCount})
            </Button>
          ) : null
        }
      />

      <Card className="ep-glass">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Bell className="h-4 w-4" />
            Notification Feed
          </CardTitle>
          <CardDescription>
            {unreadCount > 0 ? `${unreadCount} unread notification(s)` : "You are all caught up."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <LoadingBlock label="Loading notifications..." />
          ) : items.length === 0 ? (
            <EmptyState
              title="No notifications yet"
              description="Updates about your classes, approvals, and account will appear here."
            />
          ) : (
            <div className="space-y-3">
              {items.map((n) => (
                <div
                  key={n._id}
                  className={`flex flex-col gap-2 rounded-xl border p-4 transition sm:flex-row sm:items-center sm:justify-between ${
                    n.is_read ? "opacity-75" : "border-primary/40 bg-primary/5"
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold">{n.title}</span>
                      <Badge variant="outline" className="text-[10px] uppercase">
                        {n.category || "general"}
                      </Badge>
                      {!n.is_read && <Badge>Unread</Badge>}
                    </div>
                    <p className="text-sm text-muted-foreground">{n.message}</p>
                    <p className="font-mono text-[11px] text-muted-foreground">
                      {n.created_at ? new Date(n.created_at).toLocaleString() : ""}
                    </p>
                  </div>
                  {!n.is_read && (
                    <Button size="sm" variant="outline" onClick={() => markRead(n._id)}>
                      <Check className="mr-1 h-3.5 w-3.5" />
                      Mark as Read
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
