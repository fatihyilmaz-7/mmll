import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getUserProfile } from "@/lib/db/profiles";
import { getAccessibleStudentIds } from "@/lib/auth/scope";
import { calculateTopicPerformance } from "@/lib/games/engine";

/**
 * GET /api/teacher/insights
 * Scope-filtered student performance & weak-topic insights for teachers (T-0126).
 */
export async function GET() {
  const supabase = createServerSupabaseClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  const profile = await getUserProfile(user.id);
  if (!profile || (!profile.roles.includes("TEACHER") && !profile.roles.includes("SUPER_ADMIN"))) {
    return NextResponse.json({ error: "Öğretmen yetkisi gereklidir." }, { status: 403 });
  }

  const studentIds = await getAccessibleStudentIds({ userId: user.id, roles: profile.roles });
  if (studentIds.length === 0) {
    return NextResponse.json({
      studentCount: 0,
      avgAccuracy: 0,
      totalSessions: 0,
      topicBreakdown: [],
      students: [],
    });
  }

  const admin = createAdminClient() as any;
  const [{ data: sessions }, { data: attempts }, { data: students }] = await Promise.all([
    admin
      .from("game_sessions")
      .select("user_id, score, max_score, accuracy_pct, duration_seconds, started_at")
      .in("user_id", studentIds)
      .order("started_at", { ascending: false })
      .limit(500),
    admin
      .from("game_attempts")
      .select("topic_slug, is_correct, response_time_ms")
      .in("user_id", studentIds)
      .limit(1000),
    admin.from("users").select("id, display_name, last_seen_at").in("id", studentIds),
  ]);

  const sessionList = sessions || [];
  const totalSessions = sessionList.length;
  const avgAccuracy =
    totalSessions > 0
      ? Math.round(
          sessionList.reduce((s: number, row: { accuracy_pct: number }) => s + (row.accuracy_pct || 0), 0) /
            totalSessions
        )
      : 0;

  const perStudent = (students || []).map((st: { id: string; display_name: string; last_seen_at: string | null }) => {
    const mine = sessionList.filter((s: { user_id: string }) => s.user_id === st.id);
    const acc =
      mine.length > 0
        ? Math.round(
            mine.reduce((sum: number, s: { accuracy_pct: number }) => sum + (s.accuracy_pct || 0), 0) /
              mine.length
          )
        : 0;
    return {
      id: st.id,
      display_name: st.display_name,
      last_seen_at: st.last_seen_at,
      sessions_count: mine.length,
      avg_accuracy: acc,
    };
  });

  return NextResponse.json({
    studentCount: studentIds.length,
    avgAccuracy,
    totalSessions,
    topicBreakdown: calculateTopicPerformance(attempts || []),
    students: perStudent,
  });
}
