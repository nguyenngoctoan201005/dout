"use client";

import React from "react";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";
import { useToastStore, type ToastType } from "@ecommerce/lib/store";
import { cn } from "@ecommerce/lib/utils";

const STYLES: Record<ToastType, { border: string; icon: React.ReactNode; iconBg: string }> = {
  success: {
    border: "border-emerald-200 bg-white/95 text-slate-900",
    iconBg: "bg-emerald-50 text-emerald-600",
    icon: <CheckCircle2 className="h-4 w-4" />,
  },
  error: {
    border: "border-red-200 bg-white/95 text-slate-900",
    iconBg: "bg-red-50 text-red-600",
    icon: <AlertCircle className="h-4 w-4" />,
  },
  info: {
    border: "border-primary-200 bg-white/95 text-slate-900",
    iconBg: "bg-primary-50 text-primary-600",
    icon: <Info className="h-4 w-4" />,
  },
};

export function Toaster() {
  const toasts = useToastStore((s) => s.toasts);
  const dismiss = useToastStore((s) => s.dismiss);

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="pointer-events-none fixed right-4 top-20 z-[100] flex w-full max-w-sm flex-col gap-2.5 sm:right-6"
    >
      {toasts.map((item) => {
        const style = STYLES[item.type];
        return (
          <div
            key={item.id}
            role="status"
            className={cn(
              "pointer-events-auto flex items-start gap-3 rounded-2xl border p-3.5 shadow-lg shadow-slate-900/10 backdrop-blur-md transition-all animate-in fade-in slide-in-from-right-4",
              style.border
            )}
          >
            <span className={cn("mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl", style.iconBg)}>
              {style.icon}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-slate-900 leading-snug">{item.title}</p>
              {item.description && (
                <p className="mt-0.5 text-xs text-slate-600 leading-relaxed">{item.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismiss(item.id)}
              aria-label="Dismiss notification"
              className="shrink-0 rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
