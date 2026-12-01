import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const goalUpdateSchema = z.object({
  targetLevel: z.enum(["A1", "A2", "B1", "B2", "C1", "C2"]).optional(),
  targetLanguageVariant: z.enum(["British", "American"]).optional(),
  threeMonthGoalText: z.string().max(500).optional(),
  goalProgress: z.number().int().min(0).max(100).optional(),
  checkInStreak: z.boolean().optional(),
});

/**
 * GET /api/me/gamification
 * Returns user's goals, streak, and earned/available badges (T-0138..T-0140).
 */
export async function GET() {
  const supabase = createServerSupabaseClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });

  const admin = createAdminClient() as any;
  const [{ data: studentProfile }, { data: streak }, { data: allBadges }, { data: earned }] =
    await Promise.all([
      admin.from("student_profiles").select("*").eq("user_id", user.id).maybeSingle(),
      admin.from("user_streaks").select("*").eq("user_id", user.id).maybeSingle(),
      admin.from("badges").select("*"),
      admin.from("user_badges").select("badge_slug, earned_at").eq("user_id", user.id),
    ]);

  const earnedMap = new Map<string, string>(
    (earned || []).map((e: { badge_slug: string; earned_at: string }) => [e.badge_slug, e.earned_at])
  );

  return NextResponse.json({
    goals: studentProfile || null,
    streak: streak || { current_streak: 0, longest_streak: 0, last_activity_date: null },
    badges: (allBadges || []).map((b: { slug: string }) => ({
      ...b,
      earned: earnedMap.has(b.slug),
      earned_at: earnedMap.get(b.slug) || null,
    })),
  });
}

/**
 * POST /api/me/gamification
 * Updates learning goals, records daily streak check-in, and awards unlocked badges.
 */
export async function POST(req: NextRequest) {
  const supabase = createServerSupabaseClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz JSON." }, { status: 400 });
  }

  const parsed = goalUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Doğrulama hatası" }, { status: 422 });
  }

  const admin = createAdminClient() as any;
  const newlyAwarded: string[] = [];

  // 1. Update student learning goals
  if (
    parsed.data.targetLevel ||
    parsed.data.targetLanguageVariant ||
    parsed.data.threeMonthGoalText !== undefined ||
    parsed.data.goalProgress !== undefined
  ) {
    const updates: Record<string, unknown> = { user_id: user.id, updated_at: new Date().toISOString() };
    if (parsed.data.targetLevel) updates.target_level = parsed.data.targetLevel;
    if (parsed.data.targetLanguageVariant) updates.target_language_variant = parsed.data.targetLanguageVariant;
    if (parsed.data.threeMonthGoalText !== undefined) {
      updates.three_month_goal_text = parsed.data.threeMonthGoalText;
      updates.goal_set_at = new Date().toISOString();
    }
    if (parsed.data.goalProgress !== undefined) updates.goal_progress = parsed.data.goalProgress;

    await admin.from("student_profiles").upsert(updates, { onConflict: "user_id" });

    if (parsed.data.threeMonthGoalText && parsed.data.threeMonthGoalText.trim().length > 0) {
      await admin
        .from("user_badges")
        .upsert({ user_id: user.id, badge_slug: "goal-setter" }, { onConflict: "user_id,badge_slug" });
      newlyAwarded.push("goal-setter");
    }
  }

  // 2. Daily streak check-in
  if (parsed.data.checkInStreak) {
    const today = new Date().toISOString().slice(0, 10);
    const yesterday = new Date(Date.now() - 86400_000).toISOString().slice(0, 10);

    const { data: existing } = await admin
      .from("user_streaks")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle();

    let nextStreak = 1;
    if (existing?.last_activity_date === today) {
      nextStreak = existing.current_streak;
    } else if (existing?.last_activity_date === yesterday) {
      nextStreak = (existing.current_streak || 0) + 1;
    }
    const longest = Math.max(existing?.longest_streak || 0, nextStreak);

    await admin.from("user_streaks").upsert(
      {
        user_id: user.id,
        current_streak: nextStreak,
        longest_streak: longest,
        last_activity_date: today,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" }
    );

    if (nextStreak >= 5) {
      await admin
        .from("user_badges")
        .upsert({ user_id: user.id, badge_slug: "streak-5" }, { onConflict: "user_id,badge_slug" });
      newlyAwarded.push("streak-5");
    }
  }

  return NextResponse.json({ ok: true, newlyAwarded });
}
