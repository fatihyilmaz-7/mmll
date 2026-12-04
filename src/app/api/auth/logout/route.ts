import { NextResponse } from "next/server";
import {
  getServerAuthClient,
  getSessionPlatformUser,
  isSupabaseConfigured,
  logPlatformActivity,
} from "@/lib/supabase/platform-db";

export async function POST() {
  if (isSupabaseConfigured()) {
    const user = await getSessionPlatformUser();
    if (user) {
      await logPlatformActivity({
        user,
        eventType: "AUTH_LOGOUT",
        details: "Kullanıcı güvenli çıkış yaptı",
      });
    }
    const supabase = getServerAuthClient();
    await supabase.auth.signOut();
  }
  return NextResponse.json({ ok: true });
}
