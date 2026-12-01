import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  createSessionForUser,
  logActivity,
  registerNewUser,
  setSessionCookie,
} from "@/lib/auth/local-auth";

const registerSchema = z.object({
  email: z.string().email("Geçerli bir e-posta adresi giriniz."),
  password: z
    .string()
    .min(8, "Şifre en az 8 karakter olmalıdır.")
    .regex(
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/,
      "Şifre en az 1 büyük harf, 1 küçük harf ve 1 rakam içermelidir."
    ),
  display_name: z.string().min(2, "Ad soyad en az 2 karakter olmalıdır.").max(80),
});

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz istek gövdesi." }, { status: 400 });
  }

  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Doğrulama hatası", details: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "127.0.0.1";

  try {
    const user = registerNewUser({
      email: parsed.data.email,
      password: parsed.data.password,
      name: parsed.data.display_name,
      role: "STUDENT",
    });

    const token = createSessionForUser(user.id, ip, req.headers.get("user-agent"));
    setSessionCookie(token);

    logActivity({
      user,
      eventType: "AUTH_REGISTER",
      details: `${user.name} (${user.email}) yeni hesap oluşturdu`,
      ip,
    });

    return NextResponse.json({ user, message: "Hesabınız başarıyla oluşturuldu." }, { status: 201 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Kayıt oluşturulamadı.";
    return NextResponse.json({ error: message }, { status: 409 });
  }
}
