import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const presencePatchSchema = z.object({
  isMuted: z.boolean().optional(),
  isHandRaised: z.boolean().optional(),
});

interface RouteParams {
  params: { id: string };
}

/**
 * POST /api/speaking-rooms/[id]/presence
 * Heartbeat + mute / raise-hand state update (T-0086).
 */
export async function POST(req: NextRequest, { params }: RouteParams) {
  const supabase = createServerSupabaseClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  let body: unknown = {};
  try {
    body = await req.json();
  } catch {
    // Heartbeat with empty body allowed
  }

  const parsed = presencePatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Doğrulama hatası" }, { status: 422 });
  }

  const admin = createAdminClient() as any;
  const { data: current } = await admin
    .from("speaking_room_presence")
    .select("is_auto_muted")
    .eq("room_id", params.id)
    .eq("user_id", user.id)
    .maybeSingle();

  const updates: Record<string, unknown> = {
    last_heartbeat_at: new Date().toISOString(),
  };

  if (parsed.data.isMuted !== undefined) {
    updates.is_muted = current?.is_auto_muted ? true : parsed.data.isMuted;
  }
  if (parsed.data.isHandRaised !== undefined) {
    updates.is_hand_raised = parsed.data.isHandRaised;
  }

  const { data, error: updateError } = await admin
    .from("speaking_room_presence")
    .update(updates)
    .eq("room_id", params.id)
    .eq("user_id", user.id)
    .select("*")
    .maybeSingle();

  if (updateError) {
    return NextResponse.json({ error: updateError.message }, { status: 400 });
  }

  return NextResponse.json({ presence: data });
}
