// Co-located Tailwind class tokens for storefront UI helpers
// (filter sidebar, sort select). Conditional/active classes stay inline via cn().
export const uiStyles = {
  // FilterSidebar
  sidebarBase:
    "w-64 shrink-0 space-y-4 fixed inset-0 z-40 bg-white p-4 overflow-y-auto md:sticky md:inset-auto md:top-28 md:self-start md:z-10 md:bg-transparent md:p-0 md:max-h-[calc(100vh-8rem)] md:overflow-y-auto md:overscroll-contain md:pr-1 [scrollbar-width:thin]",
  sidebarOpen: "block",
  sidebarClosed: "hidden md:block",
  sidebarMobileHead: "flex items-center justify-between md:hidden mb-4",
  sidebarMobileTitle: "font-bold text-navy",
  filterGroup: "bg-white rounded-2xl border border-slate-200/80 p-4 shadow-2xs",
  filterGroupTitle: "text-xs font-bold uppercase tracking-wider text-slate-500 mb-3",
  filterGroupBody: "space-y-1",
  filterBtnBase: "w-full text-left text-sm px-3 py-2 rounded-xl transition-all cursor-pointer",
  filterBtnActive: "bg-primary-50 text-primary-700 font-semibold ring-1 ring-inset ring-primary-600/15",
  filterBtnIdle: "text-slate-700 hover:bg-slate-50 hover:text-navy",

  // SortSelect
  sortSelect: "appearance-none border border-slate-300 rounded-xl px-3.5 py-2 pr-9 text-sm font-medium text-navy bg-white shadow-2xs focus:outline-none focus:ring-2 focus:ring-primary-500/30 focus:border-primary-500",
  sortCaret: "absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none",

  // LanguageSwitcher
  langWrap: "inline-flex items-center gap-0.5",
  langBtnBase: "px-2.5 py-1 text-xs font-bold rounded-full transition-all cursor-pointer",
  langBtnActive: "bg-primary-600 text-white shadow-xs",
  langBtnIdle: "text-muted hover:text-navy",
} as const;
