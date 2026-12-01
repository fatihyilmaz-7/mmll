import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getUserProfile } from "@/lib/db/profiles";
import { createLiveKitAccessToken, getLiveKitConfig } from "@/lib/livekit/token";
import { trackActivityEvent, ACTIVITY_EVENT_TYPES } from "@/lib/telemetry/events";

const respondSchema = z.object({
  action: z.enum(["delivered", "answered", "declined", "busy", "missed"]),
});

interface RouteParams {
  params: { id: string };
}

/**
 * POST /api/calls/[id]/respond
 * Updates recipient receipt status and issues LiveKit token on answer (T-0097/T-0100).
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

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz JSON." }, { status: 400 });
  }

  const parsed = respondSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Doğrulama hatası" }, { status: 422 });
  }

  const admin = createAdminClient() as any;
  const { data: call } = await admin
    .from("lesson_calls")
    .select("*")
    .eq("id", params.id)
    .maybeSingle();

  if (!call) {
    return NextResponse.json({ error: "Çağrı bulunamadı." }, { status: 404 });
  }

  const now = new Date().toISOString();
  const updates: Record<string, unknown> = { status: parsed.data.action };
  if (parsed.data.action === "delivered") {
    updates.delivered_at = now;
  } else {
    updates.responded_at = now;
    if (parsed.data.action === "answered") {
      updates.joined_at = now;
    }
  }

  await admin
    .from("lesson_call_receipts")
    .upsert(
      {
        call_id: params.id,
        recipient_id: user.id,
        ...updates,
      },
      { onConflict: "call_id,recipient_id" }
    );

  if (parsed.data.action === "answered") {
    if (call.status === "ringing") {
      await admin.from("lesson_calls").update({ status: "active" }).eq("id", params.id);
    }

    const profile = await getUserProfile(user.id);
    const livekit = getLiveKitConfig();
    const token = createLiveKitAccessToken({
      identity: user.id,
      name: profile?.display_name || "Öğrenci",
      grants: {
        roomJoin: true,
        room: call.livekit_room_name,
        canPublish: true,
        canSubscribe: true,
      },
    });

    await trackActivityEvent({
      userId: user.id,
      eventType: ACTIVITY_EVENT_TYPES.LESSON_CALL_ANSWERED,
      entityType: "LESSON_CALL",
      entityId: params.id,
    });

    return NextResponse.json({
      status: "answered",
      call,
      livekit: { url: livekit.url, token },
    });
  }

  if (parsed.data.action === "declined" || parsed.data.action === "busy") {
    await trackActivityEvent({
      userId: user.id,
      eventType: ACTIVITY_EVENT_TYPES.LESSON_CALL_DECLINED,
      entityType: "LESSON_CALL",
      entityId: params.id,
      payload: { reason: parsed.data.action },
    });
  }

  return NextResponse.json({ status: parsed.data.action });
}
