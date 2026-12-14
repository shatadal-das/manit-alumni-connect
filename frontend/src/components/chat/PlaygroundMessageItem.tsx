import { Building2, Reply } from "lucide-react";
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
  onInspectAuthor: (author: PublicAuthor) => void;
  onReply: (message: PlaygroundMessageView) => void;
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
  onInspectAuthor,
  onReply,
}: PlaygroundMessageItemProps) {
  const { sender } = message;

  return (
    <article
      className={cn(
        "group flex items-start gap-2.5",
        isGrouped ? "mt-1" : "mt-3.5",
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
              isOwn
                ? "bg-primary text-primary-foreground"
                : "border border-border bg-background text-foreground"
            )}
          >
            {message.replyTo && (
              <div
                className={cn(
                  "mb-1.5 rounded-lg border-l-4 px-2.5 py-1 text-xs",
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
              </div>
            )}

            <div className="flex flex-wrap items-end gap-x-2 gap-y-0.5 leading-relaxed">
              <LinkifiedText
                text={message.content}
                linkClassName={isOwn ? "text-[#FFD23F]" : "text-primary"}
              />
              <time
                dateTime={message.createdAt}
                title={formatFullTimestamp(message.createdAt)}
                className="ml-auto shrink-0 pb-0.5 text-[10px] leading-none opacity-65 tabular-nums"
              >
                {formatTime(message.createdAt)}
              </time>
            </div>
          </div>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label={`Reply to ${sender.name}`}
            onClick={() => onReply(message)}
            className="h-7 w-7 self-center rounded-full p-0 text-muted-foreground opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
          >
            <Reply className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </article>
  );
}
