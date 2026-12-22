// Co-located Tailwind class tokens for the admin shell (sidebar + topbar).
// Conditional/active classes stay inline with `cn()`.
export const adminLayoutStyles = {
  root: "min-h-screen bg-canvas flex",
  sidebarBase: "fixed inset-y-0 left-0 z-50 w-64 shrink-0 bg-white text-navy flex flex-col border-r border-slate-200/80 shadow-xs transition-transform md:sticky md:top-0 md:h-screen md:translate-x-0",
  sidebarOpen: "translate-x-0",
  sidebarClosed: "-translate-x-full",

  brandBox: "p-5 border-b border-slate-100",
  brand: "flex items-center gap-2.5",
  brandLogo: "w-9 h-9 bg-gradient-to-br from-sky-500 to-blue-600 rounded-xl flex items-center justify-center shadow-md shadow-sky-500/25",
  brandName: "text-navy font-extrabold tracking-tight leading-tight",
  brandSub: "text-primary-600 text-[11px] font-semibold uppercase tracking-wider",

  nav: "flex-1 p-3.5 space-y-1 overflow-y-auto",
  navItemBase: "flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all",
  navItemActive: "bg-sky-50 text-primary-700 font-semibold ring-1 ring-inset ring-sky-200/80 shadow-2xs",
  navItemIdle: "text-slate-600 hover:bg-slate-100/80 hover:text-navy",

  userBox: "p-4 border-t border-slate-100 bg-slate-50/70",
  userRow: "flex items-center gap-3 mb-3",
  userAvatar: "w-9 h-9 bg-gradient-to-br from-sky-500 to-blue-600 rounded-xl flex items-center justify-center text-white text-sm font-bold flex-shrink-0",
  userInfo: "min-w-0",
  userName: "text-sm font-semibold text-navy truncate",
  userEmail: "text-xs text-slate-500 truncate",
  logoutBtn: "w-full flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm font-medium text-rose-600 hover:bg-rose-50 hover:text-rose-700 transition-colors cursor-pointer",

  overlay: "fixed inset-0 bg-slate-900/30 backdrop-blur-xs z-40 md:hidden",
  content: "flex-1 flex flex-col min-w-0",
  topbar: "bg-white/90 backdrop-blur-md border-b border-slate-200/80 px-5 py-3.5 flex items-center gap-3 sticky top-0 z-30",
  topbarToggle: "md:hidden p-1.5 rounded-xl hover:bg-slate-100 text-navy",
  topbarTitle: "flex-1",
  topbarCrumb: "text-sm font-semibold text-navy",
  backLink: "inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-navy hover:border-primary-300 hover:bg-sky-50 hover:text-primary-700 transition-colors",
  main: "flex-1 p-6",
} as const;
