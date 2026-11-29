import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getUserProfile } from "@/lib/db/profiles";
import { addGroupMember } from "@/lib/db/group-members";
import { GroupNotFoundError } from "@/lib/db/groups";
import { addGroupMemberSchema } from "@/lib/groups/validation";
import { ForbiddenError } from "@/lib/auth/rbac";
import { recordAuditLog } from "@/lib/audit/logger";

interface RouteParams {
  params: {
    id: string;
  };
}

function errorResponse(err: unknown, fallback: string) {
  if (err instanceof GroupNotFoundError) {
    return NextResponse.json({ error: err.message }, { status: 404 });
  }
  if (err instanceof ForbiddenError) {
    return NextResponse.json({ error: err.message }, { status: 403 });
  }
  const msg = err instanceof Error ? err.message : fallback;
  console.error("[GroupMembers] request failed:", msg);
  return NextResponse.json({ error: msg }, { status: 400 });
}

/**
 * POST /api/groups/[id]/members
 * Gruba üye ekler (grup sahibi veya SUPER_ADMIN). Gövde: { userId } veya { email }.
 */
export async function POST(req: NextRequest, { params }: RouteParams) {
  const supabase = createServerSupabaseClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  const profile = await getUserProfile(user.id);
  if (!profile) {
    return NextResponse.json({ error: "Kullanıcı profili bulunamadı." }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz istek gövdesi." }, { status: 400 });
  }

  const parsed = addGroupMemberSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Doğrulama hatası", details: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  try {
    const member = await addGroupMember(
      { userId: user.id, roles: profile.roles },
      params.id,
      parsed.data
    );

    await recordAuditLog({
      actorId: user.id,
      actorRole: profile.roles[0],
      action: "GROUP_MEMBER_ADDED",
      targetType: "GROUP",
      targetId: params.id,
      metadata: { member_id: member.userId, member_email: member.email },
    });

    return NextResponse.json({ member }, { status: 201 });
  } catch (err: unknown) {
    return errorResponse(err, "Üye eklenemedi.");
  }
}
