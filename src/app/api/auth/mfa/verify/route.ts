import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const verifySchema = z.object({
  factorId: z.string().min(1, "Faktör kimliği zorunludur."),
  code: z.string().length(6, "Doğrulama kodu 6 haneli olmalıdır."),
});

/**
 * MFA Verify API (POST /api/auth/mfa/verify)
 * Verifies a TOTP challenge for enrollment or login step-up (AAL2).
 */
export async function POST(req: NextRequest) {
  const supabase = createServerSupabaseClient();
  const { data: { user }, error: userError } = await supabase.auth.getUser();

  if (userError || !user) {
    return NextResponse.json({ error: "Yetkisiz erişim. Lütfen giriş yapınız." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz istek gövdesi." }, { status: 400 });
  }

  const parsed = verifySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Doğrulama hatası",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 422 }
    );
  }

  const { factorId, code } = parsed.data;

  const { data, error } = await supabase.auth.mfa.challengeAndVerify({
    factorId,
    code,
  });

  if (error) {
    return NextResponse.json(
      { error: "Kod doğrulanamadı veya süresi doldu. Lütfen tekrar deneyin." },
      { status: 400 }
    );
  }

  return NextResponse.json({
    message: "2FA başarıyla doğrulandı.",
    data,
  });
}
