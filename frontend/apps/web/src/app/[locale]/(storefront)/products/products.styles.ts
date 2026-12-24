// Co-located Tailwind class tokens for the products list route.
export const productsStyles = {
  page: "max-w-7xl mx-auto px-4 py-10",
  header: "flex flex-wrap items-center justify-between gap-4 mb-6",
  title: "text-2xl font-extrabold tracking-tight text-navy",
  toolbar: "flex items-center gap-3",
  body: "flex items-start gap-6",
  main: "flex-1 min-w-0",
  grid: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5",
  skeletonCard: "bg-white rounded-2xl border border-slate-200/80 overflow-hidden animate-pulse",
  skeletonImage: "aspect-[4/3] bg-slate-200/80",
  skeletonBody: "p-4 space-y-2.5",
  fallback: "max-w-7xl mx-auto px-4 py-10 text-center text-muted",
} as const;
