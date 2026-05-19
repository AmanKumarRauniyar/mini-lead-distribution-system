import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { runConcurrentLeadStressTest } from "@/lib/concurrency-test";

const bodySchema = z.object({
  count: z.number().int().min(1).max(50).optional(),
  serviceId: z.string().optional(),
  mode: z.enum(["direct", "http"]).optional(),
  baseUrl: z.string().url().optional(),
});

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * POST /api/test/concurrent-leads
 * Runs N parallel lead creations and returns quota consistency report.
 */
export async function POST(request: NextRequest) {
  if (process.env.NODE_ENV === "production" && !process.env.ENABLE_TEST_ROUTES) {
    return NextResponse.json(
      { error: "Test routes disabled in production" },
      { status: 403 },
    );
  }

  try {
    let body: unknown = {};
    try {
      body = await request.json();
    } catch {
      /* empty body ok */
    }

    const parsed = bodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const origin = request.nextUrl.origin;
    const result = await runConcurrentLeadStressTest({
      count: parsed.data.count,
      serviceId: parsed.data.serviceId,
      mode: parsed.data.mode ?? "direct",
      baseUrl: parsed.data.baseUrl ?? origin,
    });

    return NextResponse.json({
      ok: result.quota.consistent && result.failed === 0,
      ...result,
    });
  } catch (error) {
    console.error("POST /api/test/concurrent-leads", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Stress test failed",
      },
      { status: 500 },
    );
  }
}
