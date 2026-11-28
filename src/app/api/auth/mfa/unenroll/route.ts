import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const unenrollSchema = z.object({
  factorId: z.string().min(1, "Faktör kimliği zorunludur."),
});

/**
 * MFA Unenroll API (POST /api/auth/mfa/unenroll)
 * Removes an enrolled TOTP factor for the authenticated user.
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

  const parsed = unenrollSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Doğrulama hatası", details: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  const { factorId } = parsed.data;

  const { error } = await supabase.auth.mfa.unenroll({
    factorId,
  });

  if (error) {
    return NextResponse.json(
      { error: "2FA faktörü kaldırılamadı: " + error.message },
      { status: 400 }
    );
  }

  return NextResponse.json({ message: "2FA faktörü başarıyla kaldırıldı." });
}
