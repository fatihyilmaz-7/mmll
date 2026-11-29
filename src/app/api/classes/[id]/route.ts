import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getUserProfile } from "@/lib/db/profiles";
import {
  ClassNotFoundError,
  deleteClass,
  getClassDetail,
  updateClass,
} from "@/lib/db/classes";
import { updateClassSchema } from "@/lib/classes/validation";
import { ForbiddenError } from "@/lib/auth/rbac";
import { recordAuditLog } from "@/lib/audit/logger";
import type { Json } from "@/types/database.types";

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
  console.error("[Classes] request failed:", msg);
  return NextResponse.json({ error: msg }, { status: 500 });
}

/**
 * GET /api/classes/[id]
 * Sınıf detayı: üyeler, sayaçlar ve meta bilgiler.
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
    const detail = await getClassDetail(
      { userId: user.id, roles: profile.roles },
      params.id
    );
    return NextResponse.json({ class: detail });
  } catch (err: unknown) {
    return errorResponse(err, "Sınıf getirilemedi.");
  }
}

/**
 * PATCH /api/classes/[id]
 * Sınıf sahibi veya SUPER_ADMIN günceller. `status: "archived"` ile arşivlenir.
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

  const parsed = updateClassSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Doğrulama hatası", details: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  try {
    const updated = await updateClass(
      { userId: user.id, roles: profile.roles },
      params.id,
      parsed.data
    );

    const action =
      parsed.data.status === "archived"
        ? "CLASS_ARCHIVED"
        : parsed.data.status === "active"
          ? "CLASS_RESTORED"
          : "CLASS_UPDATED";

    await recordAuditLog({
      actorId: user.id,
      actorRole: profile.roles[0],
      action,
      targetType: "CLASS",
      targetId: updated.id,
      changes: parsed.data as Json,
      metadata: { name: updated.name, status: updated.status },
    });

    return NextResponse.json({ class: updated });
  } catch (err: unknown) {
    return errorResponse(err, "Sınıf güncellenemedi.");
  }
}

/**
 * DELETE /api/classes/[id]
 * Yalnızca SUPER_ADMIN; öğretmenler `status: "archived"` kullanmalıdır.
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
    await deleteClass({ userId: user.id, roles: profile.roles }, params.id);

    await recordAuditLog({
      actorId: user.id,
      actorRole: profile.roles[0],
      action: "CLASS_DELETED",
      targetType: "CLASS",
      targetId: params.id,
    });

    return NextResponse.json({ message: "Sınıf silindi." });
  } catch (err: unknown) {
    return errorResponse(err, "Sınıf silinemedi.");
  }
}
