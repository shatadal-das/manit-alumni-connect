import { GraduationCap } from "lucide-react";
import { cn } from "@/lib/utils";

interface ManitBadgeProps {
  degree?: string;
  passoutYear: number;
  className?: string;
}

export function ManitBadge({ degree = "MANIT MCA", passoutYear, className }: ManitBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full bg-[#FFD23F] px-3 py-1 text-xs font-bold tracking-tight text-[#1F271B]",
        className
      )}
    >
      <GraduationCap className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>
        {degree} &bull; {passoutYear}
      </span>
    </span>
  );
}
