"use client";

import { cn } from "@ecommerce/lib/utils";
import { ButtonHTMLAttributes, forwardRef } from "react";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", loading, disabled, children, ...props }, ref) => {
    const base =
      "inline-flex items-center justify-center gap-2 font-semibold rounded-xl transition-all duration-200 active:scale-[0.98] focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer";

    const variants = {
      primary: "bg-gradient-to-r from-sky-500 to-blue-600 text-white shadow-sm shadow-sky-500/25 hover:from-sky-600 hover:to-blue-700 hover:shadow-md hover:shadow-sky-500/30 focus:ring-primary-500",
      secondary: "bg-slate-100 text-navy border border-slate-200 hover:bg-slate-200/80 focus:ring-slate-400",
      outline: "border border-slate-300 bg-white text-slate-800 hover:border-primary-400 hover:bg-primary-50/70 hover:text-primary-700 focus:ring-primary-500",
      ghost: "text-slate-700 hover:bg-slate-100 hover:text-navy focus:ring-slate-300",
      danger: "bg-status-danger text-white shadow-sm hover:bg-rose-700 focus:ring-status-danger",
    };

    const sizes = {
      sm: "px-3 py-1.5 text-sm",
      md: "px-4 py-2 text-sm",
      lg: "px-6 py-3 text-base",
    };

    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        className={cn(base, variants[variant], sizes[size], className)}
        {...props}
      >
        {loading && (
          <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
          </svg>
        )}
        {children}
      </button>
    );
  }
);

Button.displayName = "Button";
