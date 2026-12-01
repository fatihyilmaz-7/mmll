import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getUserProfile } from "@/lib/db/profiles";

/**
 * GET /api/admin/analytics/kpis
 * SuperAdmin platform-wide KPIs + live activity feed (T-0129 & T-0130).
 */
export async function GET() {
  const supabase = createServerSupabaseClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  const profile = await getUserProfile(user.id);
  if (!profile?.roles.includes("SUPER_ADMIN")) {
    return NextResponse.json({ error: "SUPER_ADMIN yetkisi gereklidir." }, { status: 403 });
  }

  const admin = createAdminClient() as any;
  const sevenDaysAgo = new Date(Date.now() - 7 * 86400_000).toISOString();

  const [
    { count: totalUsers },
    { count: openRooms },
    { count: totalGameSessions },
    { count: openSpamReports },
    { data: liveFeed },
    { data: dailyStats },
  ] = await Promise.all([
    admin.from("users").select("id", { count: "exact", head: true }).is("deleted_at", null),
    admin.from("speaking_rooms").select("id", { count: "exact", head: true }).eq("status", "open"),
    admin.from("game_sessions").select("id", { count: "exact", head: true }),
    admin.from("spam_reports").select("id", { count: "exact", head: true }).eq("status", "open"),
    admin
      .from("activity_events")
      .select("id, user_id, event_type, entity_type, payload, created_at, user:users!user_id(display_name)")
      .order("created_at", { ascending: false })
      .limit(30),
    admin
      .from("platform_daily_stats")
      .select("*")
      .gte("day", sevenDaysAgo.slice(0, 10))
      .order("day", { ascending: true }),
  ]);

  return NextResponse.json({
    kpis: {
      totalUsers: totalUsers || 0,
      openRooms: openRooms || 0,
      totalGameSessions: totalGameSessions || 0,
      openSpamReports: openSpamReports || 0,
    },
    dailyStats: dailyStats || [],
    liveFeed: liveFeed || [],
  });
}
