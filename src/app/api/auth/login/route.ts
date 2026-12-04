import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  getDbClient,
  getServerAuthClient,
  getSessionPlatformUser,
  isSupabaseConfigured,
  logPlatformActivity,
} from "@/lib/supabase/platform-db";
import { createAdminClient } from "@/lib/supabase/admin";
import { hasSupabaseSecretKey } from "@/lib/supabase/env";

const loginSchema = z.object({
  email: z.string().email("Geçerli bir e-posta adresi giriniz."),
  password: z.string().min(6, "Şifre en az 6 karakter olmalıdır."),
  reactivateFrozen: z.boolean().optional().default(false),
});

// In-memory brute-force guard per email+IP (5 failed attempts -> 15 min cooldown)
const failedLoginMap = new Map<string, { count: number; lockedUntil: number }>();

export async function POST(req: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      {
        error:
          "Supabase bağlantısı yapılandırılmamış. Lütfen ortam değişkenlerinizi kontrol edin.",
        code: "SUPABASE_NOT_CONFIGURED",
      },
      { status: 503 }
    );
  }

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz JSON verisi." }, { status: 400 });
  }

  const parsed = loginSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Doğrulama hatası." },
      { status: 422 }
    );
  }

  const email = parsed.data.email.trim().toLowerCase();
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const throttleKey = `${email}:${ip}`;
  const existingThrottle = failedLoginMap.get(throttleKey);

  if (existingThrottle && existingThrottle.lockedUntil > Date.now()) {
    const mins = Math.ceil((existingThrottle.lockedUntil - Date.now()) / 60_000);
    return NextResponse.json(
      { error: `Çok fazla hatalı giriş denemesi. Lütfen ${mins} dakika sonra tekrar deneyin.` },
      { status: 429 }
    );
  }

  const supabase = getServerAuthClient();
  const { data: authData, error } = await supabase.auth.signInWithPassword({
    email,
    password: parsed.data.password,
  });

  if (error || !authData.user) {
    const count = (existingThrottle?.count || 0) + 1;
    failedLoginMap.set(throttleKey, {
      count,
      lockedUntil: count >= 5 ? Date.now() + 15 * 60_000 : 0,
    });
    return NextResponse.json(
      {
        error: error?.message.toLowerCase().includes("email not confirmed")
          ? "E-posta adresiniz henüz doğrulanmamış. Lütfen gelen kutunuzu kontrol edin."
          : "E-posta veya şifre hatalı.",
      },
      { status: 401 }
    );
  }

  failedLoginMap.delete(throttleKey);

  const authUser = authData.user;
  const db = getDbClient();
  const { data: userRow } = await db
    .from("users")
    .select("status, deleted_at")
    .eq("id", authUser.id)
    .maybeSingle();

  if (userRow?.deleted_at) {
    await supabase.auth.signOut();
    return NextResponse.json(
      { error: "Bu hesap ve kişisel veriler kalıcı olarak silinmiştir." },
      { status: 403 }
    );
  }

  const frozenUntilIso = authUser.app_metadata?.frozen_until
    ? String(authUser.app_metadata.frozen_until)
    : null;
  const frozenMs = frozenUntilIso ? new Date(frozenUntilIso).getTime() : 0;

  if (frozenUntilIso && frozenMs > Date.now()) {
    if (!parsed.data.reactivateFrozen) {
      await supabase.auth.signOut();
      const dateStr = new Date(frozenUntilIso).toLocaleDateString("tr-TR");
      return NextResponse.json(
        {
          code: "ACCOUNT_FROZEN",
          frozenUntil: frozenUntilIso,
          error: `Hesabınız 15 gün dondurma kapsamında ${dateStr} tarihine kadar pasiftir. İsterseniz dondurmayı hemen kaldırabilirsiniz.`,
        },
        { status: 403 }
      );
    }
  }

  // Lift freeze if expired or explicitly reactivated
  if (frozenUntilIso || userRow?.status === "frozen" || userRow?.status === "suspended") {
    if (userRow?.status === "suspended" && !frozenUntilIso) {
      await supabase.auth.signOut();
      return NextResponse.json(
        { error: "Hesabınız askıya alınmış veya silinmiştir." },
        { status: 403 }
      );
    }
    if (hasSupabaseSecretKey()) {
      const admin = createAdminClient();
      await admin.auth.admin
        .updateUserById(authUser.id, {
          app_metadata: { ...(authUser.app_metadata || {}), frozen_until: null, frozen_at: null },
        })
        .catch(() => null);
    }
    await db
      .from("users")
      .update({ status: "active", updated_at: new Date().toISOString() })
      .eq("id", authUser.id);
    // Attempt clearing frozen_until when migration 036 is applied
    await db
      .from("users")
      .update({ frozen_until: null } as Record<string, unknown>)
      .eq("id", authUser.id);
  }

  const user = await getSessionPlatformUser();
  if (user) {
    await logPlatformActivity({
      user,
      eventType: frozenUntilIso ? "ACCOUNT_UNFROZEN" : "AUTH_LOGIN",
      details: frozenUntilIso
        ? "Hesap dondurma kaldırılarak giriş yapıldı"
        : "Supabase Auth ile güvenli oturum açıldı",
    });
  }

  return NextResponse.json({ ok: true, user });
}
