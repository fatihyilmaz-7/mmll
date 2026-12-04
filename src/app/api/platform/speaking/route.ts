import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  getDbClient,
  getSessionPlatformUser,
  isStaff,
  isSuperAdmin,
  logPlatformActivity,
} from "@/lib/supabase/platform-db";

const speakingSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("join"),
    roomId: z.string().min(1),
    isMuted: z.boolean().optional().default(true),
  }),
  z.object({
    action: z.literal("leave"),
    roomId: z.string().min(1),
  }),
  z.object({
    action: z.literal("toggle_mute"),
    roomId: z.string().min(1),
    isMuted: z.boolean(),
  }),
  z.object({
    action: z.literal("create_room"),
    title: z.string().min(3).max(150),
    topic: z.string().min(3).max(300),
    level: z.enum(["A1", "A2", "B1", "B2", "C1", "C2"]).default("B1"),
  }),
  z.object({
    action: z.literal("delete_room"),
    roomId: z.string().min(1),
  }),
  z.object({
    action: z.literal("report_spam"),
    roomId: z.string().min(1),
    targetUserId: z.string().min(1),
    reason: z.string().min(3).max(400),
  }),
]);

export async function POST(req: NextRequest) {
  const user = await getSessionPlatformUser();
  if (!user) return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz JSON." }, { status: 400 });
  }

  const parsed = speakingSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: "Doğrulama hatası." }, { status: 422 });
  }

  const db = getDbClient();
  const d = parsed.data;

  if (d.action === "join") {
    // Remove user from any other room first
    await db.from("speaking_room_members").delete().eq("user_id", user.id);
    const { error } = await db.from("speaking_room_members").upsert(
      {
        room_id: d.roomId,
        user_id: user.id,
        is_muted: d.isMuted,
        joined_at: new Date().toISOString(),
      },
      { onConflict: "room_id,user_id" }
    );
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    await logPlatformActivity({
      user,
      eventType: "SPEAKING_JOINED",
      details: `Speaking Club odasına katıldı (${d.roomId})`,
    });
    return NextResponse.json({ ok: true });
  }

  if (d.action === "leave") {
    await db
      .from("speaking_room_members")
      .delete()
      .eq("room_id", d.roomId)
      .eq("user_id", user.id);

    await logPlatformActivity({
      user,
      eventType: "SPEAKING_LEFT",
      details: `Speaking Club odasından ayrıldı (${d.roomId})`,
    });
    return NextResponse.json({ ok: true });
  }

  if (d.action === "toggle_mute") {
    await db
      .from("speaking_room_members")
      .update({ is_muted: d.isMuted })
      .eq("room_id", d.roomId)
      .eq("user_id", user.id);
    return NextResponse.json({ ok: true });
  }

  if (d.action === "create_room") {
    if (!isStaff(user)) {
      return NextResponse.json(
        { error: "Speaking Club odası yalnızca öğretmen ve yöneticiler tarafından açılabilir." },
        { status: 403 }
      );
    }

    const { data: room, error } = await db
      .from("speaking_rooms")
      .insert({
        title: d.title.trim(),
        topic: d.topic.trim(),
        level: d.level,
        created_by: user.id,
        status: "open",
        is_recording_active: false,
      })
      .select("id")
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    await db.from("speaking_room_members").upsert({
      room_id: room.id,
      user_id: user.id,
      is_muted: false,
    });

    await logPlatformActivity({
      user,
      eventType: "SPEAKING_ROOM_CREATED",
      details: `Yeni Speaking Club odası açıldı: ${d.title} (${d.level})`,
    });
    return NextResponse.json({ ok: true, id: room.id }, { status: 201 });
  }

  if (d.action === "delete_room") {
    const { data: room } = await db
      .from("speaking_rooms")
      .select("id, title, created_by")
      .eq("id", d.roomId)
      .maybeSingle();
    if (!room) return NextResponse.json({ error: "Oda bulunamadı." }, { status: 404 });

    if (!isSuperAdmin(user) && String(room.created_by) !== user.id) {
      return NextResponse.json({ error: "Bu odayı kapatma yetkiniz yok." }, { status: 403 });
    }

    await db.from("speaking_rooms").update({ status: "closed" }).eq("id", d.roomId);
    await db.from("speaking_room_members").delete().eq("room_id", d.roomId);

    await logPlatformActivity({
      user,
      eventType: "SPEAKING_ROOM_CLOSED",
      details: `Speaking Club odası kapatıldı: ${room.title}`,
    });
    return NextResponse.json({ ok: true });
  }

  if (d.action === "report_spam") {
    if (d.targetUserId === user.id) {
      return NextResponse.json({ error: "Kendinizi bildiremezsiniz." }, { status: 400 });
    }

    await db.from("speaking_spam_reports").insert({
      room_id: d.roomId,
      reporter_id: user.id,
      target_user_id: d.targetUserId,
      reason: d.reason.trim(),
      recording_started: true,
    });

    // Automatically trigger live room recording per specification!
    await db
      .from("speaking_rooms")
      .update({ is_recording_active: true })
      .eq("id", d.roomId);

    // Notify teachers
    const { data: teacherRoles } = await db
      .from("user_roles")
      .select("user_id")
      .in("role", ["TEACHER", "SUPER_ADMIN"]);

    const teacherIds = Array.from(
      new Set((teacherRoles || []).map((r: { user_id: string }) => r.user_id))
    );
    if (teacherIds.length > 0) {
      await db.from("notifications").insert(
        teacherIds.map((tid) => ({
          user_id: tid,
          type: "system",
          payload: {
            title: "Speaking Club Spam Bildirimi — Kayıt Başlatıldı",
            body: `Odada spam bildirildi (${d.reason}). Otomatik ses kaydı aktifleştirildi.`,
          },
        }))
      );
    }

    await logPlatformActivity({
      user,
      eventType: "SPEAKING_SPAM_REPORTED",
      details: `Spam bildirimi yapıldı ve oda kaydı başlatıldı: ${d.reason}`,
    });
    return NextResponse.json({ ok: true, recordingActive: true }, { status: 201 });
  }

  return NextResponse.json({ error: "Geçersiz işlem." }, { status: 400 });
}
