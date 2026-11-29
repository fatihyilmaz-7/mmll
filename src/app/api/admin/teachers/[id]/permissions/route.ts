import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getUserProfile } from "@/lib/db/profiles";
import {
  assignPermissionProfile,
  getTeacherPermissionContext,
} from "@/lib/permissions/service";
import { assignPermissionProfileSchema } from "@/lib/permissions/validation";
import { recordAuditLog } from "@/lib/audit/logger";

interface RouteParams {
  params: {
    id: string;
  };
}

/**
 * GET /api/admin/teachers/[id]/permissions
 * Öğretmenin etkin izin profilini döndürür (SUPER_ADMIN).
 */
export async function GET(req: NextRequest, { params }: RouteParams) {
  const supabase = createServerSupabaseClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  const caller = await getUserProfile(user.id);
  if (!caller || !caller.roles.includes("SUPER_ADMIN")) {
    return NextResponse.json(
      { error: "Bu işlem için SUPER_ADMIN yetkisi gereklidir." },
      { status: 403 }
    );
  }

  try {
    const context = await getTeacherPermissionContext(params.id);
    return NextResponse.json({ teacherId: params.id, ...context });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "İzin profili getirilemedi.";
    console.error("[TeacherPermissions] GET failed:", msg);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

/**
 * PATCH /api/admin/teachers/[id]/permissions
 * Şablon veya özel izin profili atar (SUPER_ADMIN).
 * Gövde: { profileId } | { templateName } | { customPermissions }
 */
export async function PATCH(req: NextRequest, { params }: RouteParams) {
  const supabase = createServerSupabaseClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  const caller = await getUserProfile(user.id);
  if (!caller || !caller.roles.includes("SUPER_ADMIN")) {
    return NextResponse.json(
      { error: "Bu işlem için SUPER_ADMIN yetkisi gereklidir." },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz istek gövdesi." }, { status: 400 });
  }

  const parsed = assignPermissionProfileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Doğrulama hatası", details: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  try {
    const context = await assignPermissionProfile(params.id, parsed.data);

    await recordAuditLog({
      actorId: user.id,
      actorRole: caller.roles[0],
      action: parsed.data.customPermissions
        ? "PERMISSION_PROFILE_CREATED"
        : "PERMISSION_PROFILE_ASSIGNED",
      targetType: "TEACHER",
      targetId: params.id,
      metadata: {
        profile_id: context.profileId,
        profile_name: context.profileName,
        is_template: context.isTemplate,
        template_name: parsed.data.templateName ?? null,
      },
    });

    return NextResponse.json({ teacherId: params.id, ...context });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "İzin profili atanamadı.";
    console.error("[TeacherPermissions] PATCH failed:", msg);
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
