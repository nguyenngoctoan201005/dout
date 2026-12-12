import { cn } from "@ecommerce/lib/utils";

interface BadgeProps {
  children: React.ReactNode;
  variant?: "default" | "success" | "warning" | "danger" | "info";
  className?: string;
}

export function Badge({ children, variant = "default", className }: BadgeProps) {
  const variants = {
    default: "bg-slate-100 text-slate-700 ring-1 ring-inset ring-slate-200/80",
    success: "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20",
    warning: "bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-600/20",
    danger: "bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-600/20",
    info: "bg-primary-50 text-primary-700 ring-1 ring-inset ring-primary-600/20",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold tracking-tight",
        variants[variant],
        className
      )}
    >
      {children}
    </span>
  );
}
