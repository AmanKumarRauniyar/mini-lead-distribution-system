import { NextRequest, NextResponse } from "next/server";
import {
  AllocationError,
  createAndDistributeLead,
} from "@/lib/allocation";
import { createLeadSchema } from "@/lib/validation";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = createLeadSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const lead = await createAndDistributeLead(parsed.data);

    return NextResponse.json({ lead }, { status: 201 });
  } catch (error) {
    if (error instanceof AllocationError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.statusCode },
      );
    }

    console.error("POST /api/leads", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
