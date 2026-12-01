import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getUserProfile } from "@/lib/db/profiles";
import { assertCanAccessClass } from "@/lib/auth/scope";
import { ForbiddenError } from "@/lib/auth/rbac";
import { calculateTopicPerformance } from "@/lib/games/engine";

interface RouteParams {
  params: { id: string };
}

/**
 * GET /api/teacher/classes/[id]/metrics
 * Class-specific engagement, accuracy, and weak topics API (T-0127).
 */
export async function GET(req: NextRequest, { params }: RouteParams) {
  const supabase = createServerSupabaseClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });

  const profile = await getUserProfile(user.id);
  if (!profile) return NextResponse.json({ error: "Profil bulunamadı." }, { status: 403 });

  try {
    await assertCanAccessClass({ userId: user.id, roles: profile.roles }, params.id);
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    throw err;
  }

  const admin = createAdminClient() as any;
  const { data: roster } = await admin
    .from("class_students")
    .select("student_id")
    .eq("class_id", params.id)
    .is("left_at", null);

  const studentIds = (roster || []).map((r: { student_id: string }) => r.student_id);
  if (studentIds.length === 0) {
    return NextResponse.json({
      classId: params.id,
      enrolledCount: 0,
      avgAccuracy: 0,
      totalSessions: 0,
      topicBreakdown: [],
    });
  }

  const [{ data: sessions }, { data: attempts }] = await Promise.all([
    admin.from("game_sessions").select("accuracy_pct, duration_seconds").in("user_id", studentIds),
    admin
      .from("game_attempts")
      .select("topic_slug, is_correct, response_time_ms")
      .in("user_id", studentIds)
      .limit(1000),
  ]);

  const list = sessions || [];
  const avgAccuracy =
    list.length > 0
      ? Math.round(
          list.reduce((s: number, row: { accuracy_pct: number }) => s + (row.accuracy_pct || 0), 0) /
            list.length
        )
      : 0;

  return NextResponse.json({
    classId: params.id,
    enrolledCount: studentIds.length,
    avgAccuracy,
    totalSessions: list.length,
    topicBreakdown: calculateTopicPerformance(attempts || []),
  });
}
