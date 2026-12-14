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

  const [createOpen, setCreateOpen] = React.useState(false);
  const [newGroupName, setNewGroupName] = React.useState("");
  const [newGroupMembers, setNewGroupMembers] = React.useState("");

  const [membersOpen, setMembersOpen] = React.useState(false);
  const [memberInput, setMemberInput] = React.useState("");

  const [directOpen, setDirectOpen] = React.useState(false);
  const [directRecipient, setDirectRecipient] = React.useState("");

  const useUserSuggestions = (rawQuery, active) => {
    const [items, setItems] = React.useState([]);
    const [searching, setSearching] = React.useState(false);
    React.useEffect(() => {
      if (!active) {
        setItems([]);
        return undefined;
      }
      let cancelled = false;
      const timer = window.setTimeout(async () => {
        setSearching(true);
        try {
          const params = new URLSearchParams();
          if (rawQuery.trim()) params.set("q", rawQuery.trim());
          const scopedInstitution = isAdmin ? institutionId : (user?.institution_id || user?.school_id || "");
          if (scopedInstitution) params.set("institution_id", scopedInstitution);
          const qs = params.toString();
          const res = await apiGet(`/messages/users${qs ? `?${qs}` : ""}`);
          if (!cancelled) setItems(res.users || []);
        } catch {
          if (!cancelled) setItems([]);
        } finally {
          if (!cancelled) setSearching(false);
        }
      }, 180);
      return () => {
        cancelled = true;
        window.clearTimeout(timer);
      };
    }, [rawQuery, active]);
    return { items, searching };
  };

  const lastGroupToken = React.useMemo(() => {
    const parts = newGroupMembers.split(",");
    return (parts[parts.length - 1] || "").trim();
  }, [newGroupMembers]);

  const directSuggestions = useUserSuggestions(directRecipient, directOpen);
  const groupSuggestions = useUserSuggestions(lastGroupToken, createOpen);
  const memberSuggestions = useUserSuggestions(memberInput, membersOpen);

  const appendGroupMember = (username) => {
    const existing = newGroupMembers
      .split(",")
      .map((m) => m.trim())
      .filter(Boolean);
    const endsWithComma = newGroupMembers.trim().endsWith(",");
    const base = !endsWithComma && existing.length > 0 && lastGroupToken ? existing.slice(0, -1) : existing;
    if (!base.some((m) => m.toLowerCase() === username.toLowerCase())) {
      base.push(username);
    }
    setNewGroupMembers(`${base.join(", ")}, `);
  };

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
                placeholder="Type a name or ID, e.g. STU1000"
              />
              <SuggestionList
                items={groupSuggestions.items}
                searching={groupSuggestions.searching}
                onSelect={(u) => appendGroupMember(u.username)}
                emptyLabel="No matching users found."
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

      <Dialog open={membersOpen} onOpenChange={setMembersOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Group Members - {activeGroup?.name}</DialogTitle>
            <DialogDescription>Search and add or remove students from this group.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <form onSubmit={handleAddMember} className="flex gap-2">
              <Input
                value={memberInput}
                onChange={(e) => setMemberInput(e.target.value)}
                placeholder="Search name or ID (e.g. STU1000)"
              />
              <Button type="submit">Add</Button>
            </form>
            <SuggestionList
              items={memberSuggestions.items.filter(
                (u) => !(activeGroup?.members || []).some((m) => m.toLowerCase() === u.username.toLowerCase())
              )}
              searching={memberSuggestions.searching}
              onSelect={(u) => setMemberInput(u.username)}
              emptyLabel="No more matching users to add."
            />
          </div>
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

      <Dialog open={directOpen} onOpenChange={setDirectOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New Direct Chat</DialogTitle>
            <DialogDescription>Search by name, ID, or username to start a direct message.</DialogDescription>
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
            <div className="space-y-2">
              <Input
                value={directRecipient}
                onChange={(e) => setDirectRecipient(e.target.value)}
                placeholder="Search name, ID, or username..."
                required
              />
              <SuggestionList
                items={directSuggestions.items}
                searching={directSuggestions.searching}
                onSelect={(u) => {
                  setDirectRecipient("");
                  setDirectOpen(false);
                  setTab("direct");
                  selectPeer(u.username);
                }}
                emptyLabel="No matching users found."
              />
            </div>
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

function SuggestionList({ items, searching, onSelect, emptyLabel }) {
  if (searching && items.length === 0) {
    return <p className="text-[0.6875rem] text-muted-foreground">Searching...</p>;
  }
  if (items.length === 0) {
    return <p className="text-[0.6875rem] text-muted-foreground">{emptyLabel}</p>;
  }
  return (
    <div className="space-y-1">
      {searching ? (
        <p className="text-[0.625rem] text-muted-foreground">Searching...</p>
      ) : null}
      <div className="flex max-h-36 flex-wrap gap-1.5 overflow-y-auto rounded-lg border border-border/60 bg-muted/20 p-2">
        {items.map((u) => (
          <button
            key={u.username}
            type="button"
            onClick={() => onSelect(u)}
            className="inline-flex items-center gap-1.5 rounded-full border border-border/80 bg-background/70 px-2.5 py-1 text-[0.6875rem] transition hover:border-primary/60 hover:bg-primary/10"
          >
            <span className="font-medium">{u.full_name || u.username}</span>
            <span className="font-mono text-[0.625rem] text-muted-foreground">@{u.username}</span>
            <Badge variant="outline" className="px-1 py-0 text-[0.5625rem] capitalize">
              {u.role}
            </Badge>
            {u.class_name ? (
              <span className="text-[0.625rem] text-muted-foreground">· {u.class_name}</span>
            ) : null}
          </button>
        ))}
      </div>
    </div>
  );
}
