import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getUserProfile } from "@/lib/db/profiles";
import { getActorPermissions } from "@/lib/permissions/service";

/**
 * GET /api/me/permissions
 * Oturum açan kullanıcının etkin izinlerini döndürür.
 * `permissions: null` => kısıt yok (SUPER_ADMIN veya öğretmen değil).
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

  try {
    const permissions = await getActorPermissions({ userId: user.id, roles: profile.roles });
    return NextResponse.json({ roles: profile.roles, permissions });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "İzinler getirilemedi.";
    console.error("[MyPermissions] GET failed:", msg);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
