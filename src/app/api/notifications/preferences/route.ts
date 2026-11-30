import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getUserProfile } from "@/lib/db/profiles";
import {
  getNotificationPreferences,
  updateNotificationPreferences,
} from "@/lib/notifications/preferences";
import { updateNotificationPreferencesSchema } from "@/lib/notifications/validation";

/**
 * GET /api/notifications/preferences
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
    const preferences = await getNotificationPreferences({ userId: user.id, roles: profile.roles });
    return NextResponse.json({ preferences });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Tercihler getirilemedi.";
    console.error("[NotificationPreferences] GET failed:", msg);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

/**
 * PATCH /api/notifications/preferences
 * Kısmi güncelleme: { in_app?, push?, email?, types? }
 */
export async function PATCH(req: NextRequest) {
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

  const parsed = updateNotificationPreferencesSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Doğrulama hatası", details: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  try {
    const preferences = await updateNotificationPreferences(
      { userId: user.id, roles: profile.roles },
      parsed.data
    );
    return NextResponse.json({ preferences });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Tercihler kaydedilemedi.";
    console.error("[NotificationPreferences] PATCH failed:", msg);
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
