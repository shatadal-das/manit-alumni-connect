import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, History, WifiOff } from "lucide-react";
import { MessageComposer } from "@/components/chat/MessageComposer";
import {
  formatDateDivider,
  isSameCalendarDay,
  PlaygroundMessageItem,
} from "@/components/chat/PlaygroundMessageItem";
import { ProfileDrawer, type DMStatus } from "@/components/profile/ProfileDrawer";
import { Button } from "@/components/ui/button";
import { ApiError, apiFetch } from "@/lib/api";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";
import { useSocketStore } from "@/stores/socketStore";
import type { DMRequestView, PlaygroundMessageView, PlaygroundPage as PlaygroundPageData, PublicAuthor, PublicProfile } from "@/types/api";

const GROUP_WINDOW_MS = 5 * 60 * 1000;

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
  const markPlaygroundDeleted = useSocketStore((s) => s.markPlaygroundDeleted);
  const sendPlaygroundMessage = useSocketStore((s) => s.sendPlaygroundMessage);
  const dmRequests = useSocketStore((s) => s.dmRequests);
  const upsertDMRequest = useSocketStore((s) => s.upsertDMRequest);

  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [replyTo, setReplyTo] = useState<PlaygroundMessageView | null>(null);
  const [inspectedAuthor, setInspectedAuthor] = useState<PublicProfile | null>(null);
  const [highlightedMessageId, setHighlightedMessageId] = useState<string | null>(null);

  const bottomRef = useRef<HTMLDivElement>(null);
  const lastMsgIdRef = useRef<string | null>(null);
  const highlightTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    document.title = "Open Playground | Manit Connect";
    return () => {
      if (highlightTimeoutRef.current !== null) {
        window.clearTimeout(highlightTimeoutRef.current);
      }
    };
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
    const latestId = messages[messages.length - 1]?.id ?? null;
    if (latestId && latestId !== lastMsgIdRef.current) {
      bottomRef.current?.scrollIntoView({ behavior: lastMsgIdRef.current === null ? "auto" : "smooth" });
    }
    lastMsgIdRef.current = latestId;
  }, [messages]);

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

  function handleJumpToMessage(targetId: string) {
    const el = document.getElementById(`msg-${targetId}`);
    if (!el) {
      setNotice("Original message is earlier in history. Load older messages to view it.");
      return;
    }
    setNotice("");
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    setHighlightedMessageId(targetId);
    if (highlightTimeoutRef.current !== null) {
      window.clearTimeout(highlightTimeoutRef.current);
    }
    highlightTimeoutRef.current = window.setTimeout(() => {
      setHighlightedMessageId(null);
      highlightTimeoutRef.current = null;
    }, 1600);
  }

  async function handleDeleteMessage(messageId: string) {
    try {
      await apiFetch(`/playground/messages/${messageId}`, { method: "DELETE" });
      markPlaygroundDeleted(messageId);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to delete message.");
    }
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
            "inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold",
            wsStatus === "connected"
              ? "border-[#1F271B]/10 bg-white text-foreground shadow-2xs"
              : "border-destructive/30 bg-destructive/10 text-destructive"
          )}
        >
          {wsStatus === "connected" ? (
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" aria-hidden="true" />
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

      {notice && (
        <div
          role="status"
          className="mb-3 flex items-center justify-between gap-2 rounded-xl border border-[#FFD23F] bg-[#FFD23F]/20 px-4 py-2 text-xs font-medium text-[#1F271B]"
        >
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice("")}
            className="font-semibold underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="flex flex-1 flex-col overflow-hidden rounded-2xl border border-[#1F271B]/8 bg-white shadow-[0_1px_3px_rgba(31,39,27,0.04)]">
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          <div className="flex min-h-full flex-col justify-end">
            {page < totalPages && (
              <div className="mb-3 flex justify-center">
                <Button type="button" variant="outline" size="sm" disabled={loadingOlder} onClick={() => void loadOlder()}>
                  <History className="h-3.5 w-3.5" aria-hidden="true" />
                  {loadingOlder ? "Loading..." : "Load older messages"}
                </Button>
              </div>
            )}

            {loading ? (
              <p className="my-auto py-8 text-center text-sm text-muted-foreground">Loading messages...</p>
            ) : messages.length === 0 ? (
              <p className="my-auto py-12 text-center text-sm text-muted-foreground">
                No messages yet. Say hello to the MANIT MCA community!
              </p>
            ) : (
              messages.map((msg, idx) => {
                const prev = idx > 0 ? messages[idx - 1] : undefined;
                const showDateDivider = !prev || !isSameCalendarDay(prev.createdAt, msg.createdAt);
                const isGrouped = Boolean(
                  prev &&
                    prev.sender.id === msg.sender.id &&
                    !showDateDivider &&
                    Math.abs(new Date(msg.createdAt).getTime() - new Date(prev.createdAt).getTime()) <= GROUP_WINDOW_MS
                );

                return (
                  <Fragment key={msg.id}>
                    {showDateDivider && (
                      <div className="my-3 flex justify-center">
                        <span className="rounded-full bg-muted/60 px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                          {formatDateDivider(msg.createdAt)}
                        </span>
                      </div>
                    )}
                    <PlaygroundMessageItem
                      message={msg}
                      isOwn={msg.sender.id === currentUser.id}
                      isGrouped={isGrouped}
                      isHighlighted={highlightedMessageId === msg.id}
                      onInspectAuthor={(author) => setInspectedAuthor(toInitialProfile(author))}
                      onReply={setReplyTo}
                      onDelete={handleDeleteMessage}
                      onJumpToMessage={handleJumpToMessage}
                    />
                  </Fragment>
                );
              })
            )}
            <div ref={bottomRef} />
          </div>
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
