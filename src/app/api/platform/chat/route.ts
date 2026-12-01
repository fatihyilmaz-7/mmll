import { NextResponse, type NextRequest } from "next/server";
import crypto from "node:crypto";
import { z } from "zod";
import { getDb, makeDirectTargetKey } from "@/lib/db/sqlite";
import { getSessionUser, isStaff, isSuperAdmin, logActivity } from "@/lib/auth/local-auth";

/**
 * GET /api/platform/chat?scope=DIRECT|CLASS|GROUP&targetId=...
 * Fetches real persisted messages for the active WhatsApp-style conversation.
 */
export async function GET(req: NextRequest) {
  const user = getSessionUser();
  if (!user) return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const scope = searchParams.get("scope");
  const targetId = searchParams.get("targetId");

  if (!scope || !targetId || !["DIRECT", "CLASS", "GROUP"].includes(scope)) {
    return NextResponse.json({ error: "Geçersiz konuşma parametreleri." }, { status: 400 });
  }

  const db = getDb();
  const dbTarget = scope === "DIRECT" ? makeDirectTargetKey(user.id, targetId) : targetId;

  const rows = db
    .prepare(
      `
      SELECT m.*, u.name AS sender_name, u.avatar_url AS sender_avatar
      FROM chat_messages m
      JOIN users u ON u.id = m.sender_id
      WHERE m.scope = ? AND m.target_id = ?
      ORDER BY m.created_at ASC
      LIMIT 150
    `
    )
    .all(scope, dbTarget) as Array<Record<string, unknown>>;

  const messages = rows.map((r) => ({
    id: String(r.id),
    scope: String(r.scope),
    senderId: String(r.sender_id),
    senderName: String(r.sender_name),
    senderAvatar: r.sender_avatar ? String(r.sender_avatar) : null,
    body: r.body ? String(r.body) : null,
    pdf: r.pdf_url
      ? {
          url: String(r.pdf_url),
          name: String(r.pdf_name || "document.pdf"),
          size: String(r.pdf_size || ""),
        }
      : null,
    lessonCall: r.lesson_call_id
      ? {
          callId: String(r.lesson_call_id),
          eventId: String(r.lesson_call_event_id),
          eventTitle: String(r.lesson_call_event_title),
        }
      : null,
    createdAt: String(r.created_at),
  }));

  return NextResponse.json({ messages });
}

const chatActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("send_text"),
    scope: z.enum(["DIRECT", "CLASS", "GROUP"]),
    targetId: z.string().min(1),
    body: z.string().min(1).max(3000),
  }),
  z.object({
    action: z.literal("send_pdf"),
    scope: z.enum(["DIRECT", "CLASS", "GROUP"]),
    targetId: z.string().min(1),
    pdfUrl: z.string().min(1),
    pdfName: z.string().min(1),
    pdfSize: z.string().optional().default(""),
    caption: z.string().max(500).optional(),
  }),
  z.object({
    action: z.literal("start_call"),
    scope: z.enum(["DIRECT", "CLASS", "GROUP"]),
    targetId: z.string().min(1),
    eventId: z.string().min(1),
  }),
  z.object({
    action: z.literal("respond_call"),
    callId: z.string().min(1),
    status: z.enum(["answered", "declined", "missed"]),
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

  const parsed = chatActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Doğrulama hatası", details: parsed.error.flatten() }, { status: 422 });
  }

  const db = getDb();
  const now = new Date().toISOString();
  const d = parsed.data;

  if (d.action === "send_text") {
    const id = `msg-${crypto.randomUUID().slice(0, 10)}`;
    const dbTarget = d.scope === "DIRECT" ? makeDirectTargetKey(user.id, d.targetId) : d.targetId;
    db.prepare(
      "INSERT INTO chat_messages (id, scope, target_id, sender_id, receiver_id, body, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
    ).run(id, d.scope, dbTarget, user.id, d.scope === "DIRECT" ? d.targetId : null, d.body.trim(), now);

    logActivity({
      user,
      eventType: "MESSAGE_SENT",
      details: `${d.scope} sohbetine mesaj gönderildi`,
    });
    return NextResponse.json({ ok: true, id }, { status: 201 });
  }

  if (d.action === "send_pdf") {
    if (!isStaff(user)) {
      return NextResponse.json(
        { error: "Öğrenciler dosya gönderemez; PDF paylaşımı yalnızca öğretmenlere aittir." },
        { status: 403 }
      );
    }
    if (!isSuperAdmin(user)) {
      const perm = db
        .prepare("SELECT can_send_pdf FROM teacher_permissions WHERE teacher_id = ?")
        .get(user.id) as { can_send_pdf?: number } | undefined;
      if (perm && !perm.can_send_pdf) {
        return NextResponse.json(
          { error: "SuperAdmin tarafından sohbet PDF gönderme yetkiniz kısıtlanmıştır." },
          { status: 403 }
        );
      }
    }

    const id = `msg-${crypto.randomUUID().slice(0, 10)}`;
    const dbTarget = d.scope === "DIRECT" ? makeDirectTargetKey(user.id, d.targetId) : d.targetId;
    db.prepare(
      "INSERT INTO chat_messages (id, scope, target_id, sender_id, receiver_id, body, pdf_url, pdf_name, pdf_size, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
    ).run(
      id,
      d.scope,
      dbTarget,
      user.id,
      d.scope === "DIRECT" ? d.targetId : null,
      d.caption?.trim() || "PDF materyali paylaşıldı",
      d.pdfUrl,
      d.pdfName,
      d.pdfSize || "",
      now
    );

    logActivity({
      user,
      eventType: "CHAT_PDF_SENT",
      details: `${d.scope} sohbetine PDF gönderildi: ${d.pdfName}`,
    });
    return NextResponse.json({ ok: true, id }, { status: 201 });
  }

  if (d.action === "start_call") {
    if (!isStaff(user)) {
      return NextResponse.json(
        { error: "Ders çağrısı yalnızca öğretmen veya yöneticiler tarafından başlatılabilir." },
        { status: 403 }
      );
    }
    if (!isSuperAdmin(user)) {
      const perm = db
        .prepare("SELECT can_start_lesson_call FROM teacher_permissions WHERE teacher_id = ?")
        .get(user.id) as { can_start_lesson_call?: number } | undefined;
      if (perm && !perm.can_start_lesson_call) {
        return NextResponse.json(
          { error: "SuperAdmin tarafından ders çağrısı başlatma yetkiniz kısıtlanmıştır." },
          { status: 403 }
        );
      }
    }

    const evt = db.prepare("SELECT id, title FROM events WHERE id = ?").get(d.eventId) as
      | { id: string; title: string }
      | undefined;
    if (!evt) return NextResponse.json({ error: "Seçilen etkinlik bulunamadı." }, { status: 404 });

    let recipients: string[] = [];
    if (d.scope === "DIRECT") {
      recipients = [d.targetId];
    } else if (d.scope === "CLASS") {
      const rows = db
        .prepare("SELECT student_id FROM class_students WHERE class_id = ?")
        .all(d.targetId) as Array<{ student_id: string }>;
      recipients = rows.map((r) => r.student_id);
    } else if (d.scope === "GROUP") {
      const rows = db
        .prepare("SELECT user_id FROM custom_group_members WHERE group_id = ?")
        .all(d.targetId) as Array<{ user_id: string }>;
      recipients = rows.map((r) => r.user_id);
    }

    recipients = Array.from(new Set(recipients)).filter((id) => id !== user.id);

    const callId = `call-${crypto.randomUUID().slice(0, 10)}`;
    const expiresAt = new Date(Date.now() + 60_000).toISOString();

    db.prepare(
      "INSERT INTO lesson_calls (id, event_id, event_title, caller_id, scope, target_id, status, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?, 'ringing', ?, ?)"
    ).run(callId, evt.id, evt.title, user.id, d.scope, d.targetId, expiresAt, now);

    const insertReceipt = db.prepare(
      "INSERT OR REPLACE INTO lesson_call_receipts (call_id, user_id, status, updated_at) VALUES (?, ?, 'ringing', ?)"
    );
    for (const rId of recipients) {
      insertReceipt.run(callId, rId, now);
    }

    // Also drop a clickable Lesson Call card into the chat thread
    const msgId = `msg-${crypto.randomUUID().slice(0, 10)}`;
    const dbTarget = d.scope === "DIRECT" ? makeDirectTargetKey(user.id, d.targetId) : d.targetId;
    db.prepare(
      "INSERT INTO chat_messages (id, scope, target_id, sender_id, receiver_id, body, lesson_call_id, lesson_call_event_id, lesson_call_event_title, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
    ).run(
      msgId,
      d.scope,
      dbTarget,
      user.id,
      d.scope === "DIRECT" ? d.targetId : null,
      `${evt.title} etkinliği için ders çağrısı başlatıldı!`,
      callId,
      evt.id,
      evt.title,
      now
    );

    logActivity({
      user,
      eventType: "LESSON_CALL_STARTED",
      details: `${evt.title} için ${d.scope} ders çağrısı başlatıldı (${recipients.length} öğrenci çalıyor)`,
    });

    return NextResponse.json({ ok: true, callId, recipientCount: recipients.length }, { status: 201 });
  }

  if (d.action === "respond_call") {
    db.prepare(
      "UPDATE lesson_call_receipts SET status = ?, updated_at = ? WHERE call_id = ? AND user_id = ?"
    ).run(d.status, now, d.callId, user.id);

    if (d.status === "answered") {
      const callRow = db.prepare("SELECT event_id, event_title FROM lesson_calls WHERE id = ?").get(d.callId) as
        | { event_id: string; event_title: string }
        | undefined;
      if (callRow) {
        db.prepare("INSERT OR IGNORE INTO event_attendances (event_id, user_id, joined_at) VALUES (?, ?, ?)").run(
          callRow.event_id,
          user.id,
          now
        );
      }
      logActivity({
        user,
        eventType: "LESSON_CALL_ANSWERED",
        details: `Ders çağrısını yanıtlayarak etkinliğe katıldı (${callRow?.event_title || d.callId})`,
      });
    } else {
      logActivity({
        user,
        eventType: "LESSON_CALL_DECLINED",
        details: `Ders çağrısı durumu: ${d.status}`,
      });
    }

    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Geçersiz işlem." }, { status: 400 });
}
