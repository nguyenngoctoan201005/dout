// Co-located Tailwind class tokens for checkout components.
export const checkoutStyles = {
  stepBar: "mb-8 rounded-2xl border border-[#E2E8F0] bg-white px-4 py-5 sm:px-8 shadow-[0_2px_10px_-2px_rgba(15,23,42,0.06)]",
  stepTrack: "mx-auto flex max-w-2xl items-start justify-between",
  stepItem: "flex flex-col items-center gap-2 shrink-0 w-24 sm:w-36 text-center",
  stepCircleBase: "flex h-11 w-11 items-center justify-center rounded-full border-2 transition-all duration-200",
  stepCircleDone: "bg-emerald-500 border-emerald-500 text-white shadow-sm shadow-emerald-500/25",
  stepCircleActive: "bg-gradient-to-br from-sky-500 to-blue-600 border-primary-500 text-white ring-4 ring-sky-100 shadow-md shadow-sky-500/25",
  stepCircleIdle: "bg-slate-50 border-slate-300 text-slate-400",
  stepLabelBase: "text-xs sm:text-sm font-semibold leading-snug transition-colors",
  stepLabelDone: "text-emerald-700",
  stepLabelActive: "text-primary-700",
  stepLabelIdle: "text-slate-500",
  stepLineBase: "mt-5 flex-1 h-1 rounded-full mx-1 sm:mx-3 transition-colors duration-300",
  stepLineActive: "bg-emerald-500",
  stepLineIdle: "bg-slate-200",
} as const;
