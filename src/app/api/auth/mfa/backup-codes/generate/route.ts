import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  createAndStoreBackupCodes,
  getRemainingBackupCodesCount,
} from "@/lib/auth/backup-codes";

/**
 * Generate / Rotate Backup Codes API (POST /api/auth/mfa/backup-codes/generate)
 */
export async function POST() {
  const supabase = createServerSupabaseClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return NextResponse.json({ error: "Yetkisiz erişim. Lütfen giriş yapınız." }, { status: 401 });
  }

  try {
    const codes = await createAndStoreBackupCodes(user.id, 10);
    return NextResponse.json({
      message: "Yedek kodlar başarıyla oluşturuldu.",
      codes,
      count: codes.length,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Yedek kodlar oluşturulamadı.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

/**
 * Get Backup Codes Count API (GET /api/auth/mfa/backup-codes/generate)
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

  const count = await getRemainingBackupCodesCount(user.id);
  return NextResponse.json({ remainingCount: count });
}
