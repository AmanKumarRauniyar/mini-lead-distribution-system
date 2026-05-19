import { type LucideIcon } from "lucide-react";

export function StatCard({
  title,
  value,
  description,
  icon: Icon,
  trend,
  accent = "indigo",
}: {
  title: string;
  value: string | number;
  description?: string;
  icon: LucideIcon;
  trend?: string;
  accent?: "indigo" | "emerald" | "blue" | "amber";
}) {
  const accents = {
    indigo: "from-indigo-500/20 to-indigo-600/5 text-indigo-400",
    emerald: "from-emerald-500/20 to-emerald-600/5 text-emerald-400",
    blue: "from-blue-500/20 to-blue-600/5 text-blue-400",
    amber: "from-amber-500/20 to-amber-600/5 text-amber-400",
  }[accent];

  return (
    <div className="group relative overflow-hidden rounded-3xl border border-zinc-800/80 bg-zinc-900/50 p-6 shadow-xl shadow-black/20 backdrop-blur-md transition-all hover:border-zinc-700/80 hover:shadow-2xl">
      <StatCardGlow
        className={`absolute -right-8 -top-8 h-32 w-32 rounded-full bg-gradient-to-br ${accents} opacity-60 blur-2xl transition-opacity group-hover:opacity-80`}
      />
      <div className="relative flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-zinc-500">{title}</p>
          <p className="mt-2 text-3xl font-bold tracking-tight text-white">
            {value}
          </p>
          {description && (
            <p className="mt-1.5 text-xs text-zinc-500">{description}</p>
          )}
          {trend && (
            <p className="mt-2 text-xs font-medium text-emerald-400/90">
              {trend}
            </p>
          )}
        </div>
        <div
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${accents}`}
        >
          <Icon className="h-6 w-6" aria-hidden />
        </div>
      </div>
    </div>
  );
}

function StatCardGlow({ className }: { className: string }) {
  return <div className={className} aria-hidden />;
}
