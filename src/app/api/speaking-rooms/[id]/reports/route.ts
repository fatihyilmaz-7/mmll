import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createNotifications } from "@/lib/notifications/service";

const AUTO_MUTE_REPORT_THRESHOLD = 2;

const reportSchema = z.object({
  reportedUserId: z.string().uuid("Geçerli bir kullanıcı ID giriniz."),
  reason: z.string().min(3).max(200),
});

interface RouteParams {
  params: { id: string };
}

/**
 * POST /api/speaking-rooms/[id]/reports
 * Submits a spam report against a participant.
 * If unique reports reach AUTO_MUTE_REPORT_THRESHOLD (>= 2):
 *  - Auto-mutes target in speaking_room_presence
 *  - Activates room_recordings evidence recording
 *  - Notifies room teacher (T-0088 & T-0089)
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

  const parsed = reportSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Doğrulama hatası", details: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  if (parsed.data.reportedUserId === user.id) {
    return NextResponse.json({ error: "Kendinizi raporlayamazsınız." }, { status: 400 });
  }

  const admin = createAdminClient() as any;
  const { data: report, error: insertError } = await admin
    .from("spam_reports")
    .upsert(
      {
        room_id: params.id,
        reporter_id: user.id,
        reported_user_id: parsed.data.reportedUserId,
        reason: parsed.data.reason,
        status: "open",
      },
      { onConflict: "room_id,reporter_id,reported_user_id" }
    )
    .select("*")
    .single();

  if (insertError) {
    return NextResponse.json({ error: insertError.message }, { status: 400 });
  }

  // Count distinct reporters for this target in this room
  const { count } = await admin
    .from("spam_reports")
    .select("id", { count: "exact", head: true })
    .eq("room_id", params.id)
    .eq("reported_user_id", parsed.data.reportedUserId);

  const reportCount = count || 1;
  let autoMuted = false;
  let recordingTriggered = false;

  if (reportCount >= AUTO_MUTE_REPORT_THRESHOLD) {
    // 1. Auto-mute target user in room
    await admin
      .from("speaking_room_presence")
      .update({ is_muted: true, is_auto_muted: true })
      .eq("room_id", params.id)
      .eq("user_id", parsed.data.reportedUserId);
    autoMuted = true;

    // 2. Mark room recording active & create room_recordings evidence record
    const { data: room } = await admin
      .from("speaking_rooms")
      .update({ is_recording_active: true })
      .eq("id", params.id)
      .select("id, title, created_by_teacher")
      .single();

    await admin.from("room_recordings").insert({
      room_id: params.id,
      triggered_by_report_id: report.id,
      egress_id: `egress-${params.id.slice(0, 8)}-${Date.now().toString(36)}`,
      status: "recording",
    });
    recordingTriggered = true;

    // 3. Notify room moderator / teacher
    if (room?.created_by_teacher) {
      await createNotifications({
        userIds: [room.created_by_teacher],
        type: "class_announcement",
        payload: {
          title: "Speaking Club Spam Eşiği Aşıldı",
          body: `${room.title} odasında otomatik sessize alma ve kayıt tetiklendi.`,
          room_id: params.id,
        },
      });
    }
  }

  return NextResponse.json(
    {
      report,
      reportCount,
      autoMuted,
      recordingTriggered,
    },
    { status: 201 }
  );
}
