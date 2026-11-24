/**
 * Giriş API (POST /api/auth/login).
 *
 * Supabase Auth ile e-posta/şifre doğrulaması yapar ve oturum çerezini
 * sunucu tarafında ayarlar.
 *
 * Dönen kodlar: 200 (başarılı), 401 (geçersiz kimlik), 422 (doğrulama hatası).
 */
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const loginSchema = z.object({
  email: z.string().email("Geçerli bir e-posta adresi giriniz."),
  password: z.string().min(1, "Şifre zorunludur."),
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

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Doğrulama hatası",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 422 }
    );
  }

  const { email, password } = parsed.data;

  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    return NextResponse.json(
      { error: "E-posta veya şifre hatalı." },
      { status: 401 }
    );
  }

  return NextResponse.json(
    { message: "Giriş başarılı." },
    { status: 200 }
  );
}
