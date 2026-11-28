import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { hashToken } from "@/lib/auth/token";

/**
 * Validate Invitation Token API (GET /api/invitations/validate?token=...)
 * Public endpoint to inspect invitation metadata before registration or acceptance.
 */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const token = searchParams.get("token");

  if (!token) {
    return NextResponse.json({ error: "Token parametresi zorunludur." }, { status: 400 });
  }

  const tokenHash = hashToken(token);
  const admin = createAdminClient() as any;

  const { data: invite, error } = await admin
    .from("invitations")
    .select(`
      id,
      role,
      class_id,
      group_id,
      expires_at,
      used_at,
      creator:users!created_by(display_name, email)
    `)
    .eq("token_hash", tokenHash)
    .maybeSingle();

  if (error || !invite) {
    return NextResponse.json({ valid: false, error: "Geçersiz davetiye bağlantısı." }, { status: 404 });
  }

  if (invite.used_at) {
    return NextResponse.json(
      { valid: false, error: "Bu davetiye daha önce kullanılmış." },
      { status: 410 }
    );
  }

  if (new Date(invite.expires_at) < new Date()) {
    return NextResponse.json(
      { valid: false, error: "Bu davetiyenin süresi dolmuş." },
      { status: 410 }
    );
  }

  let className: string | null = null;
  if (invite.class_id) {
    const { data: cls } = await admin
      .from("classes")
      .select("name")
      .eq("id", invite.class_id)
      .maybeSingle();
    className = cls?.name || null;
  }

  let groupName: string | null = null;
  if (invite.group_id) {
    const { data: grp } = await admin
      .from("groups")
      .select("name")
      .eq("id", invite.group_id)
      .maybeSingle();
    groupName = grp?.name || null;
  }

  return NextResponse.json({
    valid: true,
    role: invite.role,
    class_id: invite.class_id,
    class_name: className,
    group_id: invite.group_id,
    group_name: groupName,
    invited_by: invite.creator?.display_name || "Öğretmen",
    expires_at: invite.expires_at,
  });
}
