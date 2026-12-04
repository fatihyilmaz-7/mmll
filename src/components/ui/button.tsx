import * as React from "react";
import { cn } from "@/lib/utils";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "accent" | "outline" | "ghost" | "danger" | "subtle";
  size?: "sm" | "md" | "lg" | "icon";
  isLoading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = "primary",
      size = "md",
      isLoading = false,
      disabled,
      children,
      ...props
    },
    ref
  ) => {
    const baseStyles =
      "inline-flex items-center justify-center font-semibold tracking-tight transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-400 disabled:pointer-events-none disabled:opacity-50 select-none active:scale-[0.97]";

    const variants = {
      primary:
        "bg-gradient-to-b from-[#0A75A3] to-[#086288] text-white shadow-md shadow-[#086288]/30 ring-1 ring-inset ring-[#97D7FF]/30 hover:from-[#0B83B5] hover:to-[#064E6D] hover:shadow-glow",
      accent:
        "bg-gradient-to-b from-[#4D8DBA] to-[#086288] text-white shadow-md shadow-[#4D8DBA]/30 ring-1 ring-inset ring-[#97D7FF]/35 hover:from-[#5D9CC7] hover:to-[#086288] hover:shadow-emerald-glow",
      outline:
        "border border-[#4D8DBA]/35 bg-white/85 text-[#086288] backdrop-blur-md hover:border-[#086288]/50 hover:bg-[#97D7FF]/15 dark:border-[#97D7FF]/20 dark:bg-[#051F2E]/75 dark:text-[#97D7FF] dark:hover:border-[#97D7FF]/40 dark:hover:bg-[#086288]/35",
      ghost:
        "bg-transparent text-slate-700 hover:bg-[#97D7FF]/20 dark:text-[#B9DCF2] dark:hover:bg-[#086288]/30",
      danger:
        "bg-gradient-to-b from-danger-500 to-danger-600 text-white shadow-md shadow-danger-600/25 ring-1 ring-inset ring-white/20 hover:from-danger-400 hover:to-danger-600",
      subtle:
        "bg-[#97D7FF]/25 text-[#086288] ring-1 ring-inset ring-[#4D8DBA]/30 hover:bg-[#97D7FF]/40 dark:bg-[#086288]/40 dark:text-[#FFEFC4] dark:ring-[#97D7FF]/25",
    };

    const sizes = {
      sm: "h-9 px-3.5 text-xs rounded-xl min-w-[36px]",
      md: "h-11 px-4 text-sm rounded-[14px] min-h-[44px]",
      lg: "h-12 px-6 text-sm rounded-2xl min-h-[48px]",
      icon: "h-11 w-11 rounded-[14px] min-h-[44px] min-w-[44px]",
    };

    return (
      <button
        ref={ref}
        disabled={disabled || isLoading}
        className={cn(baseStyles, variants[variant], sizes[size], className)}
        {...props}
      >
        {isLoading ? (
          <span className="flex items-center gap-2">
            <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
              />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
            </svg>
            <span>Yükleniyor...</span>
          </span>
        ) : (
          children
        )}
      </button>
    );
  }
);
Button.displayName = "Button";
