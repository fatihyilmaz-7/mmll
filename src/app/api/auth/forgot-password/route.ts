/**
 * Şifre sıfırlama isteği API (POST /api/auth/forgot-password).
 *
 * Kullanıcının e-posta adresine şifre sıfırlama bağlantısı gönderir.
 * Supabase Auth `resetPasswordForEmail` ile işletilir.
 *
 * Dönen kodlar: 200 (istek alındı), 400 (geçersiz istek), 422 (doğrulama hatası).
 */
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const forgotSchema = z.object({
  email: z.string().email("Geçerli bir e-posta adresi giriniz."),
});

export async function POST(req: NextRequest) {
  const supabase = createServerSupabaseClient();

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Geçersiz istek gövdesi." },
      { status: 400 }
    );
  }

  const parsed = forgotSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Doğrulama hatası",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 422 }
    );
  }

  const { email } = parsed.data;

  const origin = process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin;

  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${origin}/auth/reset-password`,
  });

  // Kullanıcı varlığına dair bilgi sızmasını önlemek için her durumda 200 döneriz.
  if (error) {
    return NextResponse.json(
      { message: "E-posta adresiniz varsa sıfırlama bağlantısı gönderilmiştir." },
      { status: 200 }
    );
  }

  return NextResponse.json(
    { message: "E-posta adresiniz varsa sıfırlama bağlantısı gönderilmiştir." },
    { status: 200 }
  );
}
