import * as React from "react";
import { Building2, GraduationCap, Plus, Search, Trash2, UserCheck } from "lucide-react";
import { toast } from "sonner";
import { apiDelete, apiGet, apiPost } from "@/lib/api";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState, LoadingBlock } from "@/components/states";

const EMPTY_INST = {
  institution_id: "",
  name: "",
  type: "School",
  city: "",
  address: "",
  contact_email: "",
  classes: "Grade 8, Grade 9, Grade 10",
};

export function AdminInstitutions() {
  const [institutions, setInstitutions] = React.useState([]);
  const [loading, setLoading] = React.useState(true);
  const [search, setSearch] = React.useState("");
  const [addOpen, setAddOpen] = React.useState(false);
  const [form, setForm] = React.useState(EMPTY_INST);
  const [saving, setSaving] = React.useState(false);
  const [selected, setSelected] = React.useState(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const q = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : "";
      const res = await apiGet(`/institutions${q}`);
      setInstitutions(res.institutions || []);
    } catch (err) {
      toast.error(err.message || "Failed to load institutions");
    } finally {
      setLoading(false);
    }
  }, [search]);

  React.useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const classes = form.classes
        .split(",")
        .map((c) => c.trim())
        .filter(Boolean);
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
      setForm(EMPTY_INST);
      setAddOpen(false);
      load();
    } catch (err) {
      toast.error(err.message || "Could not create institution");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (institutionId) => {
    try {
      await apiDelete(`/institutions/${encodeURIComponent(institutionId)}`);
      toast.success(`Removed ${institutionId}`);
      setSelected(null);
      load();
    } catch (err) {
      toast.error(err.message || "Could not remove institution");
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Institutions"
        description="Manage schools, colleges, and universities registered on EduPredict."
        actions={
          <Button onClick={() => setAddOpen(true)}>
            <Plus className="mr-1.5 h-4 w-4" />
            Add Institution
          </Button>
        }
      />

      <Card className="ep-glass">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base">Registered Institutions</CardTitle>
            <CardDescription>Click any institution to inspect details or remove it.</CardDescription>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name or ID..."
              className="pl-9"
            />
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <LoadingBlock label="Loading institutions..." />
          ) : institutions.length === 0 ? (
            <EmptyState title="No institutions found" description="Add your first school or university profile." />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>ID</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>City</TableHead>
                  <TableHead>Classes</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {institutions.map((inst) => (
                  <TableRow
                    key={inst.institution_id}
                    className="cursor-pointer hover:bg-muted/40"
                    onClick={() => setSelected(inst)}
                  >
                    <TableCell className="font-mono text-xs">{inst.institution_id}</TableCell>
                    <TableCell className="font-medium">{inst.name}</TableCell>
                    <TableCell>
                      <Badge variant="outline">{inst.type}</Badge>
                    </TableCell>
                    <TableCell>{inst.city || "—"}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {(inst.classes || []).join(", ") || "—"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Add Institution Modal */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Institution</DialogTitle>
            <DialogDescription>Create a new School, College, or University profile.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="inst-id">Institution ID</Label>
                <Input
                  id="inst-id"
                  value={form.institution_id}
                  onChange={(e) => setForm((f) => ({ ...f, institution_id: e.target.value }))}
                  placeholder="INST-103"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="inst-type">Type</Label>
                <select
                  id="inst-type"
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
              <Label htmlFor="inst-name">Institution Name</Label>
              <Input
                id="inst-name"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="Karachi Model Collegiate"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="inst-city">City</Label>
                <Input
                  id="inst-city"
                  value={form.city}
                  onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
                  placeholder="Karachi"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="inst-email">Contact Email</Label>
                <Input
                  id="inst-email"
                  type="email"
                  value={form.contact_email}
                  onChange={(e) => setForm((f) => ({ ...f, contact_email: e.target.value }))}
                  placeholder="info@school.edu.pk"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="inst-address">Address</Label>
              <Input
                id="inst-address"
                value={form.address}
                onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
                placeholder="Block 6, PECHS"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="inst-classes">Classes (comma-separated)</Label>
              <Input
                id="inst-classes"
                value={form.classes}
                onChange={(e) => setForm((f) => ({ ...f, classes: e.target.value }))}
                placeholder="Grade 8, Grade 9, Grade 10"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Saving..." : "Create Institution"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Institution Detail Modal */}
      <Dialog open={!!selected} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Building2 className="h-5 w-5" />
              {selected?.name}
            </DialogTitle>
            <DialogDescription className="font-mono">{selected?.institution_id}</DialogDescription>
          </DialogHeader>
          {selected && (
            <div className="space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-3 rounded-lg border p-3">
                <div>
                  <span className="text-xs text-muted-foreground">Type</span>
                  <p className="font-medium">{selected.type}</p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground">City</span>
                  <p className="font-medium">{selected.city || "—"}</p>
                </div>
                <div className="col-span-2">
                  <span className="text-xs text-muted-foreground">Address</span>
                  <p className="font-medium">{selected.address || "—"}</p>
                </div>
                <div className="col-span-2">
                  <span className="text-xs text-muted-foreground">Contact Email</span>
                  <p className="font-medium">{selected.contact_email || "—"}</p>
                </div>
                <div className="col-span-2">
                  <span className="text-xs text-muted-foreground">Classes</span>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {(selected.classes || []).map((c) => (
                      <Badge key={c} variant="secondary">
                        {c}
                      </Badge>
                    ))}
                  </div>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setSelected(null)}>
                  Close
                </Button>
                <Button variant="destructive" onClick={() => handleDelete(selected.institution_id)}>
                  <Trash2 className="mr-1.5 h-4 w-4" />
                  Remove Institution
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function StaffDirectory({ role, institutionId }) {
  const isTeacher = role === "teacher";
  const q = institutionId ? `?institution_id=${encodeURIComponent(institutionId)}` : "";
  const endpoint = `${isTeacher ? "/admin/teachers" : "/admin/analysts"}${q}`;
  const label = isTeacher ? "Teachers" : "Analysts";
  const singular = isTeacher ? "Teacher" : "Analyst";
  const Icon = isTeacher ? GraduationCap : UserCheck;

  const [items, setItems] = React.useState([]);
  const [instMap, setInstMap] = React.useState({});
  const [loading, setLoading] = React.useState(true);
  const [search, setSearch] = React.useState("");
  const [selected, setSelected] = React.useState(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const [staffRes, instRes] = await Promise.all([
        apiGet(endpoint),
        apiGet("/institutions").catch(() => ({ institutions: [] })),
      ]);
      setItems(staffRes[isTeacher ? "teachers" : "analysts"] || []);
      const map = {};
      (instRes.institutions || []).forEach((i) => {
        map[i.institution_id] = i.name;
      });
      setInstMap(map);
    } catch (err) {
      toast.error(err.message || `Failed to load ${label.toLowerCase()}`);
    } finally {
      setLoading(false);
    }
  }, [endpoint, isTeacher, label]);

  React.useEffect(() => {
    load();
  }, [load]);

  const filtered = items.filter((u) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      (u.username || "").toLowerCase().includes(q) ||
      (u.full_name || "").toLowerCase().includes(q) ||
      (u.institution_id || u.school_id || "").toLowerCase().includes(q)
    );
  });

  const handleRemove = async (username) => {
    try {
      await apiDelete(`/admin/users/${encodeURIComponent(username)}`);
      toast.success(`${singular} ${username} removed`);
      setSelected(null);
      load();
    } catch (err) {
      toast.error(err.message || `Could not remove ${singular.toLowerCase()}`);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={label}
        description={`Approved ${label.toLowerCase()} across registered institutions.`}
      />
      <Card className="ep-glass">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base">{label} Directory</CardTitle>
            <CardDescription>Click any row to inspect details or remove access.</CardDescription>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Search ${label.toLowerCase()}...`}
              className="pl-9"
            />
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <LoadingBlock label={`Loading ${label.toLowerCase()}...`} />
          ) : filtered.length === 0 ? (
            <EmptyState title={`No ${label.toLowerCase()} found`} description="Approved accounts will appear here." />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Username</TableHead>
                  <TableHead>Full Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Institution</TableHead>
                  {isTeacher && <TableHead>Class</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((u) => {
                  const instId = u.institution_id || u.school_id || "—";
                  const instName = instMap[instId];
                  return (
                    <TableRow
                      key={u.username}
                      className="cursor-pointer hover:bg-muted/40"
                      onClick={() => setSelected(u)}
                    >
                      <TableCell className="font-mono text-xs">{u.username}</TableCell>
                      <TableCell className="font-medium">{u.full_name || "—"}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{u.email || "—"}</TableCell>
                      <TableCell>
                        {instName ? `${instName} (${instId})` : instId}
                      </TableCell>
                      {isTeacher && <TableCell>{u.class_name || u.class_id || "—"}</TableCell>}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={!!selected} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Icon className="h-5 w-5" />
              {selected?.full_name || selected?.username}
            </DialogTitle>
            <DialogDescription className="font-mono">@{selected?.username}</DialogDescription>
          </DialogHeader>
          {selected && (
            <div className="space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-3 rounded-lg border p-3">
                <div>
                  <span className="text-xs text-muted-foreground">Email</span>
                  <p className="font-medium">{selected.email || "—"}</p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground">Institution</span>
                  <p className="font-medium">
                    {instMap[selected.institution_id || selected.school_id]
                      ? `${instMap[selected.institution_id || selected.school_id]} (${selected.institution_id || selected.school_id})`
                      : selected.institution_id || selected.school_id || "—"}
                  </p>
                </div>
                {isTeacher && (
                  <div className="col-span-2">
                    <span className="text-xs text-muted-foreground">Assigned Class</span>
                    <p className="font-medium">{selected.class_name || selected.class_id || "—"}</p>
                  </div>
                )}
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setSelected(null)}>
                  Close
                </Button>
                <Button variant="destructive" onClick={() => handleRemove(selected.username)}>
                  <Trash2 className="mr-1.5 h-4 w-4" />
                  Remove {singular}
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function AdminTeachers({ institutionId }) {
  return <StaffDirectory role="teacher" institutionId={institutionId} />;
}

export function AdminAnalysts({ institutionId }) {
  return <StaffDirectory role="analyst" institutionId={institutionId} />;
}
