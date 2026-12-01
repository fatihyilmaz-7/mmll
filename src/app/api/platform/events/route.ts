import { NextResponse, type NextRequest } from "next/server";
import crypto from "node:crypto";
import { z } from "zod";
import { getDb } from "@/lib/db/sqlite";
import { getSessionUser, isStaff, logActivity } from "@/lib/auth/local-auth";

const DEFAULT_SVG_BY_TOPIC: Record<string, string> = {
  GAME: "/assets/event-defaults/game.svg",
  FILM: "/assets/event-defaults/film.svg",
  SPEAKING_CLUB: "/assets/event-defaults/speaking.svg",
  LESSON: "/assets/event-defaults/lesson.svg",
};

const eventActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("create"),
    title: z.string().min(3, "Başlık en az 3 karakter olmalıdır.").max(160),
    description: z.string().min(3, "Açıklama zorunludur.").max(1000),
    topic: z.enum(["GAME", "FILM", "SPEAKING_CLUB", "LESSON"]),
    delivery: z.enum(["INTERNAL_GAME", "SPEAKING_ROOM", "GOOGLE_MEET"]),
    targetLink: z.string().min(1, "Etkinlik linki veya hedefi zorunludur.").max(500),
    coverImageUrl: z.string().optional().nullable(),
    startsAt: z.string().min(1),
    audienceScope: z.enum(["ALL", "CLASS", "GROUP", "CUSTOM"]),
    audienceClassId: z.string().optional().nullable(),
    audienceGroupId: z.string().optional().nullable(),
    audienceStudentIds: z.array(z.string()).default([]),
    homeworkTitle: z.string().optional().nullable(),
    homeworkPdfUrl: z.string().optional().nullable(),
    homeworkPdfName: z.string().optional().nullable(),
  }),
  z.object({
    action: z.literal("join"),
    eventId: z.string().min(1),
  }),
  z.object({
    action: z.literal("attach_homework"),
    eventId: z.string().min(1),
    homeworkTitle: z.string().min(2).max(200),
    homeworkPdfUrl: z.string().min(1),
    homeworkPdfName: z.string().min(1),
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

  const parsed = eventActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Doğrulama hatası", details: parsed.error.flatten() }, { status: 422 });
  }

  const db = getDb();
  const now = new Date().toISOString();
  const data = parsed.data;

  if (data.action === "create") {
    if (!isStaff(user)) {
      return NextResponse.json({ error: "Etkinlik oluşturma yetkisi öğretmen ve yöneticilere aittir." }, { status: 403 });
    }

    const id = `evt-${crypto.randomUUID().slice(0, 8)}`;
    const cover = data.coverImageUrl && data.coverImageUrl.trim()
      ? data.coverImageUrl.trim()
      : DEFAULT_SVG_BY_TOPIC[data.topic];

    db.prepare(
      `
      INSERT INTO events (
        id, title, description, topic, delivery, target_link, cover_image_url, starts_at,
        created_by, audience_scope, audience_class_id, audience_group_id, audience_student_ids_json,
        homework_title, homework_pdf_url, homework_pdf_name, status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'scheduled', ?)
    `
    ).run(
      id,
      data.title.trim(),
      data.description.trim(),
      data.topic,
      data.delivery,
      data.targetLink.trim(),
      cover,
      new Date(data.startsAt).toISOString(),
      user.id,
      data.audienceScope,
      data.audienceClassId || null,
      data.audienceGroupId || null,
      JSON.stringify(data.audienceStudentIds || []),
      data.homeworkTitle?.trim() || null,
      data.homeworkPdfUrl || null,
      data.homeworkPdfName || null,
      now
    );

    logActivity({
      user,
      eventType: "EVENT_CREATED",
      details: `Yeni etkinlik oluşturuldu: ${data.title} (${data.topic} · ${data.audienceScope})`,
    });

    return NextResponse.json({ ok: true, id }, { status: 201 });
  }

  if (data.action === "join") {
    const evt = db.prepare("SELECT id, title FROM events WHERE id = ?").get(data.eventId) as
      | { id: string; title: string }
      | undefined;
    if (!evt) return NextResponse.json({ error: "Etkinlik bulunamadı." }, { status: 404 });

    db.prepare("INSERT OR IGNORE INTO event_attendances (event_id, user_id, joined_at) VALUES (?, ?, ?)").run(
      data.eventId,
      user.id,
      now
    );

    logActivity({
      user,
      eventType: "EVENT_JOINED",
      details: `${evt.title} etkinliğine katıldı`,
    });
    return NextResponse.json({ ok: true });
  }

  if (data.action === "attach_homework") {
    if (!isStaff(user)) {
      return NextResponse.json({ error: "Yetkisiz işlem." }, { status: 403 });
    }
    db.prepare(
      "UPDATE events SET homework_title = ?, homework_pdf_url = ?, homework_pdf_name = ? WHERE id = ?"
    ).run(data.homeworkTitle.trim(), data.homeworkPdfUrl, data.homeworkPdfName, data.eventId);

    logActivity({
      user,
      eventType: "EVENT_HOMEWORK_ATTACHED",
      details: `Etkinliğe ödev PDF eklendi: ${data.homeworkTitle}`,
    });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Geçersiz işlem." }, { status: 400 });
}
