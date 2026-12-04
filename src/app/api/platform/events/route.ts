import { NextResponse, type NextRequest } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { isExemptFromStudentRank } from "@/lib/ranks";
import {
  encodeEventDescMeta,
  isMissingColumnError,
} from "@/lib/supabase/room-meta";
import {
  getDbClient,
  getSessionPlatformUser,
  isStaff,
  isSuperAdmin,
  logPlatformActivity,
  type AuthenticatedPlatformUser,
} from "@/lib/supabase/platform-db";

async function canAccessEvent(
  db: SupabaseClient,
  user: AuthenticatedPlatformUser,
  evt: Record<string, unknown>
): Promise<boolean> {
  if (isSuperAdmin(user) || String(evt.created_by) === user.id) return true;
  if (String(evt.status) === "cancelled" || String(evt.status) === "draft") return false;
  const scope = String(evt.audience_scope || "ALL");
  if (scope === "ALL") return true;
  if (scope === "CUSTOM") {
    const ids = Array.isArray(evt.audience_student_ids)
      ? (evt.audience_student_ids as string[]).map(String)
      : [];
    return ids.includes(user.id);
  }
  if (scope === "CLASS" && evt.audience_class_id) {
    const [{ data: cs }, { data: ct }] = await Promise.all([
      db
        .from("class_students")
        .select("student_id")
        .eq("class_id", String(evt.audience_class_id))
        .eq("student_id", user.id)
        .maybeSingle(),
      db
        .from("class_teachers")
        .select("teacher_id")
        .eq("class_id", String(evt.audience_class_id))
        .eq("teacher_id", user.id)
        .maybeSingle(),
    ]);
    return Boolean(cs || ct);
  }
  if (scope === "GROUP" && evt.audience_group_id) {
    const { data: gm } = await db
      .from("custom_group_members")
      .select("user_id")
      .eq("group_id", String(evt.audience_group_id))
      .eq("user_id", user.id)
      .maybeSingle();
    return Boolean(gm);
  }
  return false;
}

const DEFAULT_SVG_BY_TOPIC: Record<string, string> = {
  GAME: "/assets/event-defaults/game.svg",
  FILM: "/assets/event-defaults/film.svg",
  SPEAKING_CLUB: "/assets/event-defaults/speaking.svg",
  LESSON: "/assets/event-defaults/lesson.svg",
};

function sanitizeExternalLink(raw: string): { value: string; valid: boolean } {
  const trimmed = raw.trim();
  const candidate =
    !/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(trimmed) && trimmed.includes(".")
      ? `https://${trimmed}`
      : trimmed;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return { value: trimmed, valid: false };
    }
    return { value: parsed.toString(), valid: true };
  } catch {
    return { value: trimmed, valid: false };
  }
}

const eventFields = {
  title: z.string().min(3, "Başlık en az 3 karakter olmalıdır.").max(200),
  description: z.string().min(3, "Açıklama zorunludur.").max(2000),
  topic: z.enum(["GAME", "FILM", "SPEAKING_CLUB", "LESSON"]),
  delivery: z.enum(["INTERNAL_GAME", "SPEAKING_ROOM", "GOOGLE_MEET"]),
  targetLink: z.string().min(1, "Etkinlik linki veya hedefi zorunludur.").max(500),
  meetingPasscode: z.string().max(64).optional().nullable(),
  coverImageUrl: z.string().optional().nullable(),
  startsAt: z.string().min(1),
  status: z.enum(["draft", "scheduled", "live", "ended", "cancelled"]).optional().default("scheduled"),
  audienceScope: z.enum(["ALL", "CLASS", "GROUP", "CUSTOM"]),
  audienceClassId: z.string().optional().nullable(),
  audienceGroupId: z.string().optional().nullable(),
  audienceStudentIds: z.array(z.string()).default([]),
  homeworkTitle: z.string().optional().nullable(),
  homeworkPdfUrl: z.string().optional().nullable(),
  homeworkPdfName: z.string().optional().nullable(),
};

const eventActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("create"),
    ...eventFields,
  }),
  z.object({
    action: z.literal("update"),
    eventId: z.string().min(1),
    ...eventFields,
  }),
  z.object({
    action: z.literal("delete"),
    eventId: z.string().min(1),
  }),
  z.object({
    action: z.literal("update_status"),
    eventId: z.string().min(1),
    status: z.enum(["draft", "scheduled", "live", "ended", "cancelled"]),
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
  z.object({
    action: z.literal("submit_homework"),
    eventId: z.string().min(1),
    answerText: z.string().min(1, "Cevap metni veya açıklama yazınız.").max(4000),
    attachmentUrl: z.string().optional().nullable(),
    attachmentName: z.string().optional().nullable(),
  }),
  z.object({
    action: z.literal("grade_homework"),
    submissionId: z.string().min(1),
    grade: z.number().int().min(0).max(100),
    teacherFeedback: z.string().max(2000).optional().default(""),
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

  const parsed = eventActionSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Doğrulama hatası." },
      { status: 422 }
    );
  }

  const db = getDbClient();
  const data = parsed.data;
  const now = new Date().toISOString();

  if (data.action === "create") {
    if (!isStaff(user)) {
      return NextResponse.json(
        { error: "Etkinlik oluşturma yetkisi öğretmen ve yöneticilere aittir." },
        { status: 403 }
      );
    }

    let normalizedLink = data.targetLink.trim();
    if (data.delivery === "GOOGLE_MEET") {
      const urlCheck = sanitizeExternalLink(normalizedLink);
      if (!urlCheck.valid) {
        return NextResponse.json(
          { error: "Geçersiz canlı ders linki. Lütfen https:// ile başlayan geçerli bir Google Meet, Zoom veya Teams linki girin." },
          { status: 422 }
        );
      }
      normalizedLink = urlCheck.value;
    }

    const cover =
      data.coverImageUrl && data.coverImageUrl.trim()
        ? data.coverImageUrl.trim()
        : DEFAULT_SVG_BY_TOPIC[data.topic];

    const passcode = data.meetingPasscode ? data.meetingPasscode.trim().slice(0, 64) : null;
    const insertPayload: Record<string, unknown> = {
      title: data.title.trim(),
      description: data.description.trim(),
      topic: data.topic,
      delivery: data.delivery,
      target_link: normalizedLink,
      cover_image_url: cover,
      starts_at: new Date(data.startsAt).toISOString(),
      status: data.status || "scheduled",
      created_by: user.id,
      audience_scope: data.audienceScope,
      audience_class_id: data.audienceScope === "CLASS" ? data.audienceClassId || null : null,
      audience_group_id: data.audienceScope === "GROUP" ? data.audienceGroupId || null : null,
      audience_student_ids: data.audienceScope === "CUSTOM" ? data.audienceStudentIds : [],
      homework_title: data.homeworkTitle?.trim() || null,
      homework_pdf_url: data.homeworkPdfUrl || null,
      homework_pdf_name: data.homeworkPdfName || null,
      updated_at: now,
    };
    if (passcode) insertPayload.meeting_passcode = passcode;

    let createRes = await db
      .from("events")
      .insert(insertPayload)
      .select("id")
      .single();

    if (createRes.error && isMissingColumnError(String(createRes.error.message || ""))) {
      const fallbackPayload = { ...insertPayload };
      delete fallbackPayload.meeting_passcode;
      fallbackPayload.description = encodeEventDescMeta(data.description.trim(), passcode);
      createRes = await db
        .from("events")
        .insert(fallbackPayload)
        .select("id")
        .single();
    }

    const { data: created, error } = createRes;
    if (error || !created) {
      return NextResponse.json({ error: error?.message || "Etkinlik oluşturulamadı." }, { status: 400 });
    }

    await logPlatformActivity({
      user,
      eventType: "EVENT_CREATED",
      details: `Yeni etkinlik oluşturuldu: ${data.title} (${data.topic} · ${data.audienceScope})`,
    });
    return NextResponse.json({ ok: true, id: created.id }, { status: 201 });
  }

  if (data.action === "update") {
    const { data: existing } = await db
      .from("events")
      .select("id, created_by, title")
      .eq("id", data.eventId)
      .maybeSingle();

    if (!existing) return NextResponse.json({ error: "Etkinlik bulunamadı." }, { status: 404 });

    // SUPER_ADMIN can edit ANY event; Teachers can edit their own events
    if (!isSuperAdmin(user) && String(existing.created_by) !== user.id) {
      return NextResponse.json(
        { error: "Yalnızca SuperAdmin tüm etkinlikleri düzenleyebilir; öğretmenler kendi etkinliklerini düzenler." },
        { status: 403 }
      );
    }

    let normalizedLink = data.targetLink.trim();
    if (data.delivery === "GOOGLE_MEET") {
      const urlCheck = sanitizeExternalLink(normalizedLink);
      if (!urlCheck.valid) {
        return NextResponse.json(
          { error: "Geçersiz canlı ders linki. Lütfen geçerli bir Google Meet, Zoom veya Teams linki girin." },
          { status: 422 }
        );
      }
      normalizedLink = urlCheck.value;
    }

    const cover =
      data.coverImageUrl && data.coverImageUrl.trim()
        ? data.coverImageUrl.trim()
        : DEFAULT_SVG_BY_TOPIC[data.topic];

    const passcode = data.meetingPasscode ? data.meetingPasscode.trim().slice(0, 64) : null;
    const updatePayload: Record<string, unknown> = {
      title: data.title.trim(),
      description: data.description.trim(),
      topic: data.topic,
      delivery: data.delivery,
      target_link: normalizedLink,
      cover_image_url: cover,
      starts_at: new Date(data.startsAt).toISOString(),
      status: data.status || "scheduled",
      audience_scope: data.audienceScope,
      audience_class_id: data.audienceScope === "CLASS" ? data.audienceClassId || null : null,
      audience_group_id: data.audienceScope === "GROUP" ? data.audienceGroupId || null : null,
      audience_student_ids: data.audienceScope === "CUSTOM" ? data.audienceStudentIds : [],
      homework_title: data.homeworkTitle?.trim() || null,
      homework_pdf_url: data.homeworkPdfUrl || null,
      homework_pdf_name: data.homeworkPdfName || null,
      updated_at: now,
    };
    if (data.meetingPasscode !== undefined) {
      if (passcode !== null) updatePayload.meeting_passcode = passcode;
    }

    let { error } = await db
      .from("events")
      .update(updatePayload)
      .eq("id", data.eventId);

    if (error && isMissingColumnError(String(error.message || ""))) {
      const fallbackUpdate = { ...updatePayload };
      delete fallbackUpdate.meeting_passcode;
      if (data.meetingPasscode !== undefined) {
        fallbackUpdate.description = encodeEventDescMeta(data.description.trim(), passcode);
      }
      const retry = await db
        .from("events")
        .update(fallbackUpdate)
        .eq("id", data.eventId);
      error = retry.error;
    }

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    await logPlatformActivity({
      user,
      eventType: "EVENT_UPDATED",
      details: `Etkinlik güncellendi: ${data.title} (${data.status})`,
    });
    return NextResponse.json({ ok: true });
  }

  if (data.action === "update_status") {
    const { data: existing } = await db
      .from("events")
      .select("id, created_by, title")
      .eq("id", data.eventId)
      .maybeSingle();

    if (!existing) return NextResponse.json({ error: "Etkinlik bulunamadı." }, { status: 404 });
    if (!isSuperAdmin(user) && String(existing.created_by) !== user.id) {
      return NextResponse.json({ error: "Etkinlik durumunu değiştirme yetkiniz yok." }, { status: 403 });
    }

    const { error } = await db
      .from("events")
      .update({ status: data.status, updated_at: now })
      .eq("id", data.eventId);

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    await logPlatformActivity({
      user,
      eventType: "EVENT_STATUS_CHANGED",
      details: `${existing.title} etkinlik durumu değiştirildi: ${data.status}`,
    });
    return NextResponse.json({ ok: true });
  }

  if (data.action === "delete") {
    const { data: existing } = await db
      .from("events")
      .select("id, created_by, title")
      .eq("id", data.eventId)
      .maybeSingle();

    if (!existing) return NextResponse.json({ error: "Etkinlik bulunamadı." }, { status: 404 });

    // SUPER_ADMIN can delete ANY event; creator teacher can delete their own
    if (!isSuperAdmin(user) && String(existing.created_by) !== user.id) {
      return NextResponse.json(
        { error: "Bu etkinliği silme yetkiniz yok." },
        { status: 403 }
      );
    }

    const { error } = await db.from("events").delete().eq("id", data.eventId);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    await logPlatformActivity({
      user,
      eventType: "EVENT_DELETED",
      details: `Etkinlik silindi: ${existing.title}`,
    });
    return NextResponse.json({ ok: true });
  }

  if (data.action === "join") {
    const { data: evt } = await db
      .from("events")
      .select("id, title, created_by, status, audience_scope, audience_class_id, audience_group_id, audience_student_ids")
      .eq("id", data.eventId)
      .maybeSingle();
    if (!evt) return NextResponse.json({ error: "Etkinlik bulunamadı." }, { status: 404 });
    if (!(await canAccessEvent(db, user, evt))) {
      return NextResponse.json({ error: "Bu etkinliğe katılma yetkiniz bulunmuyor." }, { status: 403 });
    }

    const { data: existingJoin } = await db
      .from("event_attendances")
      .select("event_id")
      .eq("event_id", data.eventId)
      .eq("user_id", user.id)
      .maybeSingle();

    await db.from("event_attendances").upsert(
      {
        event_id: data.eventId,
        user_id: user.id,
        joined_at: now,
      },
      { onConflict: "event_id,user_id" }
    );

    let awardedXp = 0;
    if (!existingJoin && !isExemptFromStudentRank(user.roles)) {
      awardedXp = 1_000;
      const { data: curUser } = await db
        .from("users")
        .select("xp_points")
        .eq("id", user.id)
        .maybeSingle();
      const newXp = Math.max(0, Number(curUser?.xp_points ?? user.xpPoints ?? 0)) + awardedXp;
      await db.from("users").update({ xp_points: newXp }).eq("id", user.id);
    }

    await logPlatformActivity({
      user,
      eventType: "EVENT_JOINED",
      details: `${evt.title} etkinliğine katıldı${awardedXp ? ` (+${awardedXp} XP)` : ""}`,
    });
    return NextResponse.json({ ok: true, awardedXp });
  }

  if (data.action === "attach_homework") {
    if (!isStaff(user)) {
      return NextResponse.json({ error: "Yetkisiz işlem." }, { status: 403 });
    }
    const { data: existingEvt } = await db
      .from("events")
      .select("id, created_by")
      .eq("id", data.eventId)
      .maybeSingle();
    if (!existingEvt) return NextResponse.json({ error: "Etkinlik bulunamadı." }, { status: 404 });
    if (!isSuperAdmin(user) && String(existingEvt.created_by) !== user.id) {
      return NextResponse.json({ error: "Bu etkinliğe ödev ekleme yetkiniz yok." }, { status: 403 });
    }

    const { error } = await db
      .from("events")
      .update({
        homework_title: data.homeworkTitle.trim(),
        homework_pdf_url: data.homeworkPdfUrl,
        homework_pdf_name: data.homeworkPdfName,
        updated_at: now,
      })
      .eq("id", data.eventId);

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    await logPlatformActivity({
      user,
      eventType: "EVENT_HOMEWORK_ATTACHED",
      details: `Etkinliğe ödev PDF eklendi: ${data.homeworkTitle}`,
    });
    return NextResponse.json({ ok: true });
  }

  if (data.action === "submit_homework") {
    const { data: evt } = await db
      .from("events")
      .select("id, created_by, status, audience_scope, audience_class_id, audience_group_id, audience_student_ids")
      .eq("id", data.eventId)
      .maybeSingle();
    if (!evt) return NextResponse.json({ error: "Etkinlik bulunamadı." }, { status: 404 });
    if (!(await canAccessEvent(db, user, evt))) {
      return NextResponse.json({ error: "Bu etkinlik ödevine erişim yetkiniz yok." }, { status: 403 });
    }

    const { error } = await db.from("homework_submissions").upsert(
      {
        event_id: data.eventId,
        student_id: user.id,
        answer_text: data.answerText.trim(),
        attachment_url: data.attachmentUrl || null,
        attachment_name: data.attachmentName || null,
        submitted_at: now,
      },
      { onConflict: "event_id,student_id" }
    );

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    await logPlatformActivity({
      user,
      eventType: "HOMEWORK_SUBMITTED",
      details: `Etkinlik ödevi teslim edildi (${data.eventId})`,
    });
    return NextResponse.json({ ok: true }, { status: 201 });
  }

  if (data.action === "grade_homework") {
    if (!isStaff(user)) {
      return NextResponse.json({ error: "Notlandırma yalnızca eğitmenlere aittir." }, { status: 403 });
    }

    const { data: sub, error } = await db
      .from("homework_submissions")
      .update({
        grade: data.grade,
        teacher_feedback: data.teacherFeedback.trim() || null,
        graded_by: user.id,
        graded_at: now,
      })
      .eq("id", data.submissionId)
      .select("student_id")
      .maybeSingle();

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    if (sub?.student_id) {
      await db.from("notifications").insert({
        user_id: sub.student_id,
        type: "system",
        payload: {
          title: `Ödeviniz Değerlendirildi: ${data.grade}/100`,
          body: data.teacherFeedback || "Eğitmeniniz ödevinizi puanladı.",
        },
      });
    }

    await logPlatformActivity({
      user,
      eventType: "HOMEWORK_GRADED",
      details: `Ödev puanlandı: ${data.grade}/100`,
    });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Geçersiz işlem." }, { status: 400 });
}
