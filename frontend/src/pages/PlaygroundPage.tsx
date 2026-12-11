import { useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, History, Reply, Wifi, WifiOff } from "lucide-react";
import { LinkifiedText } from "@/components/chat/LinkifiedText";
import { MessageComposer } from "@/components/chat/MessageComposer";
import { ManitBadge } from "@/components/profile/ManitBadge";
import { ProfileDrawer, type DMStatus } from "@/components/profile/ProfileDrawer";
import { UserAvatar } from "@/components/profile/UserAvatar";
import { Button } from "@/components/ui/button";
import { ApiError, apiFetch } from "@/lib/api";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";
import { useSocketStore } from "@/stores/socketStore";
import type { DMRequestView, PlaygroundMessageView, PlaygroundPage as PlaygroundPageData, PublicAuthor, PublicProfile } from "@/types/api";

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  return new Intl.DateTimeFormat(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    day: "numeric",
    month: "short",
  }).format(date);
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

export function PlaygroundPage() {
  const currentUser = useAuthStore((s) => s.user);
  const messages = useSocketStore((s) => s.playgroundMessages);
  const wsStatus = useSocketStore((s) => s.status);
  const wsError = useSocketStore((s) => s.lastError);
  const clearError = useSocketStore((s) => s.clearError);
  const setPlaygroundMessages = useSocketStore((s) => s.setPlaygroundMessages);
  const prependPlaygroundMessages = useSocketStore((s) => s.prependPlaygroundMessages);
  const sendPlaygroundMessage = useSocketStore((s) => s.sendPlaygroundMessage);
  const dmRequests = useSocketStore((s) => s.dmRequests);
  const upsertDMRequest = useSocketStore((s) => s.upsertDMRequest);

  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [error, setError] = useState("");
  const [replyTo, setReplyTo] = useState<PlaygroundMessageView | null>(null);
  const [inspectedAuthor, setInspectedAuthor] = useState<PublicProfile | null>(null);

  const bottomRef = useRef<HTMLDivElement>(null);
  const prevCountRef = useRef(0);

  useEffect(() => {
    document.title = "Open Playground | Manit Connect";
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    apiFetch<PlaygroundPageData>("/playground/messages?page=1&limit=50")
      .then((res) => {
        if (!active) return;
        setPlaygroundMessages([...res.messages].reverse());
        setPage(res.page);
        setTotalPages(res.totalPages);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof ApiError ? err.message : "Failed to load playground messages.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [setPlaygroundMessages]);

  useEffect(() => {
    if (messages.length > prevCountRef.current) {
      bottomRef.current?.scrollIntoView({ behavior: prevCountRef.current === 0 ? "auto" : "smooth" });
    }
    prevCountRef.current = messages.length;
  }, [messages.length]);

  const dmStatusMap = useMemo(() => {
    if (!currentUser) return {};
    const map: Record<string, DMStatus> = {};
    for (const req of [...dmRequests.incoming, ...dmRequests.outgoing]) {
      if (req.status === "rejected") continue;
      const peerId = req.senderId === currentUser.id ? req.receiverId : req.senderId;
      if (map[peerId] !== "accepted") {
        map[peerId] = req.status === "accepted" ? "accepted" : "pending";
      }
    }
    return map;
  }, [currentUser, dmRequests]);

  async function loadOlder() {
    if (loadingOlder || page >= totalPages) return;
    setLoadingOlder(true);
    try {
      const nextPage = page + 1;
      const res = await apiFetch<PlaygroundPageData>(`/playground/messages?page=${nextPage}&limit=50`);
      prependPlaygroundMessages([...res.messages].reverse());
      setPage(res.page);
      setTotalPages(res.totalPages);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load older messages.");
    } finally {
      setLoadingOlder(false);
    }
  }

  function handleSend(content: string) {
    clearError();
    const ok = sendPlaygroundMessage(content, replyTo?.id ?? null);
    if (!ok) {
      setError("WebSocket disconnected. Reconnecting...");
      return;
    }
    setReplyTo(null);
  }

  async function handleRequestDM(receiverId: string) {
    try {
      const created = await apiFetch<DMRequestView>("/dm/requests", {
        method: "POST",
        body: JSON.stringify({ receiverId }),
      });
      upsertDMRequest(created);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to send DM request.");
    }
  }

  if (!currentUser) return null;

  return (
    <section aria-labelledby="playground-heading" className="flex h-[calc(100dvh-9.5rem)] min-h-[30rem] flex-col">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 id="playground-heading" className="font-heading text-2xl font-bold text-foreground sm:text-3xl">
            Open Playground
          </h1>
          <p className="font-subheading text-sm text-muted-foreground">
            Real-time community lounge for MANIT MCA students and alumni.
          </p>
        </div>

        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold",
            wsStatus === "connected"
              ? "border-border bg-card text-foreground"
              : "border-destructive/30 bg-destructive/10 text-destructive"
          )}
        >
          {wsStatus === "connected" ? (
            <Wifi className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          ) : (
            <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span>{wsStatus === "connected" ? "Live" : wsStatus === "connecting" ? "Connecting..." : "Offline"}</span>
        </span>
      </div>

      {(error || wsError) && (
        <div
          role="alert"
          className="mb-3 flex items-center justify-between gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-2.5 text-sm text-destructive"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error || wsError}</span>
          </span>
          <button
            type="button"
            onClick={() => {
              setError("");
              clearError();
            }}
            className="text-xs font-semibold underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="flex flex-1 flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
          {page < totalPages && (
            <div className="flex justify-center">
              <Button type="button" variant="outline" size="sm" disabled={loadingOlder} onClick={() => void loadOlder()}>
                <History className="h-3.5 w-3.5" aria-hidden="true" />
                {loadingOlder ? "Loading..." : "Load older messages"}
              </Button>
            </div>
          )}

          {loading ? (
            <p className="py-8 text-center font-subheading text-sm text-muted-foreground">Loading messages...</p>
          ) : messages.length === 0 ? (
            <p className="py-12 text-center font-subheading text-sm text-muted-foreground">
              No messages yet. Say hello to the MANIT MCA community!
            </p>
          ) : (
            messages.map((msg) => {
              const isOwn = msg.sender.id === currentUser.id;
              return (
                <article
                  key={msg.id}
                  className={cn("flex items-start gap-3", isOwn && "flex-row-reverse")}
                >
                  <button
                    type="button"
                    aria-label={`View profile of ${msg.sender.name}`}
                    onClick={() => setInspectedAuthor(toInitialProfile(msg.sender))}
                    className="shrink-0 rounded-full cursor-pointer"
                  >
                    <UserAvatar
                      name={msg.sender.name}
                      avatarUrl={msg.sender.avatarUrl}
                      isAnonymous={msg.sender.isAnonymous}
                      size="sm"
                    />
                  </button>

                  <div className={cn("group flex max-w-[82%] flex-col gap-1 sm:max-w-[70%]", isOwn && "items-end")}>
                    <div className={cn("flex flex-wrap items-center gap-2", isOwn && "flex-row-reverse")}>
                      <button
                        type="button"
                        onClick={() => setInspectedAuthor(toInitialProfile(msg.sender))}
                        className="text-xs font-bold text-foreground hover:text-primary hover:underline cursor-pointer"
                      >
                        {msg.sender.name}
                      </button>
                      <ManitBadge
                        degree={msg.sender.degree}
                        passoutYear={msg.sender.passoutYear}
                        className="px-2 py-0.5 text-[10px]"
                      />
                      <time dateTime={msg.createdAt} className="text-[11px] text-muted-foreground">
                        {formatTimestamp(msg.createdAt)}
                      </time>
                    </div>

                    <div className={cn("flex items-end gap-1.5", isOwn && "flex-row-reverse")}>
                      <div
                        className={cn(
                          "rounded-2xl px-4 py-2.5 text-sm shadow-2xs",
                          isOwn
                            ? "rounded-tr-sm bg-primary text-primary-foreground"
                            : "rounded-tl-sm border border-border bg-background text-foreground"
                        )}
                      >
                        {msg.replyTo && (
                          <div
                            className={cn(
                              "mb-2 rounded-lg border-l-4 px-2.5 py-1.5 text-xs",
                              isOwn
                                ? "border-[#FFD23F] bg-white/10 text-primary-foreground/90"
                                : "border-primary bg-card text-muted-foreground"
                            )}
                          >
                            <p className="font-bold">
                              {msg.replyTo.sender.name} &bull; {msg.replyTo.sender.degree} &apos;
                              {String(msg.replyTo.sender.passoutYear).slice(-2)}
                            </p>
                            <p className="line-clamp-2">{msg.replyTo.content}</p>
                          </div>
                        )}

                        <LinkifiedText
                          text={msg.content}
                          linkClassName={isOwn ? "text-[#FFD23F]" : "text-primary"}
                        />
                      </div>

                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        aria-label={`Reply to ${msg.sender.name}`}
                        onClick={() => setReplyTo(msg)}
                        className="h-8 w-8 p-0 text-muted-foreground opacity-80 hover:opacity-100"
                      >
                        <Reply className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                </article>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        <MessageComposer
          placeholder={
            currentUser.isAnonymous
              ? "Message Open Playground as Anonymous Alumni..."
              : "Message Open Playground..."
          }
          disabled={wsStatus !== "connected"}
          replyPreview={
            replyTo
              ? {
                  senderName: replyTo.sender.name,
                  content: replyTo.content,
                  onCancel: () => setReplyTo(null),
                }
              : null
          }
          onSend={handleSend}
        />
      </div>

      <ProfileDrawer
        profileId={inspectedAuthor?.id ?? null}
        initialProfile={inspectedAuthor}
        currentUserId={currentUser.id}
        dmStatus={inspectedAuthor ? dmStatusMap[inspectedAuthor.id] ?? "none" : "none"}
        onRequestDM={handleRequestDM}
        onClose={() => setInspectedAuthor(null)}
      />
    </section>
  );
}
