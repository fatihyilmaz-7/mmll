import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { formatXp, isExemptFromStudentRank } from "@/lib/ranks";
import {
  encodeRoomTopicMeta,
  isMissingColumnError,
  parseRoomTopicMeta,
} from "@/lib/supabase/room-meta";
import {
  getDbClient,
  getSessionPlatformUser,
  isStaff,
  isSuperAdmin,
  logPlatformActivity,
} from "@/lib/supabase/platform-db";

const optionalMeetingUrlSchema = z.string().max(500).optional().nullable();
const optionalPasscodeSchema = z.string().max(64).optional().nullable();

function sanitizeMeetingUrl(raw?: string | null): { value: string | null; valid: boolean } {
  const trimmed = (raw || "").trim();
  if (!trimmed) return { value: null, valid: true };
  const candidate =
    !/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(trimmed) && trimmed.includes(".")
      ? `https://${trimmed}`
      : trimmed;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return { value: null, valid: false };
    }
    return { value: parsed.toString(), valid: true };
  } catch {
    return { value: null, valid: false };
  }
}

function normalizePasscode(raw?: string | null): string | null {
  const trimmed = (raw || "").trim();
  return trimmed.length > 0 ? trimmed.slice(0, 64) : null;
}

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
    meetingUrl: optionalMeetingUrlSchema,
    meetingPasscode: optionalPasscodeSchema,
  }),
  z.object({
    action: z.literal("update_room"),
    roomId: z.string().min(1),
    title: z.string().min(3).max(150).optional(),
    topic: z.string().min(3).max(300).optional(),
    level: z.enum(["A1", "A2", "B1", "B2", "C1", "C2"]).optional(),
    meetingUrl: optionalMeetingUrlSchema,
    meetingPasscode: optionalPasscodeSchema,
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

    let awardedXp = 0;
    let newXp = user.xpPoints || 0;

    // Reward student XP once per room joined
    if (!isExemptFromStudentRank(user.roles)) {
      const { data: priorReward } = await db
        .from("activity_logs")
        .select("id")
        .eq("user_id", user.id)
        .eq("event_type", "SPEAKING_XP_AWARDED")
        .ilike("details", `%(${d.roomId})%`)
        .limit(1);

      if (!priorReward || priorReward.length === 0) {
        awardedXp = 1_000;
        const { data: curUser } = await db
          .from("users")
          .select("xp_points")
          .eq("id", user.id)
          .maybeSingle();
        newXp = Math.max(0, Number(curUser?.xp_points ?? user.xpPoints ?? 0)) + awardedXp;

        await db.from("users").update({ xp_points: newXp }).eq("id", user.id);
        await logPlatformActivity({
          user,
          eventType: "SPEAKING_XP_AWARDED",
          details: `Speaking Club odasına katılarak +${formatXp(awardedXp)} XP kazandı (${d.roomId})`,
        });
      }
    }

    await logPlatformActivity({
      user,
      eventType: "SPEAKING_JOINED",
      details: `Speaking Club odasına katıldı (${d.roomId})`,
    });
    return NextResponse.json({ ok: true, awardedXp, newXp });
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

    const urlCheck = sanitizeMeetingUrl(d.meetingUrl);
    if (!urlCheck.valid) {
      return NextResponse.json(
        { error: "Geçersiz canlı ders bağlantısı. Lütfen https:// ile başlayan geçerli bir Google Meet, Zoom veya canlı oda linki girin." },
        { status: 422 }
      );
    }
    const passcode = normalizePasscode(d.meetingPasscode);

    const payload: Record<string, unknown> = {
      title: d.title.trim(),
      topic: d.topic.trim(),
      level: d.level,
      created_by: user.id,
      status: "open",
      is_recording_active: false,
    };
    if (urlCheck.value !== null) payload.meeting_url = urlCheck.value;
    if (passcode !== null) payload.meeting_passcode = passcode;

    let insertResult = await db
      .from("speaking_rooms")
      .insert(payload)
      .select("id")
      .single();

    if (insertResult.error && isMissingColumnError(String(insertResult.error.message || ""))) {
      const fallbackPayload = {
        title: d.title.trim(),
        topic: encodeRoomTopicMeta(d.topic.trim(), urlCheck.value, passcode),
        level: d.level,
        created_by: user.id,
        status: "open",
        is_recording_active: false,
      };
      insertResult = await db
        .from("speaking_rooms")
        .insert(fallbackPayload)
        .select("id")
        .single();
    }

    const { data: room, error } = insertResult;
    if (error || !room) {
      return NextResponse.json({ error: error?.message || "Oda açılamadı." }, { status: 400 });
    }

    await db.from("speaking_room_members").upsert({
      room_id: room.id,
      user_id: user.id,
      is_muted: false,
    });

    await logPlatformActivity({
      user,
      eventType: "SPEAKING_ROOM_CREATED",
      details: `Yeni Speaking Club odası açıldı: ${d.title} (${d.level})${urlCheck.value ? " [Canlı Link Eklendi]" : ""}`,
    });
    return NextResponse.json({ ok: true, id: room.id }, { status: 201 });
  }

  if (d.action === "update_room") {
    const { data: room } = await db
      .from("speaking_rooms")
      .select("*")
      .eq("id", d.roomId)
      .maybeSingle();
    if (!room) return NextResponse.json({ error: "Oda bulunamadı." }, { status: 404 });

    if (!isSuperAdmin(user) && String(room.created_by) !== user.id) {
      return NextResponse.json(
        { error: "Bu odayı yalnızca oluşturan öğretmen veya SuperAdmin düzenleyebilir." },
        { status: 403 }
      );
    }

    const existingParsed = parseRoomTopicMeta(
      String(room.topic || ""),
      room.meeting_url,
      room.meeting_passcode
    );

    let nextMeetingUrl = existingParsed.meetingUrl;
    let nextPasscode = existingParsed.meetingPasscode;
    const cleanTopic = d.topic !== undefined ? d.topic.trim() : existingParsed.topic;

    const updates: Record<string, unknown> = {};
    if (d.title !== undefined) updates.title = d.title.trim();
    if (d.topic !== undefined) updates.topic = cleanTopic;
    if (d.level !== undefined) updates.level = d.level;
    if (d.meetingUrl !== undefined) {
      const urlCheck = sanitizeMeetingUrl(d.meetingUrl);
      if (!urlCheck.valid) {
        return NextResponse.json(
          { error: "Geçersiz canlı ders bağlantısı. Lütfen https:// ile başlayan geçerli bir link girin." },
          { status: 422 }
        );
      }
      nextMeetingUrl = urlCheck.value;
      updates.meeting_url = urlCheck.value;
    }
    if (d.meetingPasscode !== undefined) {
      nextPasscode = normalizePasscode(d.meetingPasscode);
      updates.meeting_passcode = nextPasscode;
    }

    let { error } = await db
      .from("speaking_rooms")
      .update(updates)
      .eq("id", d.roomId);

    if (error && isMissingColumnError(String(error.message || ""))) {
      const fallbackUpdates: Record<string, unknown> = {
        topic: encodeRoomTopicMeta(cleanTopic, nextMeetingUrl, nextPasscode),
      };
      if (d.title !== undefined) fallbackUpdates.title = d.title.trim();
      if (d.level !== undefined) fallbackUpdates.level = d.level;

      const retry = await db
        .from("speaking_rooms")
        .update(fallbackUpdates)
        .eq("id", d.roomId);
      error = retry.error;
    }

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    await logPlatformActivity({
      user,
      eventType: "SPEAKING_ROOM_UPDATED",
      details: `Speaking Club odası güncellendi: ${d.title || room.title}`,
    });
    return NextResponse.json({ ok: true });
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
