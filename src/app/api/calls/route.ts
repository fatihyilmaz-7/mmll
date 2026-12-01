import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getUserProfile } from "@/lib/db/profiles";
import { createNotifications } from "@/lib/notifications/service";
import { createLiveKitAccessToken, getLiveKitConfig } from "@/lib/livekit/token";
import { trackActivityEvent, ACTIVITY_EVENT_TYPES } from "@/lib/telemetry/events";

const initiateCallSchema = z.object({
  scopeType: z.enum(["DIRECT", "GROUP", "CLASS"]),
  targetId: z.string().uuid(),
  eventId: z.string().uuid().optional().nullable(),
  title: z.string().min(2).max(200).default("Canlı Ders Çağrısı"),
});

/**
 * GET /api/calls
 * Returns call history for the current user (caller or recipient) (T-0098).
 */
export async function GET() {
  const supabase = createServerSupabaseClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  const admin = createAdminClient() as any;
  const { data: receipts } = await admin
    .from("lesson_call_receipts")
    .select("call_id, status, delivered_at, responded_at")
    .eq("recipient_id", user.id);

  const receiptCallIds = (receipts || []).map((r: { call_id: string }) => r.call_id);

  let query = admin
    .from("lesson_calls")
    .select("*, caller:users!caller_id(id, display_name), receipts:lesson_call_receipts(recipient_id, status)")
    .order("started_at", { ascending: false })
    .limit(50);

  if (receiptCallIds.length > 0) {
    query = query.or(`caller_id.eq.${user.id},id.in.(${receiptCallIds.join(",")})`);
  } else {
    query = query.eq("caller_id", user.id);
  }

  const { data: calls, error: queryError } = await query;
  if (queryError) {
    return NextResponse.json({ error: queryError.message }, { status: 500 });
  }

  return NextResponse.json({ calls: calls || [] });
}

/**
 * POST /api/calls
 * Initiates a lesson call to a student, group, or class, creates receipts & triggers Web Push (T-0095/T-0096).
 */
export async function POST(req: NextRequest) {
  const supabase = createServerSupabaseClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  const profile = await getUserProfile(user.id);
  if (!profile || (!profile.roles.includes("TEACHER") && !profile.roles.includes("SUPER_ADMIN"))) {
    return NextResponse.json(
      { error: "Ders çağrısı yalnızca öğretmen veya yöneticiler tarafından başlatılabilir." },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz JSON." }, { status: 400 });
  }

  const parsed = initiateCallSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Doğrulama hatası", details: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  const { scopeType, targetId, eventId, title } = parsed.data;
  const admin = createAdminClient() as any;

  // Resolve target recipients
  let recipientIds: string[] = [];
  if (scopeType === "DIRECT") {
    recipientIds = [targetId];
  } else if (scopeType === "CLASS") {
    const { data: students } = await admin
      .from("class_students")
      .select("student_id")
      .eq("class_id", targetId)
      .is("left_at", null);
    recipientIds = (students || []).map((s: { student_id: string }) => s.student_id);
  } else if (scopeType === "GROUP") {
    const { data: members } = await admin
      .from("group_members")
      .select("user_id")
      .eq("group_id", targetId)
      .is("left_at", null);
    recipientIds = (members || []).map((m: { user_id: string }) => m.user_id);
  }

  recipientIds = Array.from(new Set(recipientIds)).filter((id) => id !== user.id);

  const livekitRoomName = `call-${Date.now().toString(36)}-${targetId.slice(0, 8)}`;
  const expiresAt = new Date(Date.now() + 45_000).toISOString();

  const { data: call, error: insertError } = await admin
    .from("lesson_calls")
    .insert({
      event_id: eventId ?? null,
      caller_id: user.id,
      scope_type: scopeType,
      target_id: targetId,
      title,
      livekit_room_name: livekitRoomName,
      status: "ringing",
      expires_at: expiresAt,
    })
    .select("*")
    .single();

  if (insertError || !call) {
    return NextResponse.json({ error: insertError?.message || "Çağrı başlatılamadı." }, { status: 400 });
  }

  if (recipientIds.length > 0) {
    await admin.from("lesson_call_receipts").insert(
      recipientIds.map((recipientId) => ({
        call_id: call.id,
        recipient_id: recipientId,
        status: "ringing",
      }))
    );

    // High-priority push + in-app notification (T-0096)
    await createNotifications({
      userIds: recipientIds,
      type: "lesson_call",
      payload: {
        call_id: call.id,
        title,
        caller_name: profile.display_name,
        event_id: eventId ?? null,
      },
      push: {
        title: `📞 Ders Çağrısı: ${profile.display_name}`,
        body: title,
        data: { call_id: call.id, url: `/calls/${call.id}` },
      },
    });
  }

  const livekit = getLiveKitConfig();
  const token = createLiveKitAccessToken({
    identity: user.id,
    name: profile.display_name,
    grants: {
      roomJoin: true,
      room: livekitRoomName,
      canPublish: true,
      canSubscribe: true,
      roomAdmin: true,
    },
  });

  await trackActivityEvent({
    userId: user.id,
    eventType: ACTIVITY_EVENT_TYPES.LESSON_CALL_RECEIVED,
    entityType: "LESSON_CALL",
    entityId: call.id,
    payload: { scopeType, recipientCount: recipientIds.length },
  });

  return NextResponse.json(
    {
      call,
      recipientCount: recipientIds.length,
      livekit: { url: livekit.url, token },
    },
    { status: 201 }
  );
}
