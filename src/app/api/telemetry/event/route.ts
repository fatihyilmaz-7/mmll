import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { trackActivityEvent } from "@/lib/telemetry/events";

const telemetrySchema = z.object({
  eventType: z.string().min(1, "Event type is required"),
  entityType: z.string().optional(),
  entityId: z.string().uuid().optional(),
  payload: z.record(z.any()).optional(),
  clientTimestamp: z.string().optional(),
});

/**
 * Telemetry Ingestion API (POST /api/telemetry/event)
 */
export async function POST(req: NextRequest) {
  const supabase = createServerSupabaseClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = telemetrySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation error", details: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  const success = await trackActivityEvent({
    userId: user.id,
    eventType: parsed.data.eventType,
    entityType: parsed.data.entityType,
    entityId: parsed.data.entityId,
    payload: parsed.data.payload || {},
    clientTimestamp: parsed.data.clientTimestamp,
  });

  return NextResponse.json({ success });
}
