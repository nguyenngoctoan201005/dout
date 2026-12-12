// Co-located Tailwind class tokens for the product card / grid components.
// Conditional/stateful classes (stock, added-to-cart) stay inline with `cn()`.

export const productStyles = {
  // Card
  card: "group flex h-full flex-col bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-2xs hover:shadow-xl hover:shadow-slate-900/8 hover:border-primary-300/80 hover:-translate-y-1 transition-all duration-300",
  imageWrap: "relative aspect-[4/3] bg-gradient-to-b from-slate-50 to-slate-100/80 overflow-hidden",
  badgeTopLeft: "absolute top-3 left-3 z-10 flex flex-wrap gap-1.5",
  badgeTopRight: "absolute top-3 right-3 z-10 flex flex-col gap-2 opacity-0 group-hover:opacity-100 transition-opacity",
  addToCartSlot: "absolute inset-x-3 bottom-3 z-10 translate-y-2 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 transition-all duration-200",
  body: "flex flex-1 flex-col p-4",
  category: "text-[11px] font-semibold uppercase tracking-wider text-primary-600 mb-1",
  title: "text-sm font-bold text-navy line-clamp-2 mb-2 min-h-10 group-hover:text-primary-600 transition-colors",
  priceFooter: "mt-auto pt-3 border-t border-slate-100 flex items-end justify-between gap-2",

  // Parts
  imagePlaceholder: "w-full h-full flex items-center justify-center bg-gradient-to-br from-primary-50 to-slate-100",
  outOfStockBadge: "bg-slate-900/90 text-white text-[11px] font-semibold px-2.5 py-0.5 rounded-full backdrop-blur-xs",
  wishlistBtn: "w-8 h-8 bg-white/90 backdrop-blur-xs rounded-full flex items-center justify-center shadow-md hover:scale-110 transition-transform",
  starsRow: "flex items-center gap-1",
  starCount: "text-xs text-muted",
  price: "text-base font-extrabold tracking-tight text-primary-600",

  // Grid
  grid: "grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5",
  skeletonCard: "bg-white rounded-2xl border border-slate-200/80 overflow-hidden animate-pulse",
  skeletonImage: "aspect-[4/3] bg-slate-200/80",
  skeletonBody: "p-4 space-y-2.5",
  gridError: "text-center py-12 text-muted",
} as const;
