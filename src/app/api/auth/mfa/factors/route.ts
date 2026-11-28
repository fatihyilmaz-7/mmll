import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

/**
 * MFA Factors List API (GET /api/auth/mfa/factors)
 * Returns all MFA factors and current authenticator assurance level (AAL).
 */
export async function GET() {
  const supabase = createServerSupabaseClient();
  const { data: { user }, error: userError } = await supabase.auth.getUser();

  if (userError || !user) {
    return NextResponse.json({ error: "Yetkisiz erişim. Lütfen giriş yapınız." }, { status: 401 });
  }

  const { data: factorsData, error: factorsError } = await supabase.auth.mfa.listFactors();
  const { data: aalData, error: aalError } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();

  if (factorsError || aalError) {
    return NextResponse.json(
      { error: "Faktör bilgileri alınamadı: " + (factorsError?.message || aalError?.message) },
      { status: 400 }
    );
  }

  return NextResponse.json({
    factors: factorsData?.all || [],
    totp: factorsData?.totp || [],
    assuranceLevel: aalData,
  });
}
