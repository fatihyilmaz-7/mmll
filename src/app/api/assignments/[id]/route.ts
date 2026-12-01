import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getUserProfile } from "@/lib/db/profiles";
import {
  AssignmentNotFoundError,
  deleteAssignment,
  updateAssignment,
} from "@/lib/db/assignments";
import { updateAssignmentSchema } from "@/lib/assignments/validation";
import { ForbiddenError } from "@/lib/auth/rbac";
import { recordAuditLog } from "@/lib/audit/logger";
import type { Json } from "@/types/database.types";

interface RouteParams {
  params: {
    id: string;
  };
}

function errorResponse(err: unknown, fallback: string) {
  if (err instanceof AssignmentNotFoundError) {
    return NextResponse.json({ error: err.message }, { status: 404 });
  }
  if (err instanceof ForbiddenError) {
    return NextResponse.json({ error: err.message }, { status: 403 });
  }
  const msg = err instanceof Error ? err.message : fallback;
  console.error("[Assignments] mutation failed:", msg);
  return NextResponse.json({ error: msg }, { status: 400 });
}

/**
 * PATCH /api/assignments/[id]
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

  const parsed = updateAssignmentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Doğrulama hatası", details: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  try {
    const assignment = await updateAssignment(
      { userId: user.id, roles: profile.roles },
      params.id,
      parsed.data
    );

    await recordAuditLog({
      actorId: user.id,
      actorRole: profile.roles[0],
      action: "ASSIGNMENT_UPDATED",
      targetType: "ASSIGNMENT",
      targetId: assignment.id,
      changes: parsed.data as Json,
    });

    return NextResponse.json({ assignment });
  } catch (err: unknown) {
    return errorResponse(err, "Ödev güncellenemedi.");
  }
}

/**
 * DELETE /api/assignments/[id]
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
    await deleteAssignment({ userId: user.id, roles: profile.roles }, params.id);

    await recordAuditLog({
      actorId: user.id,
      actorRole: profile.roles[0],
      action: "ASSIGNMENT_DELETED",
      targetType: "ASSIGNMENT",
      targetId: params.id,
    });

    return NextResponse.json({ message: "Ödev silindi." });
  } catch (err: unknown) {
    return errorResponse(err, "Ödev silinemedi.");
  }
}
