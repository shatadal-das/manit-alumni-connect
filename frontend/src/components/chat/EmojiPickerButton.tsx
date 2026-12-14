import { useEffect, useRef, useState } from "react";
import { Flame, Hand, Laptop, Smile, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const EMOJI_CATEGORIES = [
  {
    id: "faces",
    label: "Faces",
    icon: Smile,
    items: ["😀", "😄", "😁", "😅", "😂", "😊", "😉", "😍", "🤔", "😎", "🥳", "🙏", "🤩", "🙌", "😮", "😢"],
  },
  {
    id: "gestures",
    label: "Gestures",
    icon: Hand,
    items: ["👍", "👎", "👏", "🤝", "✌️", "🤞", "💪", "👋", "🫶", "🫡", "☝️", "👌"],
  },
  {
    id: "celebrate",
    label: "Vibes",
    icon: Sparkles,
    items: ["🔥", "✨", "🎉", "🚀", "💯", "❤️", "💛", "💜", "⭐", "🏆", "🎯", "⚡"],
  },
  {
    id: "tech",
    label: "Tech",
    icon: Laptop,
    items: ["💻", "🖥️", "🧑‍💻", "📚", "🎓", "📝", "☕", "📌", "🔗", "🛠️", "📈", "🏢"],
  },
] as const;

interface EmojiPickerButtonProps {
  onSelect: (emoji: string) => void;
  disabled?: boolean;
}

export function EmojiPickerButton({ onSelect, disabled }: EmojiPickerButtonProps) {
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<(typeof EMOJI_CATEGORIES)[number]["id"]>("faces");
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };

    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [open]);

  const currentCategory = EMOJI_CATEGORIES.find((c) => c.id === activeTab) ?? EMOJI_CATEGORIES[0];

  return (
    <div ref={containerRef} className="relative">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={disabled}
        aria-expanded={open}
        aria-label="Open emoji picker"
        onClick={() => setOpen((v) => !v)}
        className="flex h-9 w-9 min-h-0 shrink-0 items-center justify-center rounded-xl p-0"
      >
        <Smile className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
      </Button>

      {open && (
        <div
          role="region"
          aria-label="Emoji picker"
          className="absolute bottom-13 left-0 z-30 w-64 rounded-xl border border-border bg-card p-2.5 shadow-xl"
        >
          <div className="mb-2 flex items-center gap-1 border-b border-border pb-2">
            {EMOJI_CATEGORIES.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                aria-label={label}
                onClick={() => setActiveTab(id)}
                className={cn(
                  "flex h-8 flex-1 items-center justify-center rounded-md transition-colors cursor-pointer",
                  activeTab === id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"
                )}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
              </button>
            ))}
          </div>

          <div className="grid grid-cols-6 gap-1">
            {currentCategory.items.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => {
                  onSelect(emoji);
                  setOpen(false);
                }}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-lg hover:bg-muted cursor-pointer"
              >
                {emoji}
              </button>
            ))}
          </div>
          <div className="mt-1.5 flex items-center gap-1 px-1 text-[11px] text-muted-foreground">
            <Flame className="h-3 w-3 text-secondary-foreground" aria-hidden="true" />
            <span>{currentCategory.label}</span>
          </div>
        </div>
      )}
    </div>
  );
}
