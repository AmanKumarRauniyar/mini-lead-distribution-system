/** Premium SaaS design tokens — presentation layer only. */

export const pageContainer = "mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:py-12";

export const surface =
  "rounded-3xl border border-zinc-800/80 bg-zinc-900/50 shadow-2xl shadow-black/25 backdrop-blur-md";

export const surfaceInset = "rounded-2xl border border-zinc-800/60 bg-[#0b1020]/60";

export const pageTitle =
  "text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-[2.75rem] lg:leading-tight";

export const pageDescription = "mt-3 text-base leading-relaxed text-zinc-400";

export const sectionTitle = "text-lg font-semibold text-white";

export const sectionLabel =
  "text-xs font-semibold uppercase tracking-wider text-zinc-500";

export const labelClass = "block text-sm font-medium text-zinc-300";

export const inputClass =
  "mt-2 w-full rounded-2xl border border-zinc-700/80 bg-[#0b1020]/80 px-4 py-3.5 text-sm text-white shadow-inner shadow-black/10 placeholder:text-zinc-600 transition-all focus:border-indigo-500/50 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:opacity-50";

export const btnPrimary =
  "inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-indigo-500 to-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 transition-all hover:from-indigo-400 hover:to-indigo-500 hover:shadow-indigo-500/30 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50";

export const btnSecondary =
  "inline-flex items-center justify-center gap-2 rounded-2xl border border-zinc-700/80 bg-zinc-900/60 px-5 py-3 text-sm font-medium text-zinc-200 backdrop-blur-sm transition-all hover:border-zinc-600 hover:bg-zinc-800/80 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50";

export const btnGhost =
  "inline-flex items-center justify-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-medium text-zinc-400 transition-colors hover:bg-zinc-800/50 hover:text-white";

export const btnDanger =
  "inline-flex items-center justify-center gap-2 rounded-2xl border border-red-500/30 bg-red-500/10 px-5 py-3 text-sm font-medium text-red-300 transition-all hover:bg-red-500/15 disabled:pointer-events-none disabled:opacity-50";

export const tableWrap = "overflow-hidden rounded-2xl border border-zinc-800/60";

export const tableHead =
  "sticky top-0 z-10 bg-zinc-900/95 px-5 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-zinc-500 backdrop-blur-sm";

export const tableCell = "px-5 py-4 text-sm text-zinc-300";

export const tableRow =
  "border-b border-zinc-800/50 transition-colors hover:bg-zinc-800/30 even:bg-zinc-900/20";

/** @deprecated use `surface` */
export const card = surface;
