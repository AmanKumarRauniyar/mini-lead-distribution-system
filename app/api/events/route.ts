import { NextRequest } from "next/server";
import { getDashboardSnapshot } from "@/lib/allocation";
import {
  createDashboardSseStream,
  sseResponseHeaders,
  sseRetryComment,
} from "@/lib/realtime";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const stream = createDashboardSseStream({
    signal: request.signal,
    fetchSnapshot: getDashboardSnapshot,
  });

  const body = new ReadableStream({
    start(controller) {
      const encoder = new TextEncoder();
      controller.enqueue(encoder.encode(sseRetryComment()));

      const reader = stream.getReader();

      const pump = (): void => {
        reader
          .read()
          .then(({ done, value }) => {
            if (done) {
              controller.close();
              return;
            }
            controller.enqueue(value);
            pump();
          })
          .catch(() => controller.close());
      };

      pump();
    },
    cancel() {
      void stream.cancel();
    },
  });

  return new Response(body, { headers: sseResponseHeaders() });
}
