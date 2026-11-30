import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getUserProfile } from "@/lib/db/profiles";
import { listNotifications } from "@/lib/notifications/service";
import { listNotificationsQuerySchema } from "@/lib/notifications/validation";

/**
 * GET /api/notifications?unread=true&limit=20&offset=0
 * Kullanıcının bildirimleri + okunmamış sayısı.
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

  const parsed = listNotificationsQuerySchema.safeParse(
    Object.fromEntries(req.nextUrl.searchParams.entries())
  );
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Doğrulama hatası", details: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  try {
    const result = await listNotifications(
      { userId: user.id, roles: profile.roles },
      {
        unreadOnly: parsed.data.unread === "true",
        limit: parsed.data.limit,
        offset: parsed.data.offset,
      }
    );

    return NextResponse.json({
      ...result,
      limit: parsed.data.limit,
      offset: parsed.data.offset,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Bildirimler getirilemedi.";
    console.error("[Notifications] GET failed:", msg);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
