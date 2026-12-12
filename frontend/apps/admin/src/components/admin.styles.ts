// Shared Tailwind class tokens for the admin app (language switcher + the
// "in development" placeholder pages). Page-specific tokens are co-located with
// their own *.styles.ts file.
export const adminStyles = {
  // LanguageSwitcher
  langWrap: "inline-flex items-center gap-0.5 rounded-full bg-slate-100 p-0.5 ring-1 ring-slate-200/80",
  langBtnBase: "px-2.5 py-1 text-xs font-bold rounded-full transition-all cursor-pointer",
  langBtnActive: "bg-primary-500 text-white shadow-xs",
  langBtnIdle: "text-slate-600 hover:text-navy",

  // Placeholder pages
  page: "space-y-5",
  pageTitle: "text-2xl font-extrabold tracking-tight text-navy",
  devCard: "bg-white rounded-2xl border border-slate-200/80 p-12 text-center shadow-xs",
  devIcon: "h-16 w-16 text-slate-300 mx-auto mb-4",
  devText: "text-muted",
} as const;
