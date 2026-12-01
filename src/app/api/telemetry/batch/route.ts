import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const singleEventSchema = z.object({
  eventType: z.string().min(1).max(100),
  entityType: z.string().max(50).optional(),
  entityId: z.string().uuid().optional(),
  payload: z.record(z.unknown()).optional(),
  clientTimestamp: z.string().optional(),
});

const batchSchema = z.object({
  events: z.array(singleEventSchema).min(1).max(100),
});

/**
 * POST /api/telemetry/batch
 * High-throughput batch telemetry ingestion endpoint (T-0123).
 */
export async function POST(req: NextRequest) {
  const supabase = createServerSupabaseClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = batchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation error", details: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  const rows = parsed.data.events.map((evt) => ({
    user_id: user.id,
    event_type: evt.eventType,
    entity_type: evt.entityType ?? null,
    entity_id: evt.entityId ?? null,
    payload: evt.payload ?? {},
    client_timestamp: evt.clientTimestamp ?? new Date().toISOString(),
  }));

  const admin = createAdminClient() as any;
  const { error: insertError } = await admin.from("activity_events").insert(rows);

  if (insertError) {
    return NextResponse.json({ error: insertError.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, ingested: rows.length }, { status: 201 });
}
