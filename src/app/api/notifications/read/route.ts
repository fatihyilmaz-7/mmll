import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getUserProfile } from "@/lib/db/profiles";
import { markAllNotificationsRead, markNotificationRead } from "@/lib/notifications/service";
import { markNotificationsReadSchema } from "@/lib/notifications/validation";

/**
 * POST /api/notifications/read
 * Gövde: { id } (tek bildirim) veya { all: true } (tümü).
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

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz istek gövdesi." }, { status: 400 });
  }

  const parsed = markNotificationsReadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Doğrulama hatası", details: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  try {
    if (parsed.data.all) {
      await markAllNotificationsRead({ userId: user.id, roles: profile.roles });
    } else if (parsed.data.id) {
      await markNotificationRead({ userId: user.id, roles: profile.roles }, parsed.data.id);
    }

    return NextResponse.json({ message: "Bildirimler güncellendi." });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Bildirimler güncellenemedi.";
    console.error("[Notifications] read failed:", msg);
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
