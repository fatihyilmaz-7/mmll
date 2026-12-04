import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

/**
 * MFA Enroll API (POST /api/auth/mfa/enroll)
 * Starts TOTP factor enrollment for the authenticated user.
 */
export async function POST(req: NextRequest) {
  const supabase = createServerSupabaseClient();
  const { data: { user }, error: userError } = await supabase.auth.getUser();

  if (userError || !user) {
    return NextResponse.json({ error: "Yetkisiz erişim. Lütfen giriş yapınız." }, { status: 401 });
  }

  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: "totp",
    issuer: "MyMultiLangLab",
    friendlyName: user.email || "MyMultiLangLab Authenticator",
  });

  if (error || !data) {
    return NextResponse.json(
      { error: "2FA kaydı başlatılamadı: " + (error?.message || "Bilinmeyen hata") },
      { status: 400 }
    );
  }

  return NextResponse.json({
    id: data.id,
    type: data.type,
    totp: {
      qr_code: data.totp.qr_code,
      secret: data.totp.secret,
      uri: data.totp.uri,
    },
  });
}
