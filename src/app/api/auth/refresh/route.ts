import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { rotateSessionToken, TokenReuseError } from "@/lib/auth/session-service";

const refreshSchema = z.object({
  refresh_token: z.string().min(1, "Refresh token zorunludur."),
});

/**
 * Token Refresh API with Rotation & Reuse Detection (POST /api/auth/refresh)
 * Conforms to ADR-003 and Master Specification §4.1
 */
export async function POST(req: NextRequest) {
  const supabase = createServerSupabaseClient();

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz istek gövdesi." }, { status: 400 });
  }

  const parsed = refreshSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Doğrulama hatası", details: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  const oldRefreshToken = parsed.data.refresh_token;

  // 1. Supabase Auth token refresh
  const { data, error } = await supabase.auth.refreshSession({
    refresh_token: oldRefreshToken,
  });

  if (error || !data?.session) {
    return NextResponse.json(
      { error: "Oturum yenilenemedi: " + (error?.message || "Geçersiz token") },
      { status: 401 }
    );
  }

  const newRefreshToken = data.session.refresh_token;

  // 2. Perform rotation and reuse check in our auth_sessions store
  try {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0] || req.ip || undefined;
    const userAgent = req.headers.get("user-agent") || undefined;

    await rotateSessionToken(oldRefreshToken, newRefreshToken, {
      ip,
      userAgent,
    });
  } catch (err: unknown) {
    if (err instanceof TokenReuseError) {
      // Replay attack / Token theft detected!
      // Sign out current supabase session to be safe
      await supabase.auth.signOut();
      return NextResponse.json(
        {
          error: "Güvenlik İhlali: Token yeniden kullanım tespiti. Tüm oturumlarınız sonlandırıldı.",
          security_incident: "TOKEN_REUSE_DETECTED",
        },
        { status: 401 }
      );
    }

    // Other unexpected rotation error
    const msg = err instanceof Error ? err.message : "Rotasyon hatası";
    return NextResponse.json({ error: msg }, { status: 500 });
  }

  return NextResponse.json({
    access_token: data.session.access_token,
    refresh_token: data.session.refresh_token,
    expires_in: data.session.expires_in,
    token_type: data.session.token_type,
    user: data.user,
  });
}
