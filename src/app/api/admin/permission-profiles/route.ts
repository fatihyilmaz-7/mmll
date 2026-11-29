import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getUserProfile } from "@/lib/db/profiles";
import { listPermissionProfiles } from "@/lib/permissions/service";

/**
 * GET /api/admin/permission-profiles
 * Şablon ve özel izin profillerini listeler (SUPER_ADMIN).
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
  if (!profile || !profile.roles.includes("SUPER_ADMIN")) {
    return NextResponse.json(
      { error: "Bu işlem için SUPER_ADMIN yetkisi gereklidir." },
      { status: 403 }
    );
  }

  try {
    const profiles = await listPermissionProfiles();
    return NextResponse.json({ profiles });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "İzin profilleri getirilemedi.";
    console.error("[PermissionProfiles] GET failed:", msg);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
