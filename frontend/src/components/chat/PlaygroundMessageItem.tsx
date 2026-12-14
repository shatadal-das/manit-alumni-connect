import { Building2, Reply } from "lucide-react";
import { DeletedMessageContent, DeleteMessageControl } from "@/components/chat/DeleteMessageControl";
import { LinkifiedText } from "@/components/chat/LinkifiedText";
import { ManitBadge } from "@/components/profile/ManitBadge";
import { UserAvatar } from "@/components/profile/UserAvatar";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { PlaygroundMessageView, PublicAuthor } from "@/types/api";

interface PlaygroundMessageItemProps {
  message: PlaygroundMessageView;
  isOwn: boolean;
  isGrouped: boolean;
  isHighlighted?: boolean;
  onInspectAuthor: (author: PublicAuthor) => void;
  onReply: (message: PlaygroundMessageView) => void;
  onDelete: (messageId: string) => Promise<void>;
  onJumpToMessage?: (messageId: string) => void;
}

export function formatTime(iso: string): string {
  return new Intl.DateTimeFormat(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(iso));
}

export function formatFullTimestamp(iso: string): string {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

export function formatDateDivider(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round((startOfDay(now) - startOfDay(date)) / 86_400_000);

  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  return new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short" }).format(date);
}

export function isSameCalendarDay(aIso: string, bIso: string): boolean {
  const a = new Date(aIso);
  const b = new Date(bIso);
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function PlaygroundMessageItem({
  message,
  isOwn,
  isGrouped,
  isHighlighted = false,
  onInspectAuthor,
  onReply,
  onDelete,
  onJumpToMessage,
}: PlaygroundMessageItemProps) {
  const { sender } = message;

  return (
    <article
      id={`msg-${message.id}`}
      className={cn(
        "group flex items-start gap-2.5 rounded-2xl px-1.5 py-0.5 transition-all duration-500",
        isGrouped ? "mt-1" : "mt-3.5",
        isHighlighted && "bg-[#FFD23F]/20 ring-2 ring-[#FFD23F]/60",
        isOwn && "flex-row-reverse"
      )}
    >
      {isGrouped ? (
        <div className="w-8 shrink-0" aria-hidden="true" />
      ) : (
        <button
          type="button"
          aria-label={`View profile of ${sender.name}`}
          onClick={() => onInspectAuthor(sender)}
          className="shrink-0 rounded-full cursor-pointer"
        >
          <UserAvatar
            name={sender.name}
            avatarUrl={sender.avatarUrl}
            isAnonymous={sender.isAnonymous}
            size="sm"
          />
        </button>
      )}

      <div className={cn("flex max-w-[82%] flex-col gap-1 sm:max-w-[70%]", isOwn && "items-end")}>
        {!isGrouped && (
          <div className={cn("flex items-center gap-1.5 px-1", isOwn && "flex-row-reverse")}>
            <button
              type="button"
              onClick={() => onInspectAuthor(sender)}
              className="font-heading text-xs font-semibold text-foreground hover:text-primary hover:underline cursor-pointer"
            >
              {sender.name}
            </button>
            {sender.passoutYear && (
              <ManitBadge degree={sender.degree} passoutYear={sender.passoutYear} compact />
            )}
            {!sender.isAnonymous && sender.currentCompany && (
              <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                <Building2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>{sender.currentCompany}</span>
              </span>
            )}
          </div>
        )}

        <div className={cn("flex items-center gap-1.5", isOwn && "flex-row-reverse")}>
          <div
            className={cn(
              "w-fit rounded-2xl px-3 py-1.5 text-sm shadow-2xs",
              !isGrouped && (isOwn ? "rounded-tr-xs" : "rounded-tl-xs"),
              message.isDeleted
                ? "border border-[#1F271B]/10 bg-[#F3FCF0]/70 text-muted-foreground"
                : isOwn
                  ? "bg-primary text-primary-foreground"
                  : "border border-border bg-background text-foreground"
            )}
          >
            {!message.isDeleted && message.replyTo && (
              message.replyTo.isDeleted ? (
                <div
                  className={cn(
                    "mb-1.5 rounded-lg border-l-4 px-2.5 py-1 text-left text-xs",
                    isOwn
                      ? "border-[#FFD23F]/60 bg-white/10 text-primary-foreground/75"
                      : "border-border bg-card text-muted-foreground"
                  )}
                >
                  <p className="font-bold">
                    {message.replyTo.sender.name}
                    {message.replyTo.sender.passoutYear
                      ? ` • MCA '${String(message.replyTo.sender.passoutYear).slice(-2)}`
                      : ""}
                  </p>
                  <p className="italic opacity-80">Original message was deleted</p>
                </div>
              ) : (
                <button
                  type="button"
                  aria-label={`Jump to message from ${message.replyTo.sender.name}`}
                  onClick={() => onJumpToMessage?.(message.replyTo!.id)}
                  className={cn(
                    "mb-1.5 block w-full cursor-pointer rounded-lg border-l-4 px-2.5 py-1 text-left text-xs transition-opacity hover:opacity-85",
                    isOwn
                      ? "border-[#FFD23F] bg-white/10 text-primary-foreground/90"
                      : "border-primary bg-card text-muted-foreground"
                  )}
                >
                  <p className="font-bold">
                    {message.replyTo.sender.name}
                    {message.replyTo.sender.passoutYear
                      ? ` • MCA '${String(message.replyTo.sender.passoutYear).slice(-2)}`
                      : ""}
                  </p>
                  <p className="line-clamp-2">{message.replyTo.content}</p>
                </button>
              )
            )}

            <div className="flex flex-wrap items-end gap-x-2 gap-y-0.5 leading-relaxed">
              {message.isDeleted ? (
                <DeletedMessageContent />
              ) : (
                <LinkifiedText
                  text={message.content}
                  linkClassName={isOwn ? "text-[#FFD23F]" : "text-primary"}
                />
              )}
              <time
                dateTime={message.createdAt}
                title={formatFullTimestamp(message.createdAt)}
                className="ml-auto shrink-0 pb-0.5 text-[10px] leading-none opacity-65 tabular-nums"
              >
                {formatTime(message.createdAt)}
              </time>
            </div>
          </div>

          {!message.isDeleted && (
            <div className={cn("flex items-center gap-0.5 self-center", isOwn && "flex-row-reverse")}>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-label={`Reply to ${sender.name}`}
                onClick={() => onReply(message)}
                className="h-7 w-7 min-h-0 rounded-full p-0 text-muted-foreground opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
              >
                <Reply className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
              {isOwn && <DeleteMessageControl onConfirm={() => onDelete(message.id)} />}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
