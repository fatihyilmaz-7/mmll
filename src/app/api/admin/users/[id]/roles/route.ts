import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getUserProfile } from "@/lib/db/profiles";
import {
  getUserRoles,
  assignRoleToUser,
  removeRoleFromUser,
} from "@/lib/auth/rbac";
import type { UserRole } from "@/types/database.types";

const roleSchema = z.object({
  role: z.enum(["STUDENT", "TEACHER", "SUPER_ADMIN"]),
});

interface RouteParams {
  params: {
    id: string;
  };
}

/**
 * Get User Roles API (GET /api/admin/users/[id]/roles)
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

  const callerProfile = await getUserProfile(user.id);
  if (!callerProfile || !callerProfile.roles.includes("SUPER_ADMIN")) {
    return NextResponse.json({ error: "Bu işlem için SUPER_ADMIN yetkisi gereklidir." }, { status: 403 });
  }

  const roles = await getUserRoles(params.id);
  return NextResponse.json({ userId: params.id, roles });
}

/**
 * Assign Role API (POST /api/admin/users/[id]/roles)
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

  const callerProfile = await getUserProfile(user.id);
  if (!callerProfile || !callerProfile.roles.includes("SUPER_ADMIN")) {
    return NextResponse.json({ error: "Bu işlem için SUPER_ADMIN yetkisi gereklidir." }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz istek gövdesi." }, { status: 400 });
  }

  const parsed = roleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Doğrulama hatası", details: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  try {
    await assignRoleToUser(params.id, parsed.data.role as UserRole);
    const updatedRoles = await getUserRoles(params.id);
    return NextResponse.json({
      message: `Rol '${parsed.data.role}' başarıyla atandı.`,
      roles: updatedRoles,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Rol atama başarısız";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}

/**
 * Remove Role API (DELETE /api/admin/users/[id]/roles)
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

  const callerProfile = await getUserProfile(user.id);
  if (!callerProfile || !callerProfile.roles.includes("SUPER_ADMIN")) {
    return NextResponse.json({ error: "Bu işlem için SUPER_ADMIN yetkisi gereklidir." }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz istek gövdesi." }, { status: 400 });
  }

  const parsed = roleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Doğrulama hatası", details: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  try {
    await removeRoleFromUser(params.id, parsed.data.role as UserRole);
    const updatedRoles = await getUserRoles(params.id);
    return NextResponse.json({
      message: `Rol '${parsed.data.role}' başarıyla kaldırıldı.`,
      roles: updatedRoles,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Rol kaldırma başarısız";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
