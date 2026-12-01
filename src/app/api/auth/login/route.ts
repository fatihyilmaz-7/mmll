import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  authenticateUser,
  checkLoginRateLimit,
  clearFailedLogins,
  createSessionForUser,
  logActivity,
  recordFailedLogin,
  setSessionCookie,
} from "@/lib/auth/local-auth";

const loginSchema = z.object({
  email: z.string().email("Geçerli bir e-posta adresi giriniz."),
  password: z.string().min(1, "Şifre zorunludur."),
});

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz istek gövdesi." }, { status: 400 });
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Doğrulama hatası", details: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  const email = parsed.data.email.trim().toLowerCase();
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "127.0.0.1";
  const rateKey = `${email}:${ip}`;

  const limit = checkLoginRateLimit(rateKey);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Çok fazla hatalı giriş denemesi. Lütfen ${limit.retryMinutes} dakika sonra tekrar deneyin.` },
      { status: 429 }
    );
  }

  const user = authenticateUser(email, parsed.data.password);
  if (!user) {
    recordFailedLogin(rateKey);
    logActivity({
      userName: email,
      userRoles: "GUEST",
      eventType: "AUTH_LOGIN_FAILED",
      details: `Başarısız giriş denemesi (${email})`,
      ip,
    });
    return NextResponse.json({ error: "E-posta veya şifre hatalı." }, { status: 401 });
  }

  clearFailedLogins(rateKey);
  const token = createSessionForUser(user.id, ip, req.headers.get("user-agent"));
  setSessionCookie(token);

  logActivity({
    user,
    eventType: "AUTH_LOGIN",
    details: `${user.name} platforma giriş yaptı`,
    ip,
  });

  return NextResponse.json({ user, message: "Giriş başarılı." }, { status: 200 });
}
