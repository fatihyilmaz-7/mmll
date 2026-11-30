import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getUserProfile } from "@/lib/db/profiles";
import { removePushSubscription, savePushSubscription } from "@/lib/notifications/push";
import { pushEndpointSchema, pushSubscriptionSchema } from "@/lib/notifications/validation";

/**
 * POST /api/push/subscriptions
 * Web Push aboneliği kaydeder/günceller.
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

  const parsed = pushSubscriptionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Doğrulama hatası", details: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  try {
    await savePushSubscription({ userId: user.id, roles: profile.roles }, parsed.data);
    return NextResponse.json({ message: "Push aboneliği kaydedildi." }, { status: 201 });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Abonelik kaydedilemedi.";
    console.error("[Push] subscribe failed:", msg);
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}

/**
 * DELETE /api/push/subscriptions
 * Gövde: { endpoint }
 */
export async function DELETE(req: NextRequest) {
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

  const parsed = pushEndpointSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Doğrulama hatası", details: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  try {
    await removePushSubscription({ userId: user.id, roles: profile.roles }, parsed.data.endpoint);
    return NextResponse.json({ message: "Push aboneliği kaldırıldı." });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Abonelik kaldırılamadı.";
    console.error("[Push] unsubscribe failed:", msg);
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
