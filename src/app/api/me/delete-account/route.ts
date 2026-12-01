import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { revokeAllUserSessions } from "@/lib/auth/session-service";
import { recordAuditLog } from "@/lib/audit/logger";

const deleteSchema = z.object({
  reason: z.string().max(500).optional(),
  confirmText: z.literal("DELETE", {
    errorMap: () => ({ message: "Onaylamak için 'DELETE' yazmalısınız." }),
  }),
});

/**
 * POST /api/me/delete-account
 * Initiates KVKK/GDPR 30-day account deletion request & revokes active sessions (T-0148).
 */
export async function POST(req: NextRequest) {
  const supabase = createServerSupabaseClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz JSON." }, { status: 400 });
  }

  const parsed = deleteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Doğrulama hatası", details: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  const scheduledPurgeAt = new Date(Date.now() + 30 * 86400_000).toISOString();
  const admin = createAdminClient() as any;

  const { data: requestRow, error: insertError } = await admin
    .from("account_deletion_requests")
    .insert({
      user_id: user.id,
      reason: parsed.data.reason ?? null,
      status: "pending",
      scheduled_purge_at: scheduledPurgeAt,
    })
    .select("*")
    .single();

  if (insertError) {
    return NextResponse.json({ error: insertError.message }, { status: 400 });
  }

  // Soft-mark user suspended & revoke all active sessions
  await admin
    .from("users")
    .update({ status: "suspended", deleted_at: new Date().toISOString() })
    .eq("id", user.id);

  await revokeAllUserSessions(user.id);

  await recordAuditLog({
    actorId: user.id,
    action: "USER_SUSPENDED",
    targetType: "ACCOUNT_DELETION_REQUEST",
    targetId: requestRow.id,
    metadata: { scheduled_purge_at: scheduledPurgeAt },
  });

  await supabase.auth.signOut();

  return NextResponse.json({
    ok: true,
    scheduled_purge_at: scheduledPurgeAt,
    message: "Hesap silme talebiniz alındı. Verileriniz 30 gün sonunda kalıcı olarak silinecektir.",
  });
}

/**
 * DELETE /api/me/delete-account
 * Cancels a pending deletion request within the 30-day grace window.
 */
export async function DELETE() {
  const supabase = createServerSupabaseClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });

  const admin = createAdminClient() as any;
  await admin
    .from("account_deletion_requests")
    .update({ status: "cancelled", updated_at: new Date().toISOString() })
    .eq("user_id", user.id)
    .eq("status", "pending");

  await admin
    .from("users")
    .update({ status: "active", deleted_at: null })
    .eq("id", user.id);

  return NextResponse.json({ ok: true, message: "Hesap silme talebi iptal edildi." });
}
