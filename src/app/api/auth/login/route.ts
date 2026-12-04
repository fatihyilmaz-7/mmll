import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  getServerAuthClient,
  getSessionPlatformUser,
  isSupabaseConfigured,
  logPlatformActivity,
} from "@/lib/supabase/platform-db";

const loginSchema = z.object({
  email: z.string().email("Geçerli bir e-posta adresi giriniz."),
  password: z.string().min(6, "Şifre en az 6 karakter olmalıdır."),
});

// In-memory brute-force guard per email+IP (5 failed attempts -> 15 min cooldown)
const failedLoginMap = new Map<string, { count: number; lockedUntil: number }>();

export async function POST(req: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      {
        error:
          "Supabase bağlantısı yapılandırılmamış. Lütfen giriş ekranındaki Supabase Kurulum panelinden URL ve API anahtarlarınızı kaydedin.",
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
  const { error } = await supabase.auth.signInWithPassword({
    email,
    password: parsed.data.password,
  });

  if (error) {
    const count = (existingThrottle?.count || 0) + 1;
    failedLoginMap.set(throttleKey, {
      count,
      lockedUntil: count >= 5 ? Date.now() + 15 * 60_000 : 0,
    });
    return NextResponse.json(
      {
        error:
          error.message.toLowerCase().includes("email not confirmed")
            ? "E-posta adresiniz henüz doğrulanmamış. Lütfen gelen kutunuzu kontrol edin."
            : "E-posta veya şifre hatalı.",
      },
      { status: 401 }
    );
  }

  failedLoginMap.delete(throttleKey);

  const user = await getSessionPlatformUser();
  if (user) {
    await logPlatformActivity({
      user,
      eventType: "AUTH_LOGIN",
      details: "Supabase Auth ile güvenli oturum açıldı",
    });
  }

  return NextResponse.json({ ok: true, user });
}
