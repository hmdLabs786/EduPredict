import * as React from "react";
import {
  ArrowRight,
  Building2,
  GraduationCap,
  LogOut,
  MapPin,
  Moon,
  Pencil,
  Plus,
  Sun,
  Trash2,
  UserCheck,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { apiDelete, apiGet, apiPatch, apiPost } from "@/lib/api";
import { useTheme } from "@/lib/theme";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import "@/styles/workspace-glass.css";
import { SpotlightCard } from "@/components/bits/SpotlightCard";
import { CountUp } from "@/components/bits/CountUp";

const EMPTY_FORM = {
  institution_id: "",
  name: "",
  type: "School",
  city: "",
  address: "",
  contact_email: "",
  classes: "Grade 8, Grade 9, Grade 10",
};

function Crest() {
  return (
    <svg width="32" height="32" viewBox="0 0 30 30" fill="none" aria-hidden="true">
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

export function InstitutionSelector({ user, onSelect, onLogout }) {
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

  React.useEffect(() => {
    const body = document.body;
    body.classList.remove("ep-theme-dark", "ep-theme-light");
    body.classList.add("ep-ws-portal", themeClass);
    return () => {
      body.classList.remove("ep-ws-portal", "ep-theme-dark", "ep-theme-light");
    };
  }, [themeClass]);

  const [institutions, setInstitutions] = React.useState([]);
  const [statsMap, setStatsMap] = React.useState({});
  const [loading, setLoading] = React.useState(true);

  const [addOpen, setAddOpen] = React.useState(false);
  const [editTarget, setEditTarget] = React.useState(null);
  const [deleteTarget, setDeleteTarget] = React.useState(null);
  const [form, setForm] = React.useState(EMPTY_FORM);
  const [saving, setSaving] = React.useState(false);

  const loadAll = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiGet("/institutions");
      const list = res.institutions || [];
      setInstitutions(list);

      const entries = await Promise.all(
        list.map(async (inst) => {
          try {
            const st = await apiGet(`/admin/stats?institution_id=${encodeURIComponent(inst.institution_id)}`);
            return [inst.institution_id, st];
          } catch {
            return [inst.institution_id, null];
          }
        })
      );
      setStatsMap(Object.fromEntries(entries));
    } catch (err) {
      toast.error(err.message || "Failed to load institutions");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openCreate = () => {
    setForm(EMPTY_FORM);
    setAddOpen(true);
  };

  const openEdit = (e, inst) => {
    e.stopPropagation();
    setForm({
      institution_id: inst.institution_id,
      name: inst.name || "",
      type: inst.type || "School",
      city: inst.city || "",
      address: inst.address || "",
      contact_email: inst.contact_email || "",
      classes: (inst.classes || []).join(", "),
    });
    setEditTarget(inst);
  };

  const openDelete = (e, inst) => {
    e.stopPropagation();
    setDeleteTarget(inst);
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const classes = form.classes.split(",").map((c) => c.trim()).filter(Boolean);
      await apiPost("/institutions", {
        institution_id: form.institution_id.trim(),
        name: form.name.trim(),
        type: form.type,
        city: form.city.trim(),
        address: form.address.trim(),
        contact_email: form.contact_email.trim(),
        classes,
      });
      toast.success("Institution created");
      setAddOpen(false);
      loadAll();
    } catch (err) {
      toast.error(err.message || "Could not create institution");
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = async (e) => {
    e.preventDefault();
    if (!editTarget || saving) return;
    setSaving(true);
    try {
      const classes = form.classes.split(",").map((c) => c.trim()).filter(Boolean);
      await apiPatch(`/institutions/${encodeURIComponent(editTarget.institution_id)}`, {
        name: form.name.trim(),
        type: form.type,
        city: form.city.trim(),
        address: form.address.trim(),
        contact_email: form.contact_email.trim(),
        classes,
      });
      toast.success("Institution updated");
      setEditTarget(null);
      loadAll();
    } catch (err) {
      toast.error(err.message || "Could not update institution");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget || saving) return;
    setSaving(true);
    try {
      await apiDelete(`/institutions/${encodeURIComponent(deleteTarget.institution_id)}`);
      toast.success(`Removed ${deleteTarget.name}`);
      setDeleteTarget(null);
      loadAll();
    } catch (err) {
      toast.error(err.message || "Could not remove institution");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={`ep-workspace ${themeClass} min-h-screen flex-col`}>
      <div className="ep-ws-aurora" aria-hidden="true" />

      <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col px-6 py-8">

        <header className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Crest />
            <div>
              <div className="text-base font-semibold tracking-tight">EduPredict</div>
              <div className="text-xs text-muted-foreground">
                Signed in as <span className="font-mono">{user?.username}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              className="ep-ws-iconbtn"
              onClick={toggleTheme}
              aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
            >
              {isDark ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            <Button variant="outline" size="sm" onClick={onLogout}>
              <LogOut className="mr-1.5 h-4 w-4" />
              Sign out
            </Button>
          </div>
        </header>

        <main className="flex flex-1 flex-col items-center justify-center py-12">
          <div className="mb-10 text-center">
            <p className="mb-2 font-mono text-xs uppercase tracking-widest text-muted-foreground">
              System Administration
            </p>
            <h1 className="font-serif text-3xl tracking-tight sm:text-4xl">
              Select an Institution Workspace
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Choose a school or university to enter its scoped dashboard, or manage institutions below.
            </p>
          </div>

          {loading ? (
            <div className="grid w-full max-w-4xl gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className="ep-glass h-56 animate-pulse rounded-2xl border border-border/50" />
              ))}
            </div>
          ) : (
            <div className="grid w-full max-w-5xl gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {institutions.map((inst) => {
                const st = statsMap[inst.institution_id];
                return (
                  <SpotlightCard
                    key={inst.institution_id}
                    theme={resolvedTheme}
                    spotlightColor={isDark ? "#3b82f6" : "#2457d6"}
                    intensity={0.14}
                    borderGlow={0.5}
                    role="button"
                    tabIndex={0}
                    onClick={() => onSelect(inst)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onSelect(inst);
                      }
                    }}
                    className="ep-glass ep-lift group relative flex cursor-pointer flex-col justify-between rounded-2xl border border-border/60 p-6 text-left transition hover:border-primary/60"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/15 text-primary">
                          <Building2 className="h-5 w-5" />
                        </div>
                        <div className="flex items-center gap-1 opacity-80 transition group-hover:opacity-100">
                          <button
                            type="button"
                            onClick={(e) => openEdit(e, inst)}
                            className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                            aria-label={`Edit ${inst.name}`}
                            title="Edit institution"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => openDelete(e, inst)}
                            className="rounded-lg p-1.5 text-muted-foreground hover:bg-destructive/15 hover:text-destructive"
                            aria-label={`Delete ${inst.name}`}
                            title="Delete institution"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="mt-4">
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className="font-mono text-[10px]">
                            {inst.institution_id}
                          </Badge>
                          <Badge variant="secondary" className="text-[10px]">
                            {inst.type}
                          </Badge>
                        </div>
                        <h2 className="mt-2 text-lg font-semibold tracking-tight">{inst.name}</h2>
                        <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                          <MapPin className="h-3 w-3" />
                          {inst.city || "Campus"}
                        </p>
                      </div>
                    </div>

                    <div className="mt-5 border-t border-border/50 pt-4">
                      <div className="grid grid-cols-3 gap-2 text-center">
                        <div>
                          <div className="flex items-center justify-center gap-1 font-mono text-sm font-semibold">
                            <Users className="h-3.5 w-3.5 text-muted-foreground" />
                            <CountUp to={st?.total_students ?? 0} duration={0.8} />
                          </div>
                          <div className="text-[10px] text-muted-foreground">Students</div>
                        </div>
                        <div>
                          <div className="flex items-center justify-center gap-1 font-mono text-sm font-semibold">
                            <GraduationCap className="h-3.5 w-3.5 text-muted-foreground" />
                            <CountUp to={st?.total_teachers ?? 0} duration={0.8} />
                          </div>
                          <div className="text-[10px] text-muted-foreground">Teachers</div>
                        </div>
                        <div>
                          <div className="flex items-center justify-center gap-1 font-mono text-sm font-semibold">
                            <UserCheck className="h-3.5 w-3.5 text-muted-foreground" />
                            <CountUp to={st?.total_analysts ?? 0} duration={0.8} />
                          </div>
                          <div className="text-[10px] text-muted-foreground">Analysts</div>
                        </div>
                      </div>

                      <div className="mt-3 flex items-center justify-end gap-1 text-xs font-medium text-primary opacity-80 transition group-hover:opacity-100">
                        <span>Enter Workspace</span>
                        <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                      </div>
                    </div>
                  </SpotlightCard>
                );
              })}

              <SpotlightCard
                theme={resolvedTheme}
                spotlightColor={isDark ? "#6366f1" : "#4f46e5"}
                intensity={0.14}
                borderGlow={0.5}
                className="ep-glass ep-lift flex min-h-[230px] rounded-2xl border border-dashed border-border/80 transition hover:border-primary/60 hover:bg-primary/5"
              >
                <button
                  type="button"
                  onClick={openCreate}
                  className="flex w-full flex-col items-center justify-center gap-3 p-6 text-center"
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-full border border-border/70 bg-background/40">
                    <Plus className="h-6 w-6 text-primary" />
                  </div>
                  <div>
                    <div className="font-semibold">Add Institution</div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Create a new School, College, or University
                    </p>
                  </div>
                </button>
              </SpotlightCard>
            </div>
          )}
        </main>
      </div>

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Institution</DialogTitle>
            <DialogDescription>Create a new School, College, or University profile.</DialogDescription>
          </DialogHeader>
          <InstitutionFormFields form={form} setForm={setForm} isEdit={false} />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button type="button" onClick={handleCreate} disabled={saving}>
              {saving ? "Saving..." : "Create Institution"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editTarget} onOpenChange={(open) => !open && setEditTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Institution - {editTarget?.institution_id}</DialogTitle>
            <DialogDescription>Update institution profile details and classes.</DialogDescription>
          </DialogHeader>
          <InstitutionFormFields form={form} setForm={setForm} isEdit />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setEditTarget(null)}>
              Cancel
            </Button>
            <Button type="button" onClick={handleEdit} disabled={saving}>
              {saving ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remove Institution?</DialogTitle>
            <DialogDescription>
              Are you sure you want to remove <strong>{deleteTarget?.name}</strong> ({deleteTarget?.institution_id})?
              This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button type="button" variant="destructive" onClick={handleDelete} disabled={saving}>
              {saving ? "Removing..." : "Remove Institution"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function InstitutionFormFields({ form, setForm, isEdit }) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="sel-inst-id">Institution ID</Label>
          <Input
            id="sel-inst-id"
            value={form.institution_id}
            onChange={(e) => setForm((f) => ({ ...f, institution_id: e.target.value }))}
            placeholder="INST-103"
            disabled={isEdit}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="sel-inst-type">Type</Label>
          <select
            id="sel-inst-type"
            className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
            value={form.type}
            onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}
          >
            <option value="School">School</option>
            <option value="College">College</option>
            <option value="University">University</option>
          </select>
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="sel-inst-name">Institution Name</Label>
        <Input
          id="sel-inst-name"
          value={form.name}
          onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
          placeholder="Karachi Model Collegiate"
          required
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="sel-inst-city">City</Label>
          <Input
            id="sel-inst-city"
            value={form.city}
            onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
            placeholder="Karachi"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="sel-inst-email">Contact Email</Label>
          <Input
            id="sel-inst-email"
            type="email"
            value={form.contact_email}
            onChange={(e) => setForm((f) => ({ ...f, contact_email: e.target.value }))}
            placeholder="info@school.edu.pk"
          />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="sel-inst-address">Address</Label>
        <Input
          id="sel-inst-address"
          value={form.address}
          onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
          placeholder="Block 6, PECHS"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="sel-inst-classes">Classes (comma-separated)</Label>
        <Input
          id="sel-inst-classes"
          value={form.classes}
          onChange={(e) => setForm((f) => ({ ...f, classes: e.target.value }))}
          placeholder="Grade 8, Grade 9, Grade 10"
        />
      </div>
    </div>
  );
}
