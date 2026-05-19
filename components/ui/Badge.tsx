import { type ReactNode } from "react";

const variants = {
  default: "border-zinc-700/80 bg-zinc-800/80 text-zinc-300",
  indigo: "border-indigo-500/30 bg-indigo-500/10 text-indigo-300",
  emerald: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
  blue: "border-blue-500/30 bg-blue-500/10 text-blue-300",
  amber: "border-amber-500/30 bg-amber-500/10 text-amber-300",
  red: "border-red-500/30 bg-red-500/10 text-red-300",
} as const;

export function Badge({
  children,
  variant = "default",
}: {
  children: ReactNode;
  variant?: keyof typeof variants;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-lg border px-2.5 py-0.5 text-xs font-medium ${variants[variant]}`}
    >
      {children}
    </span>
  );
}
