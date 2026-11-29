import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getUserProfile } from "@/lib/db/profiles";
import { listUsers } from "@/lib/db/users";
import { listUsersQuerySchema } from "@/lib/users/validation";

/**
 * GET /api/admin/users
 * Filtreleme (role, status), arama (q) ve sayfalama ile kullanıcı listesi (SUPER_ADMIN).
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

  const parsed = listUsersQuerySchema.safeParse(
    Object.fromEntries(req.nextUrl.searchParams.entries())
  );
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Doğrulama hatası", details: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  try {
    const { users, total } = await listUsers(parsed.data);
    return NextResponse.json({
      users,
      total,
      limit: parsed.data.limit,
      offset: parsed.data.offset,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Kullanıcılar listelenemedi.";
    console.error("[AdminUsers] GET failed:", msg);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
