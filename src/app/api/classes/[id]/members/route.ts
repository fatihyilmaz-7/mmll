import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getUserProfile } from "@/lib/db/profiles";
import { addClassMember } from "@/lib/db/class-members";
import { ClassNotFoundError } from "@/lib/db/classes";
import { addClassMemberSchema } from "@/lib/classes/validation";
import { ForbiddenError } from "@/lib/auth/rbac";
import { recordAuditLog } from "@/lib/audit/logger";

interface RouteParams {
  params: {
    id: string;
  };
}

function errorResponse(err: unknown, fallback: string) {
  if (err instanceof ClassNotFoundError) {
    return NextResponse.json({ error: err.message }, { status: 404 });
  }
  if (err instanceof ForbiddenError) {
    return NextResponse.json({ error: err.message }, { status: 403 });
  }
  const msg = err instanceof Error ? err.message : fallback;
  console.error("[ClassMembers] request failed:", msg);
  return NextResponse.json({ error: msg }, { status: 400 });
}

/**
 * POST /api/classes/[id]/members
 * Sınıfa öğrenci (veya SUPER_ADMIN ise öğretmen) ekler.
 * Gövde: { userId } veya { email } + { role: "STUDENT" | "TEACHER" }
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

  const parsed = addClassMemberSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Doğrulama hatası", details: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  try {
    const member = await addClassMember(
      { userId: user.id, roles: profile.roles },
      params.id,
      parsed.data
    );

    await recordAuditLog({
      actorId: user.id,
      actorRole: profile.roles[0],
      action:
        member.role === "STUDENT" ? "CLASS_STUDENT_ENROLLED" : "CLASS_TEACHER_ASSIGNED",
      targetType: "CLASS",
      targetId: params.id,
      metadata: { member_id: member.userId, member_email: member.email, role: member.role },
    });

    return NextResponse.json({ member }, { status: 201 });
  } catch (err: unknown) {
    return errorResponse(err, "Üye eklenemedi.");
  }
}
