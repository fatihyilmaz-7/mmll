import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { hashToken } from "@/lib/auth/token";
import { recordAuditLog } from "@/lib/audit/logger";

const acceptSchema = z.object({
  token: z.string().min(1, "Davetiye token'ı zorunludur."),
});

/**
 * Accept Invitation API for Authenticated Users (POST /api/invitations/accept)
 * Auto-enrolls the logged-in user into the invitation's class or group.
 */
export async function POST(req: NextRequest) {
  const supabase = createServerSupabaseClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return NextResponse.json({ error: "Yetkisiz erişim. Lütfen giriş yapınız." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz istek gövdesi." }, { status: 400 });
  }

  const parsed = acceptSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Doğrulama hatası", details: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  const tokenHash = hashToken(parsed.data.token);
  const admin = createAdminClient() as any;

  const { data: invite, error: inviteError } = await admin
    .from("invitations")
    .select("*")
    .eq("token_hash", tokenHash)
    .maybeSingle();

  if (inviteError || !invite) {
    return NextResponse.json({ error: "Geçersiz davetiye bağlantısı." }, { status: 404 });
  }

  if (invite.used_at) {
    return NextResponse.json({ error: "Bu davetiye daha önce kullanılmış." }, { status: 410 });
  }

  if (new Date(invite.expires_at) < new Date()) {
    return NextResponse.json({ error: "Bu davetiyenin süresi dolmuş." }, { status: 410 });
  }

  // Auto-enroll into class if present
  if (invite.class_id) {
    await admin.from("class_students").upsert(
      {
        class_id: invite.class_id,
        student_id: user.id,
        joined_at: new Date().toISOString(),
      },
      { onConflict: "class_id,student_id" }
    );
  }

  // Auto-enroll into group if present
  if (invite.group_id) {
    await admin.from("group_members").upsert(
      {
        group_id: invite.group_id,
        user_id: user.id,
        joined_at: new Date().toISOString(),
      },
      { onConflict: "group_id,user_id" }
    );
  }

  // Mark invitation used
  await admin
    .from("invitations")
    .update({ used_at: new Date().toISOString() })
    .eq("id", invite.id);

  // Record audit log
  await recordAuditLog({
    actorId: user.id,
    action: "INVITATION_ACCEPTED",
    targetType: "INVITATION",
    targetId: invite.id,
    metadata: {
      class_id: invite.class_id,
      group_id: invite.group_id,
    },
  });

  return NextResponse.json({
    message: "Davetiye başarıyla kabul edildi ve sınıfa katılım sağlandı.",
    class_id: invite.class_id,
    group_id: invite.group_id,
  });
}
