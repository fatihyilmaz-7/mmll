import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { verifyAndConsumeBackupCode } from "@/lib/auth/backup-codes";

const verifyCodeSchema = z.object({
  code: z.string().min(8, "Yedek kod en az 8 karakter olmalıdır."),
});

/**
 * Verify Backup Code API (POST /api/auth/mfa/backup-codes/verify)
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

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz istek gövdesi." }, { status: 400 });
  }

  const parsed = verifyCodeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Doğrulama hatası", details: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  const success = await verifyAndConsumeBackupCode(user.id, parsed.data.code);
  if (!success) {
    return NextResponse.json(
      { error: "Geçersiz veya daha önce kullanılmış yedek kod." },
      { status: 400 }
    );
  }

  return NextResponse.json({
    message: "Yedek kod başarıyla doğrulandı.",
  });
}
