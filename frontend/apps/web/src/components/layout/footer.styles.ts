export const footerStyles = {
  root: "mt-auto relative overflow-hidden border-t border-slate-200/80 bg-white text-navy",
  inner: "mx-auto max-w-7xl px-4",
  sections: "grid gap-8 py-12 sm:grid-cols-2 lg:grid-cols-[1.5fr_1.3fr_0.9fr_1.1fr]",
  brand: "mb-3 text-xl font-extrabold tracking-tight text-navy",
  heading: "mb-3 text-xs font-bold uppercase tracking-wider text-primary-700",
  description: "max-w-md text-sm leading-relaxed text-slate-600",
  links: "space-y-2.5 text-sm",
  link: "text-slate-700 transition-colors hover:text-primary-600 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary-400",
  copyright: "flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 py-5 text-xs text-slate-600",
} as const;
