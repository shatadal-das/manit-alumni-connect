import { EyeOff, UserRound } from "lucide-react";
import { cn } from "@/lib/utils";

interface UserAvatarProps {
  name: string;
  avatarUrl: string | null;
  isAnonymous: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const sizeMap = {
  sm: "h-10 w-10",
  md: "h-12 w-12",
  lg: "h-16 w-16",
};

const iconSizeMap = {
  sm: "h-4 w-4",
  md: "h-5 w-5",
  lg: "h-7 w-7",
};

export function UserAvatar({ name, avatarUrl, isAnonymous, size = "md", className }: UserAvatarProps) {
  if (isAnonymous) {
    return (
      <span
        className={cn(
          "flex shrink-0 items-center justify-center rounded-full border border-primary/25 bg-primary/10 text-primary",
          sizeMap[size],
          className
        )}
        aria-hidden="true"
      >
        <EyeOff className={iconSizeMap[size]} />
      </span>
    );
  }

  if (avatarUrl) {
    return (
      <img
        src={avatarUrl}
        alt={`${name} avatar`}
        className={cn("shrink-0 rounded-full border border-border object-cover", sizeMap[size], className)}
      />
    );
  }

  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full border border-border bg-muted text-foreground/75",
        sizeMap[size],
        className
      )}
      aria-hidden="true"
    >
      <UserRound className={iconSizeMap[size]} />
    </span>
  );
}
