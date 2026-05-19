import type { ProviderRow } from "@/lib/dashboard-view";
import { formatTsShort } from "@/lib/dashboard-view";
import { Badge } from "@/components/ui/Badge";
import { QuotaBar } from "@/components/ui/QuotaBar";
import { tableCell, tableHead, tableRow, tableWrap } from "@/lib/ui";

function statusBadge(state: ProviderRow["state"]) {
  if (state === "exhausted") return <Badge variant="red">At capacity</Badge>;
  if (state === "low") return <Badge variant="amber">Low</Badge>;
  return <Badge variant="emerald">Active</Badge>;
}

export function ProviderRegistry({ rows }: { rows: ProviderRow[] }) {
  return (
    <div className={`${tableWrap} overflow-x-auto`}>
      <table className="w-full min-w-[720px] border-collapse text-left">
        <thead>
          <tr className="border-b border-zinc-800/80">
            <th className={tableHead}>Provider</th>
            <th className={tableHead}>Status</th>
            <th className={tableHead}>Quota</th>
            <th className={tableHead}>Assigned</th>
            <th className={tableHead}>Last assignment</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((p) => (
            <tr
              key={p.id}
              className={`${tableRow} ${
                p.state === "exhausted" ? "bg-red-500/[0.04]" : ""
              }`}
            >
              <td className={`${tableCell} font-medium text-white`}>
                {p.name}
              </td>
              <td className={tableCell}>{statusBadge(p.state)}</td>
              <td className={tableCell}>
                <QuotaBar
                  remaining={p.remainingQuota}
                  monthly={p.monthlyQuota}
                  size="sm"
                />
              </td>
              <td className={`${tableCell} tabular-nums text-zinc-400`}>
                {p.totalAssigned}
              </td>
              <td className={`${tableCell} text-xs text-zinc-500`}>
                {formatTsShort(p.lastAssignedAt)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
