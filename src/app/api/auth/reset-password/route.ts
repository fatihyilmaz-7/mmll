/**
 * Şifre sıfırlama tamamlama API (POST /api/auth/reset-password).
 *
 * token_hash + yeni şifre ile Supabase Auth oturumunu doğrular ve
 * şifreyi günceller.
 *
 * Dönen kodlar: 200 (başarılı), 400 (geçersiz istek), 401 (geçersiz/süresi dolmuş token), 422 (doğrulama hatası).
 */
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const resetSchema = z.object({
  token_hash: z.string().min(1, "Token zorunludur."),
  password: z
    .string()
    .min(10, "Şifre en az 10 karakter olmalıdır.")
    .regex(
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]).{10,}$/,
      "Şifre büyük/küçük harf, rakam ve özel karakter içermelidir."
    ),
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

  const parsed = resetSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Doğrulama hatası",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 422 }
    );
  }

  const { token_hash, password } = parsed.data;

  // 1. Recovery token ile geçici oturum aç
  const { error: verifyError, data } = await supabase.auth.verifyOtp({
    token_hash,
    type: "recovery",
  });

  if (verifyError || !data?.user) {
    return NextResponse.json(
      { error: "Geçersiz veya süresi dolmuş sıfırlama token'ı." },
      { status: 401 }
    );
  }

  // 2. Yeni şifreyi kaydet
  const { error: updateError } = await supabase.auth.updateUser({
    password,
  });

  if (updateError) {
    return NextResponse.json(
      { error: "Şifre güncellenemedi: " + updateError.message },
      { status: 400 }
    );
  }

  return NextResponse.json(
    { message: "Şifreniz başarıyla sıfırlandı. Giriş yapabilirsiniz." },
    { status: 200 }
  );
}
