import { type ReactNode } from "react";
import { surface } from "@/lib/ui";

export function Card({
  children,
  className = "",
  glow = false,
}: {
  children: ReactNode;
  className?: string;
  glow?: boolean;
}) {
  return (
    <div
      className={`${surface} ${glow ? "ring-1 ring-indigo-500/20" : ""} ${className} animate-fade-up`}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  title,
  description,
  action,
  badge,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  badge?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-zinc-800/60 px-6 py-5">
      <div>
        {badge}
        <h2 className="text-lg font-semibold text-white">{title}</h2>
        {description && (
          <p className="mt-1 text-sm leading-relaxed text-zinc-500">
            {description}
          </p>
        )}
      </div>
      {action}
    </div>
  );
}
