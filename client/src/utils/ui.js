// Corner sizes follow importance: cards are rounder than controls, small buttons rounder than nothing
export const inputClass =
  "w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-base placeholder:text-gray-400 transition focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/15";

export const primaryButton =
  "inline-flex items-center justify-center rounded-xl bg-brand-600 px-5 py-2.5 font-semibold text-white shadow-sm transition hover:bg-brand-700 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50";

export const smallButton =
  "rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-ink transition hover:bg-gray-50 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50";

export const dangerButton =
  "rounded-lg border border-red-200 bg-white px-3 py-2 text-sm font-medium text-red-700 transition hover:bg-red-50 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50";

export const cardClass =
  "rounded-2xl border border-gray-200 bg-white p-5 shadow-card";

export const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
