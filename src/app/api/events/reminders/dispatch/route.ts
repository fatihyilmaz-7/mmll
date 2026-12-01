import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getUserProfile } from "@/lib/db/profiles";
import { dispatchDueEventReminders } from "@/lib/events/reminders";

/**
 * POST /api/events/reminders/dispatch
 * Zamanı gelen etkinlik hatırlatmalarını tetikler (Cron secret veya SUPER_ADMIN).
 */
export async function POST(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = req.headers.get("authorization");
  const isCron = Boolean(cronSecret && authHeader === `Bearer ${cronSecret}`);

  if (!isCron) {
    const supabase = createServerSupabaseClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();
    if (error || !user) {
      return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
    }
    const profile = await getUserProfile(user.id);
    if (!profile || (!profile.roles.includes("SUPER_ADMIN") && !profile.roles.includes("TEACHER"))) {
      return NextResponse.json({ error: "Yetkiniz bulunmamaktadır." }, { status: 403 });
    }
  }

  try {
    const summary = await dispatchDueEventReminders();
    return NextResponse.json({ ok: true, ...summary });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Hatırlatmalar gönderilemedi.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
