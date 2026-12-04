import * as React from "react";
import { cn } from "@/lib/utils";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: "default" | "live" | "success" | "warning" | "danger" | "outline";
}

export function Badge({ className, variant = "default", children, ...props }: BadgeProps) {
  const variants = {
    default:
      "bg-[#97D7FF]/30 text-[#086288] ring-1 ring-inset ring-[#4D8DBA]/30 dark:bg-[#086288]/55 dark:text-[#97D7FF] dark:ring-[#97D7FF]/30",
    live:
      "bg-rose-500/15 text-rose-600 ring-1 ring-inset ring-rose-500/30 dark:text-rose-300 font-bold",
    success:
      "bg-[#4D8DBA]/18 text-[#086288] ring-1 ring-inset ring-[#4D8DBA]/35 dark:bg-[#4D8DBA]/30 dark:text-[#FFEFC4] dark:ring-[#97D7FF]/25",
    warning:
      "bg-[#FFEFC4] text-[#4A3408] ring-1 ring-inset ring-[#E0AE42]/40 dark:bg-[#FFEFC4]/18 dark:text-[#FFEFC4] dark:ring-[#FFEFC4]/30",
    danger:
      "bg-rose-500/12 text-rose-700 ring-1 ring-inset ring-rose-500/25 dark:bg-rose-500/15 dark:text-rose-300",
    outline:
      "border border-[#4D8DBA]/35 text-[#086288] dark:border-[#97D7FF]/25 dark:text-[#97D7FF]",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-wide select-none",
        variants[variant],
        className
      )}
      {...props}
    >
      {variant === "live" && (
        <span className="relative flex h-1.5 w-1.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-80" />
          <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-rose-500" />
        </span>
      )}
      {children}
    </span>
  );
}
