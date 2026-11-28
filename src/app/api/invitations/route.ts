import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getUserProfile } from "@/lib/db/profiles";
import { canAccessClass } from "@/lib/auth/scope";
import { generateToken, hashToken } from "@/lib/auth/token";
import { recordAuditLog } from "@/lib/audit/logger";

const createInviteSchema = z.object({
  role: z.enum(["STUDENT", "TEACHER"]).default("STUDENT"),
  classId: z.string().uuid("Geçerli bir sınıf ID'si giriniz.").optional().nullable(),
  groupId: z.string().uuid("Geçerli bir grup ID'si giriniz.").optional().nullable(),
  expiresInDays: z.number().min(1).max(30).default(7),
});

/**
 * List Invitations API (GET /api/invitations)
 */
export async function GET(req: NextRequest) {
  const supabase = createServerSupabaseClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  const profile = await getUserProfile(user.id);
  if (!profile || (!profile.roles.includes("TEACHER") && !profile.roles.includes("SUPER_ADMIN"))) {
    return NextResponse.json(
      { error: "Davetiye listeleme yetkiniz bulunmamaktadır." },
      { status: 403 }
    );
  }

  const admin = createAdminClient() as any;
  let query = admin
    .from("invitations")
    .select("id, role, class_id, group_id, created_by, expires_at, used_at, created_at")
    .order("created_at", { ascending: false });

  // If teacher (and not super admin), scope to own invitations
  if (!profile.roles.includes("SUPER_ADMIN")) {
    query = query.eq("created_by", user.id);
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: "Davetiyeler getirilemedi: " + error.message }, { status: 500 });
  }

  return NextResponse.json({ invitations: data || [] });
}

/**
 * Create Invitation API (POST /api/invitations)
 */
export async function POST(req: NextRequest) {
  const supabase = createServerSupabaseClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  const profile = await getUserProfile(user.id);
  if (!profile || (!profile.roles.includes("TEACHER") && !profile.roles.includes("SUPER_ADMIN"))) {
    return NextResponse.json(
      { error: "Davetiye oluşturma yetkiniz bulunmamaktadır." },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz istek gövdesi." }, { status: 400 });
  }

  const parsed = createInviteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Doğrulama hatası", details: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  const { role, classId, groupId, expiresInDays } = parsed.data;

  // ADR-002: Only SUPER_ADMIN can invite or create teachers
  if (role === "TEACHER" && !profile.roles.includes("SUPER_ADMIN")) {
    return NextResponse.json(
      { error: "Öğretmen davetiyesi yalnızca yöneticiler tarafından oluşturulabilir." },
      { status: 403 }
    );
  }

  // Teacher scope check: Teacher must teach the class they are inviting to
  if (classId && !profile.roles.includes("SUPER_ADMIN")) {
    const hasClassAccess = await canAccessClass(
      { userId: user.id, roles: profile.roles },
      classId
    );
    if (!hasClassAccess) {
      return NextResponse.json(
        { error: "Yalnızca yetkili olduğunuz sınıflara öğrenci davet edebilirsiniz." },
        { status: 403 }
      );
    }
  }

  // Generate secure token & hash
  const rawToken = generateToken();
  const tokenHash = hashToken(rawToken);

  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + expiresInDays);

  const admin = createAdminClient() as any;
  const { data: invite, error: insertError } = await admin
    .from("invitations")
    .insert({
      token_hash: tokenHash,
      role,
      class_id: classId || null,
      group_id: groupId || null,
      created_by: user.id,
      expires_at: expiresAt.toISOString(),
    })
    .select("id, role, class_id, group_id, expires_at, created_at")
    .single();

  if (insertError || !invite) {
    return NextResponse.json(
      { error: "Davetiye kaydedilemedi: " + insertError?.message },
      { status: 500 }
    );
  }

  // Record audit log
  await recordAuditLog({
    actorId: user.id,
    actorRole: profile.roles[0],
    action: "INVITATION_CREATED",
    targetType: "INVITATION",
    targetId: invite.id,
    metadata: {
      role,
      class_id: classId,
      expires_at: expiresAt.toISOString(),
    },
  });

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const inviteUrl = `${baseUrl}/register?token=${rawToken}`;

  return NextResponse.json(
    {
      id: invite.id,
      token: rawToken,
      invite_url: inviteUrl,
      role: invite.role,
      class_id: invite.class_id,
      group_id: invite.group_id,
      expires_at: invite.expires_at,
    },
    { status: 201 }
  );
}
