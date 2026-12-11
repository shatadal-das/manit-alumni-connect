import { useId, useRef, useState } from "react";
import { Reply, Send, X } from "lucide-react";
import { EmojiPickerButton } from "@/components/chat/EmojiPickerButton";
import { Button } from "@/components/ui/button";

export interface ReplyPreview {
  senderName: string;
  content: string;
  onCancel: () => void;
}

interface MessageComposerProps {
  placeholder: string;
  disabled?: boolean;
  replyPreview?: ReplyPreview | null;
  onSend: (content: string) => void;
}

export function MessageComposer({ placeholder, disabled, replyPreview, onSend }: MessageComposerProps) {
  const inputId = useId();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState("");

  function submitCurrent() {
    const trimmed = text.trim();
    if (!trimmed || disabled) return;
    onSend(trimmed);
    setText("");
    textareaRef.current?.focus();
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    submitCurrent();
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (e.nativeEvent.isComposing || e.keyCode === 229) return;
      submitCurrent();
    }
  }

  function insertEmoji(emoji: string) {
    const el = textareaRef.current;
    if (!el) {
      setText((prev) => prev + emoji);
      return;
    }
    const start = el.selectionStart ?? text.length;
    const end = el.selectionEnd ?? text.length;
    const next = text.slice(0, start) + emoji + text.slice(end);
    setText(next);
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + emoji.length;
      el.setSelectionRange(pos, pos);
    });
  }

  return (
    <form onSubmit={handleSubmit} className="border-t border-border bg-card p-3 sm:p-4">
      {replyPreview && (
        <div className="mb-2.5 flex items-center justify-between gap-3 rounded-xl border border-primary/20 bg-primary/5 px-3 py-2 text-xs">
          <div className="flex min-w-0 items-center gap-2">
            <Reply className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
            <div className="min-w-0">
              <p className="font-bold text-primary">Replying to {replyPreview.senderName}</p>
              <p className="truncate text-muted-foreground">{replyPreview.content}</p>
            </div>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label="Cancel reply"
            onClick={replyPreview.onCancel}
            className="h-7 w-7 p-0"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        </div>
      )}

      <div className="flex items-end gap-2">
        <EmojiPickerButton onSelect={insertEmoji} disabled={disabled} />

        <div className="flex-1">
          <label htmlFor={inputId} className="visually-hidden">
            {placeholder}
          </label>
          <textarea
            ref={textareaRef}
            id={inputId}
            rows={1}
            value={text}
            disabled={disabled}
            placeholder={placeholder}
            onKeyDown={handleKeyDown}
            onChange={(e) => setText(e.target.value)}
            className="max-h-32 min-h-11 w-full resize-none rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/75"
          />
        </div>

        <Button type="submit" size="icon" disabled={disabled || text.trim().length === 0} aria-label="Send message">
          <Send className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>
    </form>
  );
}
