import * as React from "react";
import { cn } from "@/lib/utils";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type = "text", label, error, helperText, id, ...props }, ref) => {
    const generatedId = React.useId();
    const inputId = id || generatedId;

    return (
      <div className="w-full space-y-1.5 text-left">
        {label && (
          <label
            htmlFor={inputId}
            className="block text-xs font-semibold tracking-tight text-slate-700 dark:text-slate-300"
          >
            {label}
          </label>
        )}
        <input
          id={inputId}
          type={type}
          ref={ref}
          className={cn(
            "flex h-11 w-full rounded-[14px] border border-[#4D8DBA]/30 bg-white/90 px-3.5 py-2 text-sm text-slate-900 backdrop-blur-sm transition placeholder:text-slate-400 focus:border-[#086288] focus:outline-none focus:ring-2 focus:ring-[#97D7FF]/50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#97D7FF]/20 dark:bg-[#051F2E]/90 dark:text-white dark:placeholder:text-slate-400 dark:focus:border-[#97D7FF]",
            error && "border-danger-500 focus:border-danger-500 focus:ring-danger-500/25",
            className
          )}
          {...props}
        />
        {error ? (
          <p className="text-xs font-medium text-danger-500">{error}</p>
        ) : helperText ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">{helperText}</p>
        ) : null}
      </div>
    );
  }
);
Input.displayName = "Input";
