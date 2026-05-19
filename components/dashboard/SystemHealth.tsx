import { CheckCircle2, XCircle } from "lucide-react";

interface HealthRow {
  name: string;
  ok: boolean;
  detail: string;
}

export function SystemHealth({ rows }: { rows: HealthRow[] }) {
  return (
    <ul className="divide-y divide-zinc-800/60 px-2 py-1">
      {rows.map((r) => (
        <li
          key={r.name}
          className="flex items-center justify-between gap-4 px-4 py-3.5"
        >
          <span className="flex items-center gap-3 text-sm font-medium text-zinc-300">
            {r.ok ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-500" aria-hidden />
            ) : (
              <XCircle className="h-4 w-4 text-red-400" aria-hidden />
            )}
            {r.name}
          </span>
          <span
            className={`text-right text-xs ${r.ok ? "text-zinc-500" : "text-red-400/90"}`}
          >
            {r.detail}
          </span>
        </li>
      ))}
    </ul>
  );
}
