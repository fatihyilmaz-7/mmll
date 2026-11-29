import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getUserProfile } from "@/lib/db/profiles";
import { createGroup, listGroups } from "@/lib/db/groups";
import { createGroupSchema, listGroupsQuerySchema } from "@/lib/groups/validation";
import { assertTeacherPermission } from "@/lib/permissions/service";
import { ForbiddenError } from "@/lib/auth/rbac";
import { recordAuditLog } from "@/lib/audit/logger";

/**
 * GET /api/groups
 * Aktörün kapsamına göre grupları listeler.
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
  if (!profile) {
    return NextResponse.json({ error: "Kullanıcı profili bulunamadı." }, { status: 403 });
  }

  const parsed = listGroupsQuerySchema.safeParse(
    Object.fromEntries(req.nextUrl.searchParams.entries())
  );
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Doğrulama hatası", details: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  try {
    const { groups, total } = await listGroups(
      { userId: user.id, roles: profile.roles },
      parsed.data
    );

    return NextResponse.json({
      groups,
      total,
      limit: parsed.data.limit,
      offset: parsed.data.offset,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Gruplar listelenemedi.";
    console.error("[Groups] GET failed:", msg);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

/**
 * POST /api/groups
 * Grup oluşturur (TEACHER veya SUPER_ADMIN).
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
  if (!profile) {
    return NextResponse.json({ error: "Kullanıcı profili bulunamadı." }, { status: 403 });
  }

  if (!profile.roles.includes("TEACHER") && !profile.roles.includes("SUPER_ADMIN")) {
    return NextResponse.json(
      { error: "Grup oluşturma yetkiniz bulunmamaktadır." },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz istek gövdesi." }, { status: 400 });
  }

  const parsed = createGroupSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Doğrulama hatası", details: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  try {
    await assertTeacherPermission(
      { userId: user.id, roles: profile.roles },
      "can_create_groups",
      "Grup oluşturma izniniz profilinizde kapalıdır."
    );

    const created = await createGroup({ userId: user.id, roles: profile.roles }, parsed.data);

    await recordAuditLog({
      actorId: user.id,
      actorRole: profile.roles[0],
      action: "GROUP_CREATED",
      targetType: "GROUP",
      targetId: created.id,
      metadata: { name: created.name, type: created.type },
    });

    return NextResponse.json({ group: created }, { status: 201 });
  } catch (err: unknown) {
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const msg = err instanceof Error ? err.message : "Grup oluşturulamadı.";
    console.error("[Groups] POST failed:", msg);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
