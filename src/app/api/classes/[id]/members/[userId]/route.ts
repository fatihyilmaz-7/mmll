import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getUserProfile } from "@/lib/db/profiles";
import { removeClassMember } from "@/lib/db/class-members";
import { ClassNotFoundError } from "@/lib/db/classes";
import { ForbiddenError } from "@/lib/auth/rbac";
import { recordAuditLog } from "@/lib/audit/logger";

interface RouteParams {
  params: {
    id: string;
    userId: string;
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
 * DELETE /api/classes/[id]/members/[userId]
 * Öğrenci: soft leave (left_at). Öğretmen: kayıt silinir.
 * Öğrenci kendi üyeliğini bırakabilir; diğerleri için sınıf sahibi/yönetici gerekir.
 */
export async function DELETE(req: NextRequest, { params }: RouteParams) {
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

  try {
    const result = await removeClassMember(
      { userId: user.id, roles: profile.roles },
      params.id,
      params.userId
    );

    if (result.removed) {
      await recordAuditLog({
        actorId: user.id,
        actorRole: profile.roles[0],
        action:
          result.role === "STUDENT" ? "CLASS_STUDENT_REMOVED" : "CLASS_TEACHER_REMOVED",
        targetType: "CLASS",
        targetId: params.id,
        metadata: { member_id: params.userId, role: result.role },
      });
    }

    return NextResponse.json(result);
  } catch (err: unknown) {
    return errorResponse(err, "Üye çıkarılamadı.");
  }
}
