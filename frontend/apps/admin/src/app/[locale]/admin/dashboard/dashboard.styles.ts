// Co-located Tailwind class tokens for the admin dashboard.
// Dynamic per-stat colors and up/down/stock states stay inline.
export const dashboardStyles = {
  root: "space-y-6",
  title: "text-2xl font-extrabold tracking-tight text-navy",
  subtitle: "text-muted text-sm mt-1",
  panelsGrid: "grid grid-cols-1 xl:grid-cols-2 gap-6",

  // Stats
  statsGrid: "grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4",
  statCard: "bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs hover:shadow-md transition-shadow",
  statHead: "flex items-center justify-between mb-3",
  statValue: "text-2xl font-extrabold tracking-tight text-navy",
  statLabel: "text-sm text-muted mt-0.5",

  // Panels
  panel: "bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs",
  panelHead: "flex items-center justify-between mb-4 pb-3 border-b border-slate-100",
  panelTitle: "font-bold text-navy",
  panelLink: "text-xs font-semibold text-primary-600 hover:text-primary-700",
  panelEmpty: "text-center py-8 text-muted text-sm",
  panelList: "space-y-2",
  row: "flex items-center gap-3 p-3 rounded-xl hover:bg-slate-50 transition-colors",
  rowInfo: "flex-1 min-w-0",
  rowTitle: "text-sm font-semibold text-navy truncate",
  rowMeta: "text-xs text-muted flex items-center gap-1",
  rowPrice: "text-sm font-bold text-primary-600",
  orderIcon: "w-9 h-9 bg-primary-50 text-primary-600 rounded-xl flex items-center justify-center flex-shrink-0",
  productIcon: "w-10 h-10 bg-slate-100 rounded-xl flex items-center justify-center flex-shrink-0 overflow-hidden",
} as const;
