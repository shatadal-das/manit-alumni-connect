import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold",
  {
    variants: {
      variant: {
        gold: "bg-secondary text-secondary-foreground",
        indigo: "bg-primary text-primary-foreground",
        crimson: "bg-destructive text-destructive-foreground",
        outline: "border border-border bg-card text-foreground",
      },
    },
    defaultVariants: {
      variant: "gold",
    },
  }
);

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
