// Co-located Tailwind class tokens for the header category dropdown.
export const categoryMenuStyles = {
  root: "relative hidden lg:block",
  trigger: "flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-100/90 text-navy font-semibold text-sm ring-1 ring-slate-200/80 hover:bg-primary-50 hover:text-primary-700 hover:ring-primary-200 transition-colors whitespace-nowrap cursor-pointer",
  panel: "absolute left-0 top-full mt-2 w-64 bg-white rounded-2xl shadow-xl shadow-slate-900/10 border border-slate-200/80 py-2 z-50",
  item: "flex items-center gap-3 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-primary-50 hover:text-primary-700 transition-colors group",
  itemEmoji: "text-lg",
  itemLabel: "flex-1",
  itemCaret: "h-4 w-4 text-slate-300 group-hover:text-primary-500",
} as const;
