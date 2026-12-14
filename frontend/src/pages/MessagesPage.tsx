import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AlertCircle, Check, Clock, Inbox, Mail, MessageCircle, UserCheck, Users, X } from "lucide-react";
import { DeletedMessageContent, DeleteMessageControl } from "@/components/chat/DeleteMessageControl";
import { LinkifiedText } from "@/components/chat/LinkifiedText";
import { MessageComposer } from "@/components/chat/MessageComposer";
import { ManitBadge } from "@/components/profile/ManitBadge";
import { ProfileDrawer } from "@/components/profile/ProfileDrawer";
import { UserAvatar } from "@/components/profile/UserAvatar";
import { Button } from "@/components/ui/button";
import { ApiError, apiFetch } from "@/lib/api";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";
import { useSocketStore } from "@/stores/socketStore";
import type { DMMessagePage, DMRequestView, PublicAuthor, PublicProfile } from "@/types/api";

function formatTimestamp(iso: string): string {
  return new Intl.DateTimeFormat(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    day: "numeric",
    month: "short",
  }).format(new Date(iso));
}

function getPeer(req: DMRequestView, myId: string): PublicAuthor {
  return req.senderId === myId ? req.receiver : req.sender;
}

function toInitialProfile(author: PublicAuthor): PublicProfile {
  return {
    id: author.id,
    name: author.name,
    avatarUrl: author.avatarUrl,
    bio: null,
    isAnonymous: author.isAnonymous,
    passoutYear: author.passoutYear,
    degree: author.degree,
    createdAt: "",
    education: [],
    workExperience: [],
    socialLinks: null,
  };
}

export function MessagesPage() {
  const currentUser = useAuthStore((s) => s.user);
  const dmRequests = useSocketStore((s) => s.dmRequests);
  const loadDMRequests = useSocketStore((s) => s.loadDMRequests);
  const upsertDMRequest = useSocketStore((s) => s.upsertDMRequest);
  const dmMessagesByRequest = useSocketStore((s) => s.dmMessagesByRequest);
  const setDMMessages = useSocketStore((s) => s.setDMMessages);
  const markDMDeleted = useSocketStore((s) => s.markDMDeleted);
  const unreadByRequest = useSocketStore((s) => s.unreadByRequest);
  const activeDMRequestId = useSocketStore((s) => s.activeDMRequestId);
  const setActiveDMRequest = useSocketStore((s) => s.setActiveDMRequest);
  const sendDMMessage = useSocketStore((s) => s.sendDMMessage);
  const wsStatus = useSocketStore((s) => s.status);

  const [tab, setTab] = useState<"chats" | "requests">("chats");
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [respondingId, setRespondingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [inspectedProfile, setInspectedProfile] = useState<PublicProfile | null>(null);

  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    document.title = "Direct Messages | Manit Connect";
    void loadDMRequests().catch(() => {});
    return () => setActiveDMRequest(null);
  }, [loadDMRequests, setActiveDMRequest]);

  const acceptedChats = useMemo(() => {
    return [...dmRequests.incoming, ...dmRequests.outgoing].filter((r) => r.status === "accepted");
  }, [dmRequests]);

  const pendingIncoming = useMemo(
    () => dmRequests.incoming.filter((r) => r.status === "pending"),
    [dmRequests]
  );

  const pendingOutgoing = useMemo(
    () => dmRequests.outgoing.filter((r) => r.status === "pending"),
    [dmRequests]
  );

  const totalUnread = useMemo(
    () => Object.values(unreadByRequest).reduce((sum, n) => sum + n, 0),
    [unreadByRequest]
  );

  const activeRequest = useMemo(
    () => acceptedChats.find((r) => r.id === activeDMRequestId) ?? null,
    [acceptedChats, activeDMRequestId]
  );

  const activeMessages = activeDMRequestId ? dmMessagesByRequest[activeDMRequestId] ?? [] : [];

  useEffect(() => {
    if (!activeDMRequestId && acceptedChats.length > 0) {
      setActiveDMRequest(acceptedChats[0].id);
    }
  }, [acceptedChats, activeDMRequestId, setActiveDMRequest]);

  useEffect(() => {
    if (!activeDMRequestId) return;
    let active = true;
    setLoadingMessages(true);
    setError("");
    apiFetch<DMMessagePage>(`/dm/${activeDMRequestId}/messages?page=1&limit=50`)
      .then((res) => {
        if (!active) return;
        setDMMessages(activeDMRequestId, [...res.messages].reverse());
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof ApiError ? err.message : "Failed to load conversation.");
      })
      .finally(() => {
        if (active) setLoadingMessages(false);
      });

    return () => {
      active = false;
    };
  }, [activeDMRequestId, setDMMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeMessages.length, activeDMRequestId]);

  async function handleRespond(requestId: string, status: "accepted" | "rejected") {
    setError("");
    setRespondingId(requestId);
    try {
      const updated = await apiFetch<DMRequestView>(`/dm/requests/${requestId}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      upsertDMRequest(updated);
      if (status === "accepted") {
        setTab("chats");
        setActiveDMRequest(updated.id);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to update DM request.");
    } finally {
      setRespondingId(null);
    }
  }

  function handleSend(content: string) {
    if (!activeDMRequestId) return;
    const ok = sendDMMessage(activeDMRequestId, content);
    if (!ok) {
      setError("WebSocket disconnected. Reconnecting...");
    }
  }

  async function handleDeleteDM(messageId: string) {
    if (!activeDMRequestId) return;
    try {
      await apiFetch(`/dm/${activeDMRequestId}/messages/${messageId}`, { method: "DELETE" });
      markDMDeleted(activeDMRequestId, messageId);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to delete message.");
    }
  }

  if (!currentUser) return null;

  const activePeer = activeRequest ? getPeer(activeRequest, currentUser.id) : null;

  return (
    <section aria-labelledby="dm-heading" className="flex h-[calc(100dvh-9.5rem)] min-h-[32rem] flex-col">
      <div className="mb-4">
        <h1 id="dm-heading" className="font-heading text-2xl font-bold text-foreground sm:text-3xl">
          Direct Messages
        </h1>
        <p className="font-subheading text-sm text-muted-foreground">
          Request-gated 1-on-1 conversations across MANIT MCA batches.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-3 flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-2.5 text-sm text-destructive"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid flex-1 overflow-hidden rounded-2xl border border-[#1F271B]/8 bg-white shadow-[0_1px_3px_rgba(31,39,27,0.04)] md:grid-cols-[20rem_1fr]">
        <aside
          aria-label="Conversations and requests"
          className="flex flex-col border-b border-[#1F271B]/8 md:border-b-0 md:border-r md:border-[#1F271B]/8"
        >
          <div className="border-b border-[#1F271B]/8 p-2.5">
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#F3FCF0] p-1">
              <button
                type="button"
                onClick={() => setTab("chats")}
                className={cn(
                  "flex min-h-9 items-center justify-center gap-2 rounded-lg text-xs transition-all cursor-pointer",
                  tab === "chats"
                    ? "bg-white font-semibold text-[#1F1463] shadow-xs"
                    : "font-medium text-[#1F271B]/70 hover:text-[#1F271B]"
                )}
              >
                <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Chats</span>
                {totalUnread > 0 && (
                  <span className="rounded-full bg-[#EE4266] px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
                    {totalUnread}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setTab("requests")}
                className={cn(
                  "flex min-h-9 items-center justify-center gap-2 rounded-lg text-xs transition-all cursor-pointer",
                  tab === "requests"
                    ? "bg-white font-semibold text-[#1F1463] shadow-xs"
                    : "font-medium text-[#1F271B]/70 hover:text-[#1F271B]"
                )}
              >
                <Inbox className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Requests</span>
                {pendingIncoming.length > 0 && (
                  <span className="rounded-full bg-[#EE4266] px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
                    {pendingIncoming.length}
                  </span>
                )}
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-2.5">
            {tab === "chats" ? (
              acceptedChats.length === 0 ? (
                <div className="px-4 py-10 text-center">
                  <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-[#1F1463]/5 text-[#1F1463]">
                    <Mail className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <p className="font-heading text-sm font-semibold text-foreground">No active chats</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Accept a request or invite an alumnus from the directory.
                  </p>
                  <Button asChild variant="outline" size="sm" className="mt-4">
                    <Link to="/alumni">
                      <Users className="h-3.5 w-3.5" aria-hidden="true" />
                      Browse Alumni
                    </Link>
                  </Button>
                </div>
              ) : (
                <ul className="space-y-1">
                  {acceptedChats.map((req) => {
                    const peer = getPeer(req, currentUser.id);
                    const unread = unreadByRequest[req.id] ?? 0;
                    const isActive = req.id === activeDMRequestId;

                    return (
                      <li key={req.id}>
                        <button
                          type="button"
                          onClick={() => setActiveDMRequest(req.id)}
                          className={cn(
                            "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors cursor-pointer",
                            isActive ? "bg-primary/10" : "hover:bg-muted/70"
                          )}
                        >
                          <UserAvatar
                            name={peer.name}
                            avatarUrl={peer.avatarUrl}
                            isAnonymous={peer.isAnonymous}
                            size="sm"
                          />
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <p className="truncate text-sm font-bold text-foreground">{peer.name}</p>
                              {unread > 0 && (
                                <span className="rounded-full bg-[#EE4266] px-2 py-0.5 text-[10px] font-bold text-white">
                                  {unread}
                                </span>
                              )}
                            </div>
                            {!peer.isAnonymous && peer.passoutYear && (
                              <ManitBadge
                                degree={peer.degree}
                                passoutYear={peer.passoutYear}
                                className="px-2 py-0.5 text-[10px]"
                              />
                            )}
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )
            ) : (
              <div className="space-y-4 p-1">
                <div className="space-y-2">
                  <h2 className="px-2 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    Incoming ({pendingIncoming.length})
                  </h2>
                  {pendingIncoming.length === 0 ? (
                    <p className="px-2 text-xs text-muted-foreground">No pending incoming requests.</p>
                  ) : (
                    <ul className="space-y-2">
                      {pendingIncoming.map((req) => (
                        <li key={req.id} className="space-y-2.5 rounded-xl border border-border bg-background/60 p-3">
                          <div className="flex items-center gap-2.5">
                            <UserAvatar
                              name={req.sender.name}
                              avatarUrl={req.sender.avatarUrl}
                              isAnonymous={req.sender.isAnonymous}
                              size="sm"
                            />
                            <div className="min-w-0 flex-1 space-y-1">
                              <p className="truncate text-sm font-bold text-foreground">{req.sender.name}</p>
                              {!req.sender.isAnonymous && req.sender.passoutYear && (
                                <ManitBadge
                                  degree={req.sender.degree}
                                  passoutYear={req.sender.passoutYear}
                                  className="px-2 py-0.5 text-[10px]"
                                />
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <Button
                              type="button"
                              size="sm"
                              className="flex-1"
                              disabled={respondingId === req.id}
                              onClick={() => void handleRespond(req.id, "accepted")}
                            >
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              Accept
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="flex-1 text-destructive hover:text-destructive"
                              disabled={respondingId === req.id}
                              onClick={() => void handleRespond(req.id, "rejected")}
                            >
                              <X className="h-3.5 w-3.5" aria-hidden="true" />
                              Decline
                            </Button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {pendingOutgoing.length > 0 && (
                  <div className="space-y-2">
                    <h2 className="px-2 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                      Sent ({pendingOutgoing.length})
                    </h2>
                    <ul className="space-y-1.5">
                      {pendingOutgoing.map((req) => (
                        <li
                          key={req.id}
                          className="flex items-center justify-between gap-2 rounded-xl border border-border/70 px-3 py-2"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-foreground">{req.receiver.name}</p>
                            {!req.receiver.isAnonymous && req.receiver.passoutYear && (
                              <p className="text-[11px] text-muted-foreground">
                                {req.receiver.degree} &bull; {req.receiver.passoutYear}
                              </p>
                            )}
                          </div>
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-muted-foreground">
                            <Clock className="h-3 w-3" aria-hidden="true" />
                            Pending
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
        </aside>

        <div className="flex min-h-0 flex-col">
          {!activeRequest || !activePeer ? (
            <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
              <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-[#1F1463]/5 text-[#1F1463]">
                <UserCheck className="h-5 w-5" aria-hidden="true" />
              </div>
              <p className="font-heading text-base font-bold text-foreground">Select a conversation</p>
              <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                Choose an accepted chat on the left or review incoming DM requests.
              </p>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-3 border-b border-[#1F271B]/8 px-4 py-3 sm:px-5">
                <div className="flex items-center gap-3">
                  <UserAvatar
                    name={activePeer.name}
                    avatarUrl={activePeer.avatarUrl}
                    isAnonymous={activePeer.isAnonymous}
                    size="sm"
                  />
                  <div className="space-y-0.5">
                    <h2 className="font-heading text-sm font-bold text-foreground sm:text-base">{activePeer.name}</h2>
                    {!activePeer.isAnonymous && activePeer.passoutYear && (
                      <ManitBadge
                        degree={activePeer.degree}
                        passoutYear={activePeer.passoutYear}
                        className="px-2 py-0.5 text-[10px]"
                      />
                    )}
                  </div>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setInspectedProfile(toInitialProfile(activePeer))}
                >
                  View Profile
                </Button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 sm:p-5">
                <div className="flex min-h-full flex-col justify-end">
                  {loadingMessages && activeMessages.length === 0 ? (
                    <p className="my-auto py-8 text-center text-sm text-muted-foreground">
                      Loading messages...
                    </p>
                  ) : activeMessages.length === 0 ? (
                    <p className="my-auto py-10 text-center text-sm text-muted-foreground">
                      Request accepted. Start the conversation!
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {activeMessages.map((msg) => {
                        const isOwn = msg.sender.id === currentUser.id;
                        return (
                          <article
                            key={msg.id}
                            className={cn("group flex flex-col gap-1", isOwn ? "items-end" : "items-start")}
                          >
                            <div className={cn("flex items-center gap-1.5 max-w-[82%] sm:max-w-[70%]", isOwn && "flex-row-reverse")}>
                              <div
                                className={cn(
                                  "rounded-2xl px-4 py-2.5 text-sm",
                                  msg.isDeleted
                                    ? "border border-[#1F271B]/10 bg-[#F3FCF0]/70 text-muted-foreground"
                                    : isOwn
                                      ? "rounded-tr-sm bg-primary text-primary-foreground"
                                      : "rounded-tl-sm border border-border bg-background text-foreground"
                                )}
                              >
                                {msg.isDeleted ? (
                                  <DeletedMessageContent />
                                ) : (
                                  <LinkifiedText
                                    text={msg.content}
                                    linkClassName={isOwn ? "text-[#FFD23F]" : "text-primary"}
                                  />
                                )}
                              </div>
                              {isOwn && !msg.isDeleted && (
                                <DeleteMessageControl onConfirm={() => handleDeleteDM(msg.id)} />
                              )}
                            </div>
                            <time dateTime={msg.createdAt} className="px-1 text-[11px] text-muted-foreground">
                              {formatTimestamp(msg.createdAt)}
                            </time>
                          </article>
                        );
                      })}
                    </div>
                  )}
                  <div ref={bottomRef} />
                </div>
              </div>

              <MessageComposer
                placeholder={`Message ${activePeer.name}...`}
                disabled={wsStatus !== "connected"}
                onSend={handleSend}
              />
            </>
          )}
        </div>
      </div>

      <ProfileDrawer
        profileId={inspectedProfile?.id ?? null}
        initialProfile={inspectedProfile}
        currentUserId={currentUser.id}
        dmStatus="accepted"
        onRequestDM={async () => {}}
        onClose={() => setInspectedProfile(null)}
      />
    </section>
  );
}
