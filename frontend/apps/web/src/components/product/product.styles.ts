// Co-located Tailwind class tokens for the product card / grid components.
// Conditional/stateful classes (stock, added-to-cart) stay inline with `cn()`.

export const productStyles = {
  // Card
  card: "group flex h-full flex-col bg-white rounded-2xl border border-[#E2E8F0] overflow-hidden shadow-[0_2px_10px_-2px_rgba(15,23,42,0.07)] hover:shadow-[0_14px_30px_-8px_rgba(15,23,42,0.16)] hover:border-primary-400 hover:-translate-y-1 transition-all duration-300",
  imageWrap: "relative aspect-[4/3] bg-[#E5E8EC] border-b border-slate-200/80 overflow-hidden",
  badgeTopLeft: "absolute top-3 left-3 z-10 flex flex-wrap gap-1.5",
  body: "flex flex-1 flex-col p-4",
  category: "text-[11px] font-semibold uppercase tracking-wider text-primary-600",
  title: "text-sm font-bold leading-5 text-navy line-clamp-2 h-10 mb-2.5 group-hover:text-primary-600 transition-colors",
  priceFooter: "mt-auto pt-3 border-t border-slate-100 flex items-end justify-between gap-2 min-h-[58px]",

  // Parts
  imagePlaceholder: "w-full h-full flex items-center justify-center bg-gradient-to-br from-primary-50 to-slate-100",
  outOfStockBadge: "bg-slate-900/90 text-white text-[11px] font-semibold px-2.5 py-0.5 rounded-full backdrop-blur-xs",
  starsRow: "flex items-center gap-1",
  starCount: "text-xs text-muted",
  price: "text-base font-extrabold tracking-tight text-primary-600",
} as const;
