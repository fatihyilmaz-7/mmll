import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { calculateTopicPerformance } from "@/lib/games/engine";

/**
 * GET /api/games/stats
 * Returns personal student statistics, topic accuracy breakdown, weak topics & history (T-0112/T-0113).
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

  const admin = createAdminClient() as any;

  const [{ data: sessions }, { data: attempts }] = await Promise.all([
    admin
      .from("game_sessions")
      .select("*")
      .eq("user_id", user.id)
      .order("started_at", { ascending: false })
      .limit(30),
    admin
      .from("game_attempts")
      .select("topic_slug, is_correct, response_time_ms")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(500),
  ]);

  const sessionList = sessions || [];
  const attemptList = attempts || [];

  const totalSessions = sessionList.length;
  const totalSeconds = sessionList.reduce(
    (sum: number, s: { duration_seconds: number }) => sum + (s.duration_seconds || 0),
    0
  );
  const avgAccuracy =
    totalSessions > 0
      ? Math.round(
          sessionList.reduce(
            (sum: number, s: { accuracy_pct: number }) => sum + (s.accuracy_pct || 0),
            0
          ) / totalSessions
        )
      : 0;

  const topicBreakdown = calculateTopicPerformance(attemptList);
  const weakTopics = topicBreakdown.filter((t) => t.isWeak);

  return NextResponse.json({
    summary: {
      totalSessions,
      totalMinutes: Math.max(0, Math.round(totalSeconds / 60)),
      avgAccuracy,
      totalAttempts: attemptList.length,
    },
    topicBreakdown,
    weakTopics,
    recentSessions: sessionList,
  });
}
