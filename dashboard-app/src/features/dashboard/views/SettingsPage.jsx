import * as React from "react";
import { Shield, Bell, UserCheck, KeyRound, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { apiPost } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function SettingsPage({ user }) {
  const [emailAlerts, setEmailAlerts] = React.useState(
    () => localStorage.getItem("edupredict_pref_email_alerts") !== "false"
  );
  const [inAppBanner, setInAppBanner] = React.useState(
    () => localStorage.getItem("edupredict_pref_inapp_banner") !== "false"
  );

  const [currentPassword, setCurrentPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [savingPw, setSavingPw] = React.useState(false);

  const toggleEmailAlerts = () => {
    const next = !emailAlerts;
    setEmailAlerts(next);
    localStorage.setItem("edupredict_pref_email_alerts", String(next));
    toast.success(`Email alerts ${next ? "enabled" : "disabled"}`);
  };

  const toggleInAppBanner = () => {
    const next = !inAppBanner;
    setInAppBanner(next);
    localStorage.setItem("edupredict_pref_inapp_banner", String(next));
    toast.success(`In-app alert banner ${next ? "enabled" : "disabled"}`);
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setSavingPw(true);
    try {
      await apiPost("/auth/change-password", {
        current_password: currentPassword,
        new_password: newPassword,
      });
      toast.success("Password updated successfully.");
      setCurrentPassword("");
      setNewPassword("");
    } catch (err) {
      toast.error(err.message || "Could not update password.");
    } finally {
      setSavingPw(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Account</p>
        <h1 className="text-2xl font-semibold tracking-tight">Settings &amp; security</h1>
        <p className="text-sm text-muted-foreground">
          Manage your profile scope, notification preferences, and account security.
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        {/* 1. Profile & Role Scope */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <UserCheck className="h-4 w-4 text-primary" />
              <CardTitle className="text-base">Profile &amp; Role Scope</CardTitle>
            </div>
            <CardDescription>Your active identity and institutional access scope.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-center justify-between border-b border-border/60 pb-2">
              <span className="text-muted-foreground">Full name</span>
              <span className="font-medium">{user?.full_name || "—"}</span>
            </div>
            <div className="flex items-center justify-between border-b border-border/60 pb-2">
              <span className="text-muted-foreground">Username</span>
              <span className="font-mono">{user?.username || "—"}</span>
            </div>
            <div className="flex items-center justify-between border-b border-border/60 pb-2">
              <span className="text-muted-foreground">Role</span>
              <Badge variant="outline" className="capitalize">{user?.role || "—"}</Badge>
            </div>
            {user?.school && (
              <div className="flex items-center justify-between border-b border-border/60 pb-2">
                <span className="text-muted-foreground">Assigned school</span>
                <span className="font-medium">{user.school}</span>
              </div>
            )}
            {user?.class_name && (
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Assigned class</span>
                <span className="font-medium">{user.class_name}</span>
              </div>
            )}
          </CardContent>
        </Card>

        {/* 2. Notification Preferences */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-primary" />
              <CardTitle className="text-base">Notification Preferences</CardTitle>
            </div>
            <CardDescription>Control how high-risk alerts are surfaced to you.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between rounded-lg border border-border/70 p-3">
              <div>
                <p className="text-sm font-medium">Email alerts</p>
                <p className="text-xs text-muted-foreground">Receive digest emails for high-risk student flags.</p>
              </div>
              <Button variant={emailAlerts ? "default" : "outline"} size="sm" onClick={toggleEmailAlerts}>
                {emailAlerts ? "On" : "Off"}
              </Button>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-border/70 p-3">
              <div>
                <p className="text-sm font-medium">In-app banner</p>
                <p className="text-xs text-muted-foreground">Show live SSE alert banners at the top of the workspace.</p>
              </div>
              <Button variant={inAppBanner ? "default" : "outline"} size="sm" onClick={toggleInAppBanner}>
                {inAppBanner ? "On" : "Off"}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 3. Account Security */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-primary" />
              <CardTitle className="text-base">Account Security</CardTitle>
            </div>
            <Badge variant="outline" className="gap-1">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
              2FA {user?.totp_enabled ? "Enabled" : "Optional"}
            </Badge>
          </div>
          <CardDescription>
            Passwords must be at least 10 characters and include at least one letter and one digit.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleChangePassword} className="grid gap-4 sm:grid-cols-3 sm:items-end">
            <div className="space-y-1.5">
              <Label htmlFor="current-pw">Current password</Label>
              <Input
                id="current-pw"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="new-pw">New password</Label>
              <Input
                id="new-pw"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
            </div>
            <Button type="submit" disabled={savingPw} className="gap-1.5">
              <KeyRound className="h-4 w-4" />
              {savingPw ? "Updating..." : "Update password"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
