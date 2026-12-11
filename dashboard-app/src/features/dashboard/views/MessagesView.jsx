import * as React from "react";
import {
  Ban,
  CheckCircle2,
  MessageSquare,
  Plus,
  Search,
  Send,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { apiDelete, apiGet, apiPatch, apiPost } from "@/lib/api";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState, LoadingBlock } from "@/components/states";

export function WhatsAppMessages({ user, institutionId }) {
  const isAdmin = user?.role === "admin";
  const isTeacher = user?.role === "teacher";

  const [tab, setTab] = React.useState("groups");
  const [groups, setGroups] = React.useState([]);
  const [conversations, setConversations] = React.useState([]);
  const [search, setSearch] = React.useState("");
  const [loading, setLoading] = React.useState(true);

  const [activeGroup, setActiveGroup] = React.useState(null);
  const [activePeer, setActivePeer] = React.useState(null);
  const [messages, setMessages] = React.useState([]);
  const [text, setText] = React.useState("");
  const [sending, setSending] = React.useState(false);

  // New group modal
  const [createOpen, setCreateOpen] = React.useState(false);
  const [newGroupName, setNewGroupName] = React.useState("");
  const [newGroupMembers, setNewGroupMembers] = React.useState("");

  // Manage members modal
  const [membersOpen, setMembersOpen] = React.useState(false);
  const [memberInput, setMemberInput] = React.useState("");

  // New direct chat modal
  const [directOpen, setDirectOpen] = React.useState(false);
  const [directRecipient, setDirectRecipient] = React.useState("");

  const loadLists = React.useCallback(async () => {
    setLoading(true);
    try {
      const q = isAdmin && institutionId ? `?institution_id=${encodeURIComponent(institutionId)}` : "";
      const [gRes, cRes] = await Promise.all([
        apiGet(`/groups${q}`),
        apiGet(`/messages/conversations${q}`),
      ]);
      setGroups(gRes.groups || []);
      setConversations(cRes.conversations || []);
    } catch (err) {
      toast.error(err.message || "Failed to load chats");
    } finally {
      setLoading(false);
    }
  }, [isAdmin, institutionId]);

  React.useEffect(() => {
    loadLists();
  }, [loadLists]);

  const loadGroupMessages = React.useCallback(async (group) => {
    if (!group) return;
    try {
      const res = await apiGet(`/groups/${encodeURIComponent(group.group_id)}/messages`);
      setMessages(res.messages || []);
      if (res.group) setActiveGroup(res.group);
    } catch (err) {
      toast.error(err.message || "Failed to load group messages");
    }
  }, []);

  const loadDirectMessages = React.useCallback(async (peer) => {
    if (!peer) return;
    try {
      const res = await apiGet(`/messages/${encodeURIComponent(peer)}`);
      setMessages(res.messages || []);
    } catch (err) {
      toast.error(err.message || "Failed to load direct messages");
    }
  }, []);

  const selectGroup = (g) => {
    setActivePeer(null);
    setActiveGroup(g);
    loadGroupMessages(g);
  };

  const selectPeer = (peer) => {
    setActiveGroup(null);
    setActivePeer(peer);
    loadDirectMessages(peer);
  };

  const handleSend = async (e) => {
    e.preventDefault();
    if (!text.trim() || sending) return;
    setSending(true);
    try {
      if (activeGroup) {
        await apiPost(`/groups/${encodeURIComponent(activeGroup.group_id)}/messages`, { text: text.trim() });
        setText("");
        await loadGroupMessages(activeGroup);
      } else if (activePeer) {
        await apiPost("/messages", { recipient: activePeer, text: text.trim() });
        setText("");
        await loadDirectMessages(activePeer);
        await loadLists();
      }
    } catch (err) {
      toast.error(err.message || "Could not send message");
    } finally {
      setSending(false);
    }
  };

  const handleDeleteMessage = async (msgId) => {
    try {
      await apiDelete(`/messages/${msgId}`);
      setMessages((prev) => prev.filter((m) => m._id !== msgId));
      toast.success("Message deleted");
    } catch (err) {
      toast.error(err.message || "Could not delete message");
    }
  };

  const handleCreateGroup = async (e) => {
    e.preventDefault();
    if (!newGroupName.trim()) return;
    try {
      const members = newGroupMembers
        .split(",")
        .map((m) => m.trim())
        .filter(Boolean);
      const res = await apiPost("/groups", { name: newGroupName.trim(), members });
      toast.success("Group created");
      setNewGroupName("");
      setNewGroupMembers("");
      setCreateOpen(false);
      await loadLists();
      if (res.group) selectGroup(res.group);
    } catch (err) {
      toast.error(err.message || "Could not create group");
    }
  };

  const handleAddMember = async (e) => {
    e.preventDefault();
    if (!activeGroup || !memberInput.trim()) return;
    try {
      const res = await apiPatch(`/groups/${encodeURIComponent(activeGroup.group_id)}/members`, {
        add: [memberInput.trim()],
      });
      setActiveGroup(res.group);
      setMemberInput("");
      toast.success("Member added");
      loadLists();
    } catch (err) {
      toast.error(err.message || "Could not add member");
    }
  };

  const handleRemoveMember = async (memberUsername) => {
    if (!activeGroup) return;
    try {
      const res = await apiPatch(`/groups/${encodeURIComponent(activeGroup.group_id)}/members`, {
        remove: [memberUsername],
      });
      setActiveGroup(res.group);
      toast.success(`Removed ${memberUsername}`);
      loadLists();
    } catch (err) {
      toast.error(err.message || "Could not remove member");
    }
  };

  const handleToggleBlock = async () => {
    if (!activeGroup) return;
    try {
      const res = await apiPatch(`/groups/${encodeURIComponent(activeGroup.group_id)}/block`, {
        blocked: !activeGroup.blocked,
      });
      setActiveGroup((g) => (g ? { ...g, blocked: res.blocked } : g));
      toast.success(res.blocked ? "Group blocked" : "Group unblocked");
      loadLists();
    } catch (err) {
      toast.error(err.message || "Failed to update group lock");
    }
  };

  const handleDeleteGroup = async () => {
    if (!activeGroup) return;
    try {
      await apiDelete(`/groups/${encodeURIComponent(activeGroup.group_id)}`);
      toast.success("Group deleted");
      setActiveGroup(null);
      setMessages([]);
      loadLists();
    } catch (err) {
      toast.error(err.message || "Could not delete group");
    }
  };

  const q = search.trim().toLowerCase();
  const filteredGroups = groups.filter(
    (g) => !q || (g.name || "").toLowerCase().includes(q) || (g.class_name || "").toLowerCase().includes(q)
  );
  const filteredConvos = conversations.filter((c) => {
    const other = c.sender === user?.username ? c.recipient : c.sender;
    return !q || (other || "").toLowerCase().includes(q) || (c.text || "").toLowerCase().includes(q);
  });

  const canSendInGroup = activeGroup && (!activeGroup.blocked || isAdmin);
  const canManageGroupMembers =
    activeGroup && (isAdmin || (isTeacher && activeGroup.created_by === user?.username && !activeGroup.blocked));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Messages"
        description="WhatsApp-style class groups and direct conversations across your institution."
        actions={
          <div className="flex flex-wrap gap-2">
            {(isAdmin || isTeacher) && (
              <Button size="sm" onClick={() => setCreateOpen(true)}>
                <Plus className="mr-1.5 h-4 w-4" />
                New Group
              </Button>
            )}
            <Button size="sm" variant="outline" onClick={() => setDirectOpen(true)}>
              <MessageSquare className="mr-1.5 h-4 w-4" />
              New Direct Chat
            </Button>
          </div>
        }
      />

      <div className="grid gap-4 lg:grid-cols-12">
        {/* Left Pane: Groups & Direct Chats */}
        <Card className="ep-glass lg:col-span-4">
          <CardHeader className="space-y-3 pb-3">
            <Tabs value={tab} onValueChange={setTab}>
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="groups">Groups ({groups.length})</TabsTrigger>
                <TabsTrigger value="direct">Direct ({conversations.length})</TabsTrigger>
              </TabsList>
            </Tabs>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search chats..."
                className="pl-9"
              />
            </div>
          </CardHeader>
          <CardContent className="max-h-[460px] space-y-2 overflow-y-auto">
            {loading ? (
              <LoadingBlock label="Loading chats..." />
            ) : tab === "groups" ? (
              filteredGroups.length === 0 ? (
                <EmptyState title="No groups yet" description="Class groups will appear here." />
              ) : (
                filteredGroups.map((g) => (
                  <button
                    key={g.group_id}
                    type="button"
                    onClick={() => selectGroup(g)}
                    className={`flex w-full items-center justify-between rounded-xl border p-3 text-left transition ${
                      activeGroup?.group_id === g.group_id
                        ? "border-primary bg-primary/10"
                        : "hover:bg-muted/40"
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium">{g.name}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {g.class_name || "General"} · {(g.members || []).length} members
                      </p>
                    </div>
                    {g.blocked && <Badge variant="destructive">Blocked</Badge>}
                  </button>
                ))
              )
            ) : filteredConvos.length === 0 ? (
              <EmptyState title="No direct chats" description="Start a direct chat using the button above." />
            ) : (
              filteredConvos.map((c) => {
                const other = c.sender === user?.username ? c.recipient : c.sender;
                return (
                  <button
                    key={c._id || other}
                    type="button"
                    onClick={() => selectPeer(other)}
                    className={`flex w-full flex-col gap-0.5 rounded-xl border p-3 text-left transition ${
                      activePeer === other ? "border-primary bg-primary/10" : "hover:bg-muted/40"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-medium">@{other}</span>
                      <span className="font-mono text-[10px] text-muted-foreground">
                        {c.created_at ? new Date(c.created_at).toLocaleDateString() : ""}
                      </span>
                    </div>
                    <p className="truncate text-xs text-muted-foreground">{c.text}</p>
                  </button>
                );
              })
            )}
          </CardContent>
        </Card>

        {/* Right Pane: Active Conversation */}
        <Card className="ep-glass flex min-h-[520px] flex-col lg:col-span-8">
          {!activeGroup && !activePeer ? (
            <div className="flex flex-1 items-center justify-center p-8">
              <EmptyState
                title="Select a group or chat"
                description="Choose a conversation from the left or start a new one."
              />
            </div>
          ) : (
            <>
              <CardHeader className="flex flex-col gap-2 border-b pb-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2 text-base">
                    {activeGroup ? (
                      <>
                        <Users className="h-4 w-4" />
                        {activeGroup.name}
                        {activeGroup.blocked && <Badge variant="destructive">Blocked</Badge>}
                      </>
                    ) : (
                      <>@{activePeer}</>
                    )}
                  </CardTitle>
                  {activeGroup && (
                    <p className="text-xs text-muted-foreground">
                      {activeGroup.institution_id || "Platform"} · {activeGroup.class_name || "General"} ·{" "}
                      {(activeGroup.members || []).length} members
                    </p>
                  )}
                </div>
                {activeGroup && (
                  <div className="flex flex-wrap gap-2">
                    {canManageGroupMembers && (
                      <Button size="sm" variant="outline" onClick={() => setMembersOpen(true)}>
                        <UserPlus className="mr-1 h-3.5 w-3.5" />
                        Members
                      </Button>
                    )}
                    {isAdmin && (
                      <>
                        <Button size="sm" variant="outline" onClick={handleToggleBlock}>
                          {activeGroup.blocked ? (
                            <>
                              <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                              Unblock
                            </>
                          ) : (
                            <>
                              <Ban className="mr-1 h-3.5 w-3.5" />
                              Block
                            </>
                          )}
                        </Button>
                        <Button size="sm" variant="destructive" onClick={handleDeleteGroup}>
                          <Trash2 className="mr-1 h-3.5 w-3.5" />
                          Delete Group
                        </Button>
                      </>
                    )}
                  </div>
                )}
              </CardHeader>

              <CardContent className="flex-1 space-y-3 overflow-y-auto p-4" style={{ maxHeight: 380 }}>
                {messages.length === 0 ? (
                  <EmptyState title="No messages yet" description="Send the first message below." />
                ) : (
                  messages.map((m) => {
                    const isMine = m.sender === user?.username;
                    const canDelete =
                      isAdmin ||
                      isMine ||
                      (isTeacher && activeGroup && activeGroup.created_by === user?.username);
                    return (
                      <div key={m._id} className={`flex ${isMine ? "justify-end" : "justify-start"}`}>
                        <div
                          className={`group max-w-[80%] rounded-2xl border px-3.5 py-2.5 text-sm ${
                            isMine ? "border-primary/40 bg-primary/15" : "bg-muted/40"
                          }`}
                        >
                          <div className="mb-1 flex items-center justify-between gap-3">
                            <span className="text-xs font-semibold">
                              @{m.sender}{" "}
                              <span className="font-normal text-muted-foreground">({m.sender_role})</span>
                            </span>
                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => handleDeleteMessage(m._id)}
                                className="text-muted-foreground opacity-70 hover:text-destructive hover:opacity-100"
                                title="Delete message"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                          <p className="whitespace-pre-wrap">{m.text}</p>
                          <p className="mt-1 text-right font-mono text-[10px] text-muted-foreground">
                            {m.created_at ? new Date(m.created_at).toLocaleTimeString() : ""}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
              </CardContent>

              <div className="border-t p-3">
                {activeGroup && !canSendInGroup ? (
                  <p className="text-center text-xs text-destructive">
                    This group has been blocked by an administrator. Messaging is disabled.
                  </p>
                ) : (
                  <form onSubmit={handleSend} className="flex gap-2">
                    <Input
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                      placeholder="Type a message..."
                      disabled={sending}
                    />
                    <Button type="submit" disabled={sending || !text.trim()}>
                      <Send className="h-4 w-4" />
                    </Button>
                  </form>
                )}
              </div>
            </>
          )}
        </Card>
      </div>

      {/* Create Group Modal */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Class Group</DialogTitle>
            <DialogDescription>Start a WhatsApp-style group for your class or cohort.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateGroup} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="grp-name">Group Name</Label>
              <Input
                id="grp-name"
                value={newGroupName}
                onChange={(e) => setNewGroupName(e.target.value)}
                placeholder="Grade 9 Math Support"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="grp-members">Members (comma-separated usernames)</Label>
              <Input
                id="grp-members"
                value={newGroupMembers}
                onChange={(e) => setNewGroupMembers(e.target.value)}
                placeholder="STU1000, STU1001, STU1003"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Create Group</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Manage Members Modal */}
      <Dialog open={membersOpen} onOpenChange={setMembersOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Group Members — {activeGroup?.name}</DialogTitle>
            <DialogDescription>Add or remove students from this group.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddMember} className="flex gap-2">
            <Input
              value={memberInput}
              onChange={(e) => setMemberInput(e.target.value)}
              placeholder="Enter student username (e.g. STU1000)"
            />
            <Button type="submit">Add</Button>
          </form>
          <div className="max-h-56 space-y-2 overflow-y-auto pt-2">
            {(activeGroup?.members || []).map((m) => (
              <div key={m} className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm">
                <span className="font-mono">@{m}</span>
                {m !== activeGroup?.created_by && (
                  <Button size="sm" variant="ghost" onClick={() => handleRemoveMember(m)}>
                    <Trash2 className="h-3.5 w-3.5 text-destructive" />
                  </Button>
                )}
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      {/* New Direct Chat Modal */}
      <Dialog open={directOpen} onOpenChange={setDirectOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New Direct Chat</DialogTitle>
            <DialogDescription>Enter a username (e.g. teacher, STU1000, admin) to message.</DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!directRecipient.trim()) return;
              const target = directRecipient.trim();
              setDirectRecipient("");
              setDirectOpen(false);
              setTab("direct");
              selectPeer(target);
            }}
            className="space-y-4"
          >
            <Input
              value={directRecipient}
              onChange={(e) => setDirectRecipient(e.target.value)}
              placeholder="Username..."
              required
            />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDirectOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Open Chat</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
