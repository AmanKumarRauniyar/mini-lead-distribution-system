import { formatTsShort } from "@/lib/dashboard-view";
import { Badge } from "@/components/ui/Badge";
import { tableCell, tableHead, tableRow, tableWrap } from "@/lib/ui";

export interface DispatchRow {
  leadId: string;
  customerName: string;
  serviceName: string;
  providers: string[];
  assignedAt: string;
}

export function DispatchLog({ rows }: { rows: DispatchRow[] }) {
  if (rows.length === 0) {
    return (
      <p className="px-6 py-10 text-center text-sm text-zinc-500">
        No recent assignments yet. New matches will appear here automatically.
      </p>
    );
  }

  return (
    <div className={`${tableWrap} overflow-x-auto`}>
      <table className="w-full min-w-[640px] border-collapse">
        <thead>
          <tr className="border-b border-zinc-800/80">
            <th className={tableHead}>Time</th>
            <th className={tableHead}>Customer</th>
            <th className={tableHead}>Service</th>
            <th className={tableHead}>Providers</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.leadId} className={tableRow}>
              <td className={`${tableCell} text-xs text-zinc-500`}>
                {formatTsShort(r.assignedAt)}
              </td>
              <td className={`${tableCell} font-medium text-white`}>
                {r.customerName}
              </td>
              <td className={tableCell}>
                <Badge variant="blue">{r.serviceName}</Badge>
              </td>
              <td className={`${tableCell} text-zinc-400`}>
                {r.providers.join(" · ")}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
