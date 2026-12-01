import { NextResponse, type NextRequest } from "next/server";
import crypto from "node:crypto";
import { z } from "zod";
import { getDb } from "@/lib/db/sqlite";
import { getSessionUser, isStaff, logActivity } from "@/lib/auth/local-auth";

const speakingActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("join"), roomId: z.string().min(1), isMuted: z.boolean().optional() }),
  z.object({ action: z.literal("leave"), roomId: z.string().min(1) }),
  z.object({ action: z.literal("toggle_mute"), roomId: z.string().min(1), isMuted: z.boolean() }),
  z.object({
    action: z.literal("create_room"),
    title: z.string().min(3).max(120),
    topic: z.string().min(3).max(300),
    level: z.enum(["A1", "A2", "B1", "B2", "C1", "C2"]).default("B1"),
  }),
  z.object({
    action: z.literal("report_spam"),
    roomId: z.string().min(1),
    targetUserId: z.string().min(1),
    reason: z.string().min(2).max(200),
  }),
]);

export async function POST(req: NextRequest) {
  const user = getSessionUser();
  if (!user) return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz JSON." }, { status: 400 });
  }

  const parsed = speakingActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Doğrulama hatası", details: parsed.error.flatten() }, { status: 422 });
  }

  const db = getDb();
  const now = new Date().toISOString();
  const data = parsed.data;

  if (data.action === "join") {
    const room = db.prepare("SELECT id, title FROM speaking_rooms WHERE id = ?").get(data.roomId) as
      | { id: string; title: string }
      | undefined;
    if (!room) return NextResponse.json({ error: "Oda bulunamadı." }, { status: 404 });

    // Leave any previous speaking room first
    db.prepare("DELETE FROM speaking_room_members WHERE user_id = ?").run(user.id);
    db.prepare(
      "INSERT INTO speaking_room_members (room_id, user_id, is_muted, joined_at) VALUES (?, ?, ?, ?)"
    ).run(data.roomId, user.id, data.isMuted === false ? 0 : 1, now);

    logActivity({
      user,
      eventType: "SPEAKING_JOIN",
      details: `${room.title} sesli odasına katıldı`,
    });
    return NextResponse.json({ ok: true });
  }

  if (data.action === "leave") {
    db.prepare("DELETE FROM speaking_room_members WHERE room_id = ? AND user_id = ?").run(
      data.roomId,
      user.id
    );
    logActivity({
      user,
      eventType: "SPEAKING_LEAVE",
      details: `Sesli odadan ayrıldı (${data.roomId})`,
    });
    return NextResponse.json({ ok: true });
  }

  if (data.action === "toggle_mute") {
    db.prepare("UPDATE speaking_room_members SET is_muted = ? WHERE room_id = ? AND user_id = ?").run(
      data.isMuted ? 1 : 0,
      data.roomId,
      user.id
    );
    logActivity({
      user,
      eventType: data.isMuted ? "SPEAKING_MIC_MUTED" : "SPEAKING_MIC_UNMUTED",
      details: data.isMuted ? "Mikrofonunu sessize aldı" : "Mikrofonunu açtı",
    });
    return NextResponse.json({ ok: true, isMuted: data.isMuted });
  }

  if (data.action === "create_room") {
    if (!isStaff(user)) {
      return NextResponse.json({ error: "Oda açma yetkisi öğretmen ve yöneticilere aittir." }, { status: 403 });
    }
    const id = `room-${crypto.randomUUID().slice(0, 8)}`;
    db.prepare(
      "INSERT INTO speaking_rooms (id, title, topic, level, created_by, is_recording_active, status, created_at) VALUES (?, ?, ?, ?, ?, 0, 'open', ?)"
    ).run(id, data.title.trim(), data.topic.trim(), data.level, user.id, now);
    db.prepare(
      "INSERT INTO speaking_room_members (room_id, user_id, is_muted, joined_at) VALUES (?, ?, 0, ?)"
    ).run(id, user.id, now);

    logActivity({
      user,
      eventType: "SPEAKING_ROOM_CREATED",
      details: `Yeni Speaking Club odası açıldı: ${data.title}`,
    });
    return NextResponse.json({ ok: true, id }, { status: 201 });
  }

  if (data.action === "report_spam") {
    if (data.targetUserId === user.id) {
      return NextResponse.json({ error: "Kendinizi raporlayamazsınız." }, { status: 400 });
    }

    const reportId = `spam-${crypto.randomUUID().slice(0, 8)}`;
    db.prepare(
      "INSERT INTO speaking_spam_reports (id, room_id, reporter_id, target_user_id, reason, recording_started, created_at) VALUES (?, ?, ?, ?, ?, 1, ?)"
    ).run(reportId, data.roomId, user.id, data.targetUserId, data.reason, now);

    // Spec requirement: Any student spam report immediately activates room recording & alerts teachers!
    db.prepare("UPDATE speaking_rooms SET is_recording_active = 1 WHERE id = ?").run(data.roomId);

    const targetRow = db.prepare("SELECT name FROM users WHERE id = ?").get(data.targetUserId) as
      | { name: string }
      | undefined;

    logActivity({
      user,
      eventType: "SPAM_REPORTED_RECORDING_STARTED",
      details: `Spam bildirimi (${targetRow?.name || data.targetUserId}): ${data.reason} — Ders kaydı otomatik başlatıldı`,
    });

    return NextResponse.json({ ok: true, recordingStarted: true, reportId }, { status: 201 });
  }

  return NextResponse.json({ error: "Desteklenmeyen işlem." }, { status: 400 });
}
