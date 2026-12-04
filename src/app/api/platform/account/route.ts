import { createHash, randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  getDbClient,
  getServerAuthClient,
  getSessionPlatformUser,
  logPlatformActivity,
} from "@/lib/supabase/platform-db";
import { createAdminClient } from "@/lib/supabase/admin";
import { hasSupabaseSecretKey } from "@/lib/supabase/env";

const accountActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("freeze_15_days"),
    confirmText: z.literal("DONDUR", {
      errorMap: () => ({ message: "Onaylamak için büyük harflerle DONDUR yazınız." }),
    }),
    reason: z.string().max(400).optional(),
  }),
  z.object({
    action: z.literal("destroy_personal_data"),
    confirmText: z.literal("YOK ET", {
      errorMap: () => ({ message: "Onaylamak için büyük harflerle YOK ET yazınız." }),
    }),
    reason: z.string().max(400).optional(),
  }),
]);

export async function POST(req: NextRequest) {
  const user = await getSessionPlatformUser();
  if (!user) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz JSON verisi." }, { status: 400 });
  }

  const parsed = accountActionSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Doğrulama hatası." },
      { status: 422 }
    );
  }

  const db = getDbClient();
  const authClient = getServerAuthClient();
  const now = new Date().toISOString();
  const d = parsed.data;

  if (d.action === "freeze_15_days") {
    const frozenUntilIso = new Date(Date.now() + 15 * 86_400_000).toISOString();

    if (hasSupabaseSecretKey()) {
      const admin = createAdminClient();
      const { data: authRes } = await admin.auth.admin.getUserById(user.id);
      await admin.auth.admin
        .updateUserById(user.id, {
          app_metadata: {
            ...(authRes?.user?.app_metadata || {}),
            frozen_until: frozenUntilIso,
            frozen_at: now,
            freeze_reason: d.reason?.trim() || null,
          },
        })
        .catch(() => null);
    }

    const { error: dbErr } = await db
      .from("users")
      .update({
        status: "frozen",
        frozen_until: frozenUntilIso,
        updated_at: now,
      } as Record<string, unknown>)
      .eq("id", user.id);

    // Graceful fallback if DB hasn't applied migration 036 yet
    if (dbErr) {
      await db
        .from("users")
        .update({ status: "suspended", updated_at: now })
        .eq("id", user.id);
    }

    await logPlatformActivity({
      user,
      eventType: "ACCOUNT_FROZEN_15_DAYS",
      details: `Hesap 15 gün boyunca donduruldu (Bitiş: ${frozenUntilIso.slice(0, 10)})`,
    });

    await authClient.auth.signOut().catch(() => null);

    return NextResponse.json({
      ok: true,
      frozenUntil: frozenUntilIso,
      message: `Hesabınız 15 gün boyunca donduruldu (${new Date(frozenUntilIso).toLocaleDateString("tr-TR")} tarihine kadar pasif kalacaktır).`,
    });
  }

  if (d.action === "destroy_personal_data") {
    const erasedTag = createHash("sha256").update(user.id).digest("hex").slice(0, 12);
    const anonymizedEmail = `erased-${erasedTag}@anonymized.invalid`;

    // Best-effort clean storage avatar if stored under Supabase public uploads bucket
    if (user.avatarUrl && user.avatarUrl.includes("/storage/v1/object/public/uploads/")) {
      const pathPart = user.avatarUrl.split("/storage/v1/object/public/uploads/")[1];
      if (pathPart) {
        await db.storage.from("uploads").remove([decodeURIComponent(pathPart)]).catch(() => null);
      }
    }

    // Purge user-scoped records & personal data across application tables
    await Promise.all([
      db.from("class_students").delete().eq("student_id", user.id),
      db.from("class_teachers").delete().eq("teacher_id", user.id),
      db.from("custom_group_members").delete().eq("user_id", user.id),
      db.from("speaking_room_members").delete().eq("user_id", user.id),
      db.from("speaking_spam_reports").delete().eq("reporter_id", user.id),
      db.from("event_attendances").delete().eq("user_id", user.id),
      db.from("homework_submissions").delete().eq("student_id", user.id),
      db.from("vocabulary_mastery").delete().eq("user_id", user.id),
      db.from("lesson_progress").delete().eq("user_id", user.id),
      db.from("game_results").delete().eq("user_id", user.id),
      db.from("chat_messages").delete().eq("sender_id", user.id),
      db.from("chat_messages").delete().eq("receiver_id", user.id),
      db.from("notifications").delete().eq("user_id", user.id),
      db.from("lesson_call_receipts").delete().eq("user_id", user.id),
      db.from("lesson_calls").delete().eq("caller_id", user.id),
      db.from("teacher_permissions").delete().eq("teacher_id", user.id),
      db.from("user_roles").delete().eq("user_id", user.id),
      db.from("activity_logs").delete().eq("user_id", user.id),
    ]);

    // Scrub PII on public.users first (always succeeds even if immutable audit_logs prevent hard row DELETE)
    await db
      .from("users")
      .update({
        email: anonymizedEmail,
        display_name: "Silinmiş Kullanıcı",
        first_name: null,
        last_name: null,
        avatar_url: null,
        target_language: "",
        three_month_goal: "",
        xp_points: 0,
        streak_days: 0,
        status: "suspended",
        deleted_at: now,
        updated_at: now,
      })
      .eq("id", user.id);

    if (hasSupabaseSecretKey()) {
      const admin = createAdminClient();
      const { error: deleteErr } = await admin.auth.admin.deleteUser(user.id);
      if (deleteErr) {
        // Fallback if immutable audit_logs FK prevents deleting auth.users cascade:
        // completely overwrite Auth PII & lock permanently with 48-byte random credential
        await admin.auth.admin
          .updateUserById(user.id, {
            email: anonymizedEmail,
            password: randomBytes(48).toString("hex"),
            ban_duration: "876000h",
            user_metadata: {},
            app_metadata: { erased: true, erased_at: now },
          })
          .catch(() => null);
      }
    }

    await authClient.auth.signOut().catch(() => null);

    return NextResponse.json({
      ok: true,
      message: "Tüm kişisel bilgileriniz yok edildi ve hesabınız kalıcı olarak kapatıldı.",
    });
  }

  return NextResponse.json({ error: "Geçersiz işlem." }, { status: 400 });
}
