export const footerStyles = {
  root: "mt-auto relative overflow-hidden border-t border-slate-200/80 bg-white text-navy",
  inner: "mx-auto max-w-7xl px-4",
  sections: "grid gap-8 py-12 sm:grid-cols-2 md:grid-cols-[2fr_1fr_1fr]",
  brand: "mb-3 text-xl font-extrabold tracking-tight text-navy",
  heading: "mb-3 text-xs font-bold uppercase tracking-wider text-primary-600",
  description: "max-w-md text-sm leading-relaxed text-slate-600",
  links: "space-y-2.5 text-sm",
  link: "text-slate-600 transition-colors hover:text-primary-600 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary-400",
  copyright: "flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 py-5 text-xs text-slate-500",
} as const;
