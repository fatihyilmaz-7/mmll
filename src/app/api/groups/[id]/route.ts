import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getUserProfile } from "@/lib/db/profiles";
import {
  GroupNotFoundError,
  deleteGroup,
  getGroupDetail,
  updateGroup,
} from "@/lib/db/groups";
import { updateGroupSchema } from "@/lib/groups/validation";
import { ForbiddenError } from "@/lib/auth/rbac";
import { recordAuditLog } from "@/lib/audit/logger";
import type { Json } from "@/types/database.types";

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
  console.error("[Groups] request failed:", msg);
  return NextResponse.json({ error: msg }, { status: 500 });
}

/**
 * GET /api/groups/[id]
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

  const profile = await getUserProfile(user.id);
  if (!profile) {
    return NextResponse.json({ error: "Kullanıcı profili bulunamadı." }, { status: 403 });
  }

  try {
    const detail = await getGroupDetail({ userId: user.id, roles: profile.roles }, params.id);
    return NextResponse.json({ group: detail });
  } catch (err: unknown) {
    return errorResponse(err, "Grup getirilemedi.");
  }
}

/**
 * PATCH /api/groups/[id]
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

  const parsed = updateGroupSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Doğrulama hatası", details: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  try {
    const updated = await updateGroup(
      { userId: user.id, roles: profile.roles },
      params.id,
      parsed.data
    );

    await recordAuditLog({
      actorId: user.id,
      actorRole: profile.roles[0],
      action: "GROUP_UPDATED",
      targetType: "GROUP",
      targetId: updated.id,
      changes: parsed.data as Json,
      metadata: { name: updated.name },
    });

    return NextResponse.json({ group: updated });
  } catch (err: unknown) {
    return errorResponse(err, "Grup güncellenemedi.");
  }
}

/**
 * DELETE /api/groups/[id] — yalnızca SUPER_ADMIN.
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
    await deleteGroup({ userId: user.id, roles: profile.roles }, params.id);

    await recordAuditLog({
      actorId: user.id,
      actorRole: profile.roles[0],
      action: "GROUP_DELETED",
      targetType: "GROUP",
      targetId: params.id,
    });

    return NextResponse.json({ message: "Grup silindi." });
  } catch (err: unknown) {
    return errorResponse(err, "Grup silinemedi.");
  }
}
