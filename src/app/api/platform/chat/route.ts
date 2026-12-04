import { NextResponse, type NextRequest } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import {
  getDbClient,
  getSessionPlatformUser,
  isStaff,
  isSuperAdmin,
  logPlatformActivity,
  makeDirectTargetKey,
  type AuthenticatedPlatformUser,
} from "@/lib/supabase/platform-db";

async function canAccessConversation(
  db: SupabaseClient,
  user: AuthenticatedPlatformUser,
  scope: "DIRECT" | "CLASS" | "GROUP",
  targetId: string
): Promise<boolean> {
  if (isSuperAdmin(user)) return true;

  if (scope === "CLASS") {
    const [{ data: isStudent }, { data: isTeacher }, { data: cls }] = await Promise.all([
      db.from("class_students").select("student_id").eq("class_id", targetId).eq("student_id", user.id).maybeSingle(),
      db.from("class_teachers").select("teacher_id").eq("class_id", targetId).eq("teacher_id", user.id).maybeSingle(),
      db.from("classes").select("created_by").eq("id", targetId).maybeSingle(),
    ]);
    return Boolean(isStudent || isTeacher || (cls && String(cls.created_by) === user.id));
  }

  if (scope === "GROUP") {
    const [{ data: isMember }, { data: grp }] = await Promise.all([
      db.from("custom_group_members").select("user_id").eq("group_id", targetId).eq("user_id", user.id).maybeSingle(),
      db.from("custom_groups").select("created_by").eq("id", targetId).maybeSingle(),
    ]);
    return Boolean(isMember || (grp && String(grp.created_by) === user.id));
  }

  // DIRECT: verify target user exists, and students can ONLY message Teachers/SuperAdmin
  const { data: targetRoles } = await db
    .from("user_roles")
    .select("role")
    .eq("user_id", targetId);
  if (!targetRoles || targetRoles.length === 0) return false;

  if (isStaff(user)) return true;
  return targetRoles.some(
    (r: { role: string }) => r.role === "TEACHER" || r.role === "SUPER_ADMIN"
  );
}

export async function GET(req: NextRequest) {
  const user = await getSessionPlatformUser();
  if (!user) return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const scope = searchParams.get("scope");
  const targetId = searchParams.get("targetId");

  if (!scope || !targetId || !["DIRECT", "CLASS", "GROUP"].includes(scope)) {
    return NextResponse.json({ error: "Geçersiz konuşma parametreleri." }, { status: 400 });
  }

  const db = getDbClient();
  const allowed = await canAccessConversation(
    db,
    user,
    scope as "DIRECT" | "CLASS" | "GROUP",
    targetId
  );
  if (!allowed) {
    return NextResponse.json({ error: "Bu sohbete erişim yetkiniz bulunmuyor." }, { status: 403 });
  }
  const dbTarget = scope === "DIRECT" ? makeDirectTargetKey(user.id, targetId) : targetId;

  const { data: rows, error } = await db
    .from("chat_messages")
    .select("*")
    .eq("scope", scope)
    .eq("target_id", dbTarget)
    .order("created_at", { ascending: true })
    .limit(150);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  const senderIds = Array.from(
    new Set((rows || []).map((r: { sender_id: string }) => String(r.sender_id)))
  );
  const senderMap = new Map<string, { name: string; avatar: string | null }>();

  if (senderIds.length > 0) {
    const { data: senderRows } = await db
      .from("users")
      .select("id, display_name, avatar_url")
      .in("id", senderIds);
    for (const s of senderRows || []) {
      senderMap.set(String(s.id), {
        name: String(s.display_name || "Kullanıcı"),
        avatar: s.avatar_url ? String(s.avatar_url) : null,
      });
    }
  }

  const messages = (rows || []).map((r: Record<string, unknown>) => {
    const senderInfo = senderMap.get(String(r.sender_id));
    return {
      id: String(r.id),
      scope: String(r.scope),
      senderId: String(r.sender_id),
      senderName: senderInfo?.name || "Kullanıcı",
      senderAvatar: senderInfo?.avatar || null,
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
    };
  });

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
  const user = await getSessionPlatformUser();
  if (!user) return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz JSON." }, { status: 400 });
  }

  const parsed = chatActionSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: "Doğrulama hatası." }, { status: 422 });
  }

  const db = getDbClient();
  const d = parsed.data;
  const now = new Date().toISOString();

  if (d.action === "send_text") {
    const allowed = await canAccessConversation(db, user, d.scope, d.targetId);
    if (!allowed) {
      return NextResponse.json({ error: "Bu sohbete mesaj gönderme yetkiniz yok." }, { status: 403 });
    }
    const dbTarget = d.scope === "DIRECT" ? makeDirectTargetKey(user.id, d.targetId) : d.targetId;
    const { data: msg, error } = await db
      .from("chat_messages")
      .insert({
        scope: d.scope,
        target_id: dbTarget,
        sender_id: user.id,
        receiver_id: d.scope === "DIRECT" ? d.targetId : null,
        body: d.body.trim(),
      })
      .select("id")
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    if (d.scope === "DIRECT") {
      await db.from("notifications").insert({
        user_id: d.targetId,
        type: "new_message",
        payload: {
          title: `${user.name} size mesaj gönderdi`,
          body: d.body.trim().slice(0, 100),
        },
      });
    }

    await logPlatformActivity({
      user,
      eventType: "MESSAGE_SENT",
      details: `${d.scope} sohbetine mesaj gönderildi`,
    });
    return NextResponse.json({ ok: true, id: msg.id }, { status: 201 });
  }

  if (d.action === "send_pdf") {
    if (!isStaff(user)) {
      return NextResponse.json(
        { error: "Öğrenciler dosya gönderemez; PDF paylaşımı yalnızca öğretmenlere aittir." },
        { status: 403 }
      );
    }
    if (!(await canAccessConversation(db, user, d.scope, d.targetId))) {
      return NextResponse.json({ error: "Bu sohbete erişim yetkiniz yok." }, { status: 403 });
    }

    if (!isSuperAdmin(user)) {
      const { data: perm } = await db
        .from("teacher_permissions")
        .select("can_send_pdf")
        .eq("teacher_id", user.id)
        .maybeSingle();
      if (perm && !perm.can_send_pdf) {
        return NextResponse.json(
          { error: "SuperAdmin tarafından sohbet PDF gönderme yetkiniz kısıtlanmıştır." },
          { status: 403 }
        );
      }
    }

    const dbTarget = d.scope === "DIRECT" ? makeDirectTargetKey(user.id, d.targetId) : d.targetId;
    const { data: msg, error } = await db
      .from("chat_messages")
      .insert({
        scope: d.scope,
        target_id: dbTarget,
        sender_id: user.id,
        receiver_id: d.scope === "DIRECT" ? d.targetId : null,
        body: d.caption?.trim() || "PDF materyali paylaşıldı",
        pdf_url: d.pdfUrl,
        pdf_name: d.pdfName,
        pdf_size: d.pdfSize || "",
      })
      .select("id")
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    await logPlatformActivity({
      user,
      eventType: "CHAT_PDF_SENT",
      details: `${d.scope} sohbetine PDF gönderildi: ${d.pdfName}`,
    });
    return NextResponse.json({ ok: true, id: msg.id }, { status: 201 });
  }

  if (d.action === "start_call") {
    if (!isStaff(user)) {
      return NextResponse.json(
        { error: "Ders çağrısı yalnızca öğretmen veya yöneticiler tarafından başlatılabilir." },
        { status: 403 }
      );
    }
    if (!(await canAccessConversation(db, user, d.scope, d.targetId))) {
      return NextResponse.json({ error: "Bu sohbette ders çağrısı başlatma yetkiniz yok." }, { status: 403 });
    }

    if (!isSuperAdmin(user)) {
      const { data: perm } = await db
        .from("teacher_permissions")
        .select("can_start_lesson_call")
        .eq("teacher_id", user.id)
        .maybeSingle();
      if (perm && !perm.can_start_lesson_call) {
        return NextResponse.json(
          { error: "SuperAdmin tarafından ders çağrısı başlatma yetkiniz kısıtlanmıştır." },
          { status: 403 }
        );
      }
    }

    const { data: evt } = await db
      .from("events")
      .select("id, title")
      .eq("id", d.eventId)
      .maybeSingle();
    if (!evt) return NextResponse.json({ error: "Seçilen etkinlik bulunamadı." }, { status: 404 });

    let recipients: string[] = [];
    if (d.scope === "DIRECT") {
      recipients = [d.targetId];
    } else if (d.scope === "CLASS") {
      const { data: rows } = await db
        .from("class_students")
        .select("student_id")
        .eq("class_id", d.targetId);
      recipients = (rows || []).map((r: { student_id: string }) => String(r.student_id));
    } else if (d.scope === "GROUP") {
      const { data: rows } = await db
        .from("custom_group_members")
        .select("user_id")
        .eq("group_id", d.targetId);
      recipients = (rows || []).map((r: { user_id: string }) => String(r.user_id));
    }
    recipients = Array.from(new Set(recipients)).filter((id) => id !== user.id);

    const expiresAt = new Date(Date.now() + 60_000).toISOString();
    const { data: createdCall, error: callErr } = await db
      .from("lesson_calls")
      .insert({
        event_id: evt.id,
        event_title: evt.title,
        caller_id: user.id,
        scope: d.scope,
        target_id: d.targetId,
        status: "ringing",
        expires_at: expiresAt,
      })
      .select("id")
      .single();

    if (callErr) return NextResponse.json({ error: callErr.message }, { status: 400 });

    if (recipients.length > 0) {
      await db.from("lesson_call_receipts").upsert(
        recipients.map((uid) => ({
          call_id: createdCall.id,
          user_id: uid,
          status: "ringing",
          updated_at: now,
        })),
        { onConflict: "call_id,user_id" }
      );
    }

    const dbTarget = d.scope === "DIRECT" ? makeDirectTargetKey(user.id, d.targetId) : d.targetId;
    await db.from("chat_messages").insert({
      scope: d.scope,
      target_id: dbTarget,
      sender_id: user.id,
      receiver_id: d.scope === "DIRECT" ? d.targetId : null,
      body: `${evt.title} etkinliği için canlı ders çağrısı başlatıldı!`,
      lesson_call_id: createdCall.id,
      lesson_call_event_id: evt.id,
      lesson_call_event_title: evt.title,
    });

    await logPlatformActivity({
      user,
      eventType: "LESSON_CALL_STARTED",
      details: `${evt.title} için ${d.scope} ders çağrısı başlatıldı (${recipients.length} alıcı)`,
    });
    return NextResponse.json(
      { ok: true, callId: createdCall.id, recipientCount: recipients.length },
      { status: 201 }
    );
  }

  if (d.action === "respond_call") {
    await db
      .from("lesson_call_receipts")
      .update({ status: d.status, updated_at: now })
      .eq("call_id", d.callId)
      .eq("user_id", user.id);

    if (d.status === "answered") {
      const { data: callRow } = await db
        .from("lesson_calls")
        .select("event_id, event_title")
        .eq("id", d.callId)
        .maybeSingle();

      if (callRow?.event_id) {
        await db.from("event_attendances").upsert(
          {
            event_id: callRow.event_id,
            user_id: user.id,
            joined_at: now,
          },
          { onConflict: "event_id,user_id" }
        );
      }
      await logPlatformActivity({
        user,
        eventType: "LESSON_CALL_ANSWERED",
        details: `Ders çağrısına katılarak etkinliğe girdi (${callRow?.event_title || d.callId})`,
      });
    } else {
      await logPlatformActivity({
        user,
        eventType: "LESSON_CALL_DECLINED",
        details: `Ders çağrısı durumu: ${d.status}`,
      });
    }

    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Geçersiz işlem." }, { status: 400 });
}
