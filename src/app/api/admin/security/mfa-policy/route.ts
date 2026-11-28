import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getUserProfile } from "@/lib/db/profiles";
import { getMfaPolicy, updateMfaPolicy } from "@/lib/auth/mfa-policy";

const policyUpdateSchema = z.object({
  enforce_teacher: z.boolean().optional(),
  enforce_admin: z.boolean().optional(),
  grace_period_days: z.number().min(0).max(30).optional(),
});

/**
 * Get MFA Policy API (GET /api/admin/security/mfa-policy)
 */
export async function GET() {
  const supabase = createServerSupabaseClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  const profile = await getUserProfile(user.id);
  if (!profile || !profile.roles.includes("SUPER_ADMIN")) {
    return NextResponse.json({ error: "Bu işlem için SUPER_ADMIN yetkisi gereklidir." }, { status: 403 });
  }

  const policy = await getMfaPolicy();
  return NextResponse.json({ policy });
}

/**
 * Update MFA Policy API (POST /api/admin/security/mfa-policy)
 */
export async function POST(req: NextRequest) {
  const supabase = createServerSupabaseClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  const profile = await getUserProfile(user.id);
  if (!profile || !profile.roles.includes("SUPER_ADMIN")) {
    return NextResponse.json({ error: "Bu işlem için SUPER_ADMIN yetkisi gereklidir." }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz istek gövdesi." }, { status: 400 });
  }

  const parsed = policyUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Doğrulama hatası", details: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  try {
    const updated = await updateMfaPolicy(parsed.data);
    return NextResponse.json({
      message: "2FA zorunluluk politikası başarıyla güncellendi.",
      policy: updated,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Güncelleme başarısız";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
