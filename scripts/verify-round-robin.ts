/**
 * Golden-path check: Service 1 fair pool [2,3,4] with 2 slots per lead.
 * Expected sequence: (2,3) → (3,4) → (4,2) → (2,3)
 */
import { pickProvidersRoundRobin, type ProviderSnapshot } from "@/lib/allocation";

const poolIds = ["p2", "p3", "p4"] as const;
const poolIndexByProviderId = new Map(
  poolIds.map((id, index) => [id, index] as const),
);

function providersAllQuota10(): Map<string, ProviderSnapshot> {
  const m = new Map<string, ProviderSnapshot>();
  for (const id of poolIds) {
    m.set(id, { id, name: id, remainingQuota: 10 });
  }
  return m;
}

function main() {
  const providersById = providersAllQuota10();
  let lastIndex = -1;

  const expected: [string, string][] = [
    ["p2", "p3"],
    ["p3", "p4"],
    ["p4", "p2"],
    ["p2", "p3"],
  ];

  for (let lead = 0; lead < expected.length; lead++) {
    const assignedIds = new Set<string>();
    const { picked, newLastIndex } = pickProvidersRoundRobin(
      poolIds,
      new Map(poolIndexByProviderId),
      providersById,
      assignedIds,
      lastIndex,
      2,
    );

    const want = expected[lead];
    const ok =
      picked.length === 2 && picked[0] === want[0] && picked[1] === want[1];

    if (!ok) {
      console.error(
        `FAIL lead ${lead + 1}: want [${want[0]}, ${want[1]}], got [${picked.join(", ")}] (lastIndex was ${lastIndex})`,
      );
      process.exit(1);
    }

    lastIndex = newLastIndex;
  }

  /** Single-slot rotation: each lead advances one pool position. */
  lastIndex = -1;
  for (let i = 0; i < 6; i++) {
    const assignedIds = new Set<string>();
    const { picked, newLastIndex } = pickProvidersRoundRobin(
      poolIds,
      new Map(poolIndexByProviderId),
      providersAllQuota10(),
      assignedIds,
      lastIndex,
      1,
    );
    const expectIdx = i % 3;
    if (picked[0] !== poolIds[expectIdx]) {
      console.error(
        `FAIL single-slot step ${i}: want ${poolIds[expectIdx]}, got ${picked[0]}`,
      );
      process.exit(1);
    }
    lastIndex = newLastIndex;
  }

  console.log("verify-round-robin: OK");
}

main();
