import * as React from "react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, type, ...props }, ref) => (
    <input
      type={type}
      ref={ref}
      className={cn(
        "flex min-h-12 w-full rounded-lg border border-input bg-card px-3.5 py-2.5 text-foreground placeholder:text-muted-foreground/75 transition-colors aria-[invalid=true]:border-destructive",
        className
      )}
      {...props}
    />
  )
);
Input.displayName = "Input";
