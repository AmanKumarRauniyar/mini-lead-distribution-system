import { NextRequest, NextResponse } from "next/server";
import { resetQuotasIdempotent, WebhookError } from "@/lib/webhook";
import { resetQuotaWebhookSchema } from "@/lib/validation";

/**
 * POST /api/webhooks/reset-quota
 * Idempotent quota reset — requires unique `eventKey` per billing cycle / delivery.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = resetQuotaWebhookSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const result = await resetQuotasIdempotent(parsed.data.eventKey);

    return NextResponse.json(result, {
      status: result.alreadyProcessed ? 200 : 201,
    });
  } catch (error) {
    if (error instanceof WebhookError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.statusCode },
      );
    }

    console.error("POST /api/webhooks/reset-quota", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
