// Co-located Tailwind class tokens for the product detail route.
export const productDetailStyles = {
  page: "max-w-7xl mx-auto px-4 py-10",
  loadingGrid: "grid grid-cols-1 md:grid-cols-2 gap-10 animate-pulse",
  loadingImage: "aspect-[4/3] bg-slate-200/80 rounded-3xl",
  loadingInfo: "space-y-4",
  errorPage: "max-w-7xl mx-auto px-4 py-16 text-center",
  errorText: "text-lg font-semibold text-slate-700",

  layout: "grid grid-cols-1 md:grid-cols-2 gap-10 items-start",
  descBox: "mt-10 bg-white rounded-2xl border border-slate-200/80 p-6 sm:p-8 shadow-xs",
  descTitle: "text-lg font-extrabold tracking-tight text-navy mb-4",
  descText: "text-slate-600 leading-relaxed",

  // Breadcrumb
  breadcrumb: "flex items-center gap-2 text-sm text-muted mb-6",
  breadcrumbLink: "hover:text-primary-600 transition-colors",
  breadcrumbCurrent: "text-navy font-semibold truncate max-w-[260px]",

  // Gallery
  gallery: "relative aspect-[4/3] bg-gradient-to-b from-white to-slate-100/80 rounded-3xl overflow-hidden border border-slate-200/80 shadow-sm p-6",
  galleryPlaceholder: "w-full h-full flex items-center justify-center bg-gradient-to-br from-primary-50 to-slate-100 rounded-2xl",

  // Info
  infoTopRow: "flex items-center gap-2.5 mb-2.5",
  sku: "text-xs font-mono text-slate-400",
  infoTitle: "text-2xl sm:text-3xl font-extrabold tracking-tight text-navy mb-3",
  ratingRow: "flex items-center gap-2 mb-4",
  ratingStars: "flex items-center",
  ratingText: "text-sm text-slate-600",
  priceBox: "bg-gradient-to-r from-primary-50/90 to-sky-50/70 rounded-2xl border border-primary-100 p-5 mb-5",
  priceValue: "text-3xl font-extrabold tracking-tight text-primary-600 mb-1",
  priceNote: "text-xs font-medium text-slate-600",
  qtyRow: "flex items-center gap-3 mb-5",
  qtyLabel: "text-sm font-semibold text-slate-700",
  actionRow: "flex gap-3 mb-6",
  iconBtn: "p-3 border border-slate-300 bg-white rounded-xl hover:border-primary-400 hover:bg-primary-50/40 transition-colors",
  perks: "space-y-2.5 border-t border-slate-200/80 pt-5",
  perkItem: "flex items-center gap-3 text-sm text-slate-600",
  stockRow: "flex items-center gap-2 mb-5",
} as const;
