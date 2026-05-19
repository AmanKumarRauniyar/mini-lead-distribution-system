export function LiveBadge({
  status,
}: {
  status: "connecting" | "live" | "reconnecting" | "error";
}) {
  const config = {
    live: {
      label: "Live",
      dot: "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.6)]",
      pill: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
    },
    connecting: {
      label: "Connecting",
      dot: "bg-zinc-500",
      pill: "border-zinc-700 bg-zinc-800/80 text-zinc-400",
    },
    reconnecting: {
      label: "Reconnecting",
      dot: "bg-amber-400",
      pill: "border-amber-500/30 bg-amber-500/10 text-amber-300",
    },
    error: {
      label: "Offline",
      dot: "bg-red-400",
      pill: "border-red-500/30 bg-red-500/10 text-red-300",
    },
  }[status];

  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold ${config.pill}`}
      role="status"
      aria-live="polite"
    >
      <span
        className={`h-2 w-2 rounded-full ${config.dot} ${status === "live" ? "animate-pulse-dot" : ""}`}
        aria-hidden
      />
      {config.label}
    </span>
  );
}
