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
        "bg-gradient-to-b from-primary-500 to-primary-600 text-white shadow-md shadow-primary-600/25 ring-1 ring-inset ring-white/20 hover:from-primary-400 hover:to-primary-600 hover:shadow-glow",
      accent:
        "bg-gradient-to-b from-accent-500 to-accent-600 text-white shadow-md shadow-accent-600/25 ring-1 ring-inset ring-white/20 hover:from-accent-400 hover:to-accent-600 hover:shadow-emerald-glow",
      outline:
        "border border-slate-200/90 bg-white/80 text-slate-800 backdrop-blur-md hover:border-slate-300 hover:bg-white dark:border-white/[0.12] dark:bg-white/[0.04] dark:text-slate-100 dark:hover:border-white/25 dark:hover:bg-white/[0.08]",
      ghost:
        "bg-transparent text-slate-700 hover:bg-slate-200/60 dark:text-slate-300 dark:hover:bg-white/[0.07]",
      danger:
        "bg-gradient-to-b from-danger-500 to-danger-600 text-white shadow-md shadow-danger-600/25 ring-1 ring-inset ring-white/20 hover:from-danger-400 hover:to-danger-600",
      subtle:
        "bg-primary-500/12 text-primary-700 ring-1 ring-inset ring-primary-500/20 hover:bg-primary-500/20 dark:bg-primary-500/15 dark:text-primary-300",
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
