import { useEffect, useId, useRef, useState } from "react";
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

  function resizeTextarea(el: HTMLTextAreaElement | null) {
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 128)}px`;
  }

  useEffect(() => {
    resizeTextarea(textareaRef.current);
  }, [text]);

  function submitCurrent() {
    const trimmed = text.trim();
    if (!trimmed || disabled) return;
    onSend(trimmed);
    setText("");
    requestAnimationFrame(() => {
      resizeTextarea(textareaRef.current);
      textareaRef.current?.focus();
    });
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
      resizeTextarea(el);
    });
  }

  return (
    <form onSubmit={handleSubmit} className="border-t border-[#1F271B]/8 bg-white p-3 sm:p-4">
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
            className="h-7 w-7 min-h-0 p-0"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        </div>
      )}

      <div className="flex items-end gap-2 rounded-2xl border border-[#1F271B]/12 bg-[#F3FCF0]/70 p-1.5 transition-colors focus-within:border-[#1F1463]/40 focus-within:bg-white">
        <EmojiPickerButton onSelect={insertEmoji} disabled={disabled} />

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
          onChange={(e) => {
            setText(e.target.value);
            resizeTextarea(e.currentTarget);
          }}
          className="min-h-9 max-h-32 flex-1 resize-none overflow-y-auto bg-transparent px-1 py-2 text-sm leading-5 text-foreground placeholder:text-muted-foreground/75 outline-none focus-visible:outline-none"
        />

        <Button
          type="submit"
          size="sm"
          disabled={disabled || text.trim().length === 0}
          aria-label="Send message"
          className="flex h-9 w-9 min-h-0 shrink-0 items-center justify-center rounded-xl p-0"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>
    </form>
  );
}
