export function QuotaBar({
  remaining,
  monthly,
  size = "md",
}: {
  remaining: number;
  monthly: number;
  size?: "sm" | "md";
}) {
  const pct = monthly > 0 ? Math.min(100, (remaining / monthly) * 100) : 0;
  const health =
    remaining <= 0 ? "exhausted" : pct <= 30 ? "low" : "healthy";

  const barGradient = {
    healthy: "bg-gradient-to-r from-emerald-600 to-emerald-400",
    low: "bg-gradient-to-r from-amber-600 to-amber-400",
    exhausted: "bg-gradient-to-r from-red-600 to-red-400",
  }[health];

  const textColor = {
    healthy: "text-emerald-400",
    low: "text-amber-400",
    exhausted: "text-red-400",
  }[health];

  const h = size === "sm" ? "h-1.5" : "h-2";
  const textSize = size === "sm" ? "text-xs" : "text-sm";

  return (
    <div className={size === "sm" ? "min-w-[100px]" : "min-w-[140px]"}>
      <QuotaBarHeader
        remaining={remaining}
        monthly={monthly}
        pct={pct}
        textColor={textColor}
        textSize={textSize}
      />
      <div
        className={`mt-2 w-full overflow-hidden rounded-full bg-zinc-800/80 ${h}`}
        role="progressbar"
        aria-valuenow={remaining}
        aria-valuemin={0}
        aria-valuemax={monthly}
      >
        <div
          className={`${h} rounded-full transition-all duration-500 ${barGradient}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

function QuotaBarHeader({
  remaining,
  monthly,
  pct,
  textColor,
  textSize,
}: {
  remaining: number;
  monthly: number;
  pct: number;
  textColor: string;
  textSize: string;
}) {
  return (
    <div className={`flex justify-between ${textSize}`}>
      <span className={`font-medium tabular-nums ${textColor}`}>
        {remaining} / {monthly}
      </span>
      <span className="text-zinc-500">{Math.round(pct)}%</span>
    </div>
  );
}
