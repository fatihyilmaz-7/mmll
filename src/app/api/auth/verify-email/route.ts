/**
 * E-posta doğrulama API (GET /api/auth/verify-email).
 *
 * Supabase Auth'tan gelen token_hash ile e-posta onayını doğrular.
 * Supabase config.toml'da `enable_confirmations = true` olduğundan
 * yeni kayitlari onay bekleyen durumda baslar.
 */
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const verifySchema = z.object({
  token_hash: z.string().min(1, "Token zorunludur."),
  type: z.string().default("email"),
});

export async function GET(req: NextRequest) {
  const supabase = createServerSupabaseClient();
  const searchParams = req.nextUrl.searchParams;

  const parsed = verifySchema.safeParse({
    token_hash: searchParams.get("token_hash"),
    type: searchParams.get("type") || "email",
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Geçersiz doğrulama token'ı." },
      { status: 422 }
    );
  }

  const { token_hash } = parsed.data;

  const { error } = await supabase.auth.verifyOtp({
    token_hash,
    type: "email",
  });

  if (error) {
    return NextResponse.json(
      { error: "E-posta doğrulaması başarısız: " + error.message },
      { status: 400 }
    );
  }

  return NextResponse.redirect(
    new URL("/login?verified=1", req.nextUrl.origin)
  );
}
