/**
 * End-to-end checks against assignment requirements (needs seeded DB).
 * Run: npx tsx scripts/requirements-check.ts
 */
import { prisma } from "@/lib/db";
import {
  createAndDistributeLead,
  TOTAL_ASSIGNMENTS_PER_LEAD,
  SERVICE_ALLOCATION_CONFIG,
  AllocationError,
} from "@/lib/allocation";
import { resetQuotasIdempotent } from "@/lib/webhook";
import { runConcurrentLeadStressTest } from "@/lib/concurrency-test";

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(`ASSERT FAIL: ${msg}`);
}

async function main() {
  console.log("requirements-check: running (needs PostgreSQL + npm run db:seed)…");
  const service1 = await prisma.service.findFirst({
    where: { name: "Service 1" },
  });
  if (!service1) {
    throw new Error("Service 1 must exist (run npm run db:seed)");
  }

  let createdLeadId: string | null = null;

  try {
    const phone = `+1reqchk${Date.now().toString(36)}`;
    const lead = await createAndDistributeLead({
      customerName: "Requirements Check",
      phone,
      city: "Test City",
      description: "Integration verification lead",
      serviceId: service1.id,
    });
    createdLeadId = lead.id;

    assert(lead.assignments.length === TOTAL_ASSIGNMENTS_PER_LEAD, "exactly 3 assignments");
    const names = new Set(lead.assignments.map((a) => a.providerName));
    assert(names.size === 3, "no duplicate providers on same lead");
    assert(names.has("Provider 1"), "Service 1 must include mandatory Provider 1");

    const cfg = SERVICE_ALLOCATION_CONFIG["Service 1"];
    const poolPicked = cfg.pool.filter((n) => names.has(n));
    assert(poolPicked.length === 2, `expected 2 fair-pool providers, got ${poolPicked.join(",")}`);

    console.log(
      "  (expecting one Prisma log line below: intentional duplicate → 409)",
    );
    try {
      await createAndDistributeLead({
        customerName: "Dup",
        phone,
        city: "X",
        description: "dup",
        serviceId: service1.id,
      });
      throw new Error("duplicate lead should have been rejected");
    } catch (e: unknown) {
      assert(
        e instanceof AllocationError && e.statusCode === 409,
        `duplicate lead should return 409, got ${e}`,
      );
    }

    const evKey = `req-check-${Date.now()}`;
    const a = await resetQuotasIdempotent(evKey);
    assert(!a.alreadyProcessed, "first webhook should apply");
    const b = await resetQuotasIdempotent(evKey);
    assert(b.alreadyProcessed, "second webhook same key should be no-op");
    assert(b.providersReset === 0, "no-op should reset 0 rows");

    console.log(
      "  (Prisma may log write-conflict lines during 3 parallel leads; retries handle it)",
    );
    const stress = await runConcurrentLeadStressTest({ count: 3, mode: "direct" });
    assert(stress.failed === 0, `concurrent stress: ${stress.failed} failed`);
    assert(stress.quota.consistent, "quota delta must match succeeded×3");
    assert(
      stress.assignmentsCreated === stress.succeeded * TOTAL_ASSIGNMENTS_PER_LEAD,
      `assignment rows ${stress.assignmentsCreated} vs expected ${stress.succeeded * TOTAL_ASSIGNMENTS_PER_LEAD}`,
    );

    console.log("requirements-check: OK");
    console.log(
      `  - Service 1 lead: 3 assignments, mandatory Provider 1, 2 from pool`,
    );
    console.log(`  - Duplicate phone rejected (409)`);
    console.log(`  - Webhook idempotency OK`);
    console.log(
      `  - Concurrent stress: ${stress.succeeded}/3 ok, quota consistent=${stress.quota.consistent}`,
    );
  } finally {
    if (createdLeadId) {
      await prisma.lead.delete({ where: { id: createdLeadId } }).catch(() => {
        /* may already be deleted */
      });
    }
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
