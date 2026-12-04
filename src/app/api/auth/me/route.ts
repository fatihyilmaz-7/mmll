import { NextResponse } from "next/server";
import { getSessionPlatformUser, isSupabaseConfigured } from "@/lib/supabase/platform-db";

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase yapılandırılmadı." }, { status: 503 });
  }
  const user = await getSessionPlatformUser();
  if (!user) {
    return NextResponse.json({ error: "Oturum bulunamadı." }, { status: 401 });
  }
  return NextResponse.json({ user });
}
