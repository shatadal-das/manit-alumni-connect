import { useState } from "react";
import { Ban, Check, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface DeleteMessageControlProps {
  onConfirm: () => Promise<void> | void;
}

export function DeleteMessageControl({ onConfirm }: DeleteMessageControlProps) {
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function handleConfirm() {
    if (deleting) return;
    setDeleting(true);
    try {
      await onConfirm();
    } finally {
      setDeleting(false);
      setConfirming(false);
    }
  }

  if (confirming) {
    return (
      <div className="inline-flex items-center gap-1 rounded-full border border-[#EE4266]/30 bg-white px-2 py-0.5 text-[11px] shadow-2xs">
        <span className="font-semibold text-[#EE4266]">Delete?</span>
        <button
          type="button"
          disabled={deleting}
          aria-label="Confirm delete message"
          onClick={() => void handleConfirm()}
          className="flex h-5 w-5 items-center justify-center rounded-full bg-[#EE4266] text-white hover:bg-[#EE4266]/90 disabled:opacity-50 cursor-pointer"
        >
          <Check className="h-3 w-3" aria-hidden="true" />
        </button>
        <button
          type="button"
          disabled={deleting}
          aria-label="Cancel delete message"
          onClick={() => setConfirming(false)}
          className="flex h-5 w-5 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
        >
          <X className="h-3 w-3" aria-hidden="true" />
        </button>
      </div>
    );
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      aria-label="Delete message"
      onClick={() => setConfirming(true)}
      className={cn(
        "h-7 w-7 min-h-0 rounded-full p-0 text-muted-foreground transition-all hover:text-[#EE4266]",
        "opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
      )}
    >
      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
    </Button>
  );
}

export function DeletedMessageContent() {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs italic text-muted-foreground">
      <Ban className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>This message was deleted</span>
    </span>
  );
}
