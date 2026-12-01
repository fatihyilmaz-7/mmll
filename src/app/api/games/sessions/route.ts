import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { evaluateGameAntiCheat } from "@/lib/games/anti-cheat";
import { trackActivityEvent, ACTIVITY_EVENT_TYPES } from "@/lib/telemetry/events";

const attemptSchema = z.object({
  topicSlug: z.string().min(1).max(60),
  promptText: z.string().min(1).max(500),
  expectedAnswer: z.string().min(1).max(300),
  submittedAnswer: z.string().max(300),
  isCorrect: z.boolean(),
  responseTimeMs: z.number().int().min(0).max(300_000),
});

const createSessionSchema = z.object({
  gameSlug: z.enum([
    "word-match",
    "quiz-battle",
    "sentence-builder",
    "listening-challenge",
    "speed-spelling",
  ]),
  mode: z.enum(["solo", "competitive"]).default("solo"),
  score: z.number().int().min(0),
  maxScore: z.number().int().min(1),
  durationSeconds: z.number().int().min(0).max(7200),
  attempts: z.array(attemptSchema).max(100).default([]),
});

/**
 * GET /api/games/sessions
 * Lists the authenticated user's game session history (T-0104/T-0115).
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
  const { data: sessions, error: queryError } = await admin
    .from("game_sessions")
    .select("*")
    .eq("user_id", user.id)
    .order("started_at", { ascending: false })
    .limit(50);

  if (queryError) {
    return NextResponse.json({ error: queryError.message }, { status: 500 });
  }

  return NextResponse.json({ sessions: sessions || [] });
}

/**
 * POST /api/games/sessions
 * Records a completed game session + attempts, runs anti-cheat, updates seasonal leaderboard (T-0104/T-0111/T-0116/T-0118).
 */
export async function POST(req: NextRequest) {
  const supabase = createServerSupabaseClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz JSON." }, { status: 400 });
  }

  const parsed = createSessionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Doğrulama hatası", details: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  const payload = parsed.data;
  const antiCheat = evaluateGameAntiCheat(payload);

  const correctCount = payload.attempts.filter((a) => a.isCorrect).length;
  const accuracyPct =
    payload.attempts.length > 0
      ? Math.round((correctCount / payload.attempts.length) * 100)
      : Math.min(100, Math.round((payload.score / payload.maxScore) * 100));

  const admin = createAdminClient() as any;
  const { data: game } = await admin
    .from("games")
    .select("id")
    .eq("slug", payload.gameSlug)
    .maybeSingle();

  const { data: session, error: insertError } = await admin
    .from("game_sessions")
    .insert({
      game_id: game?.id ?? null,
      game_slug: payload.gameSlug,
      user_id: user.id,
      mode: payload.mode,
      score: payload.score,
      max_score: payload.maxScore,
      accuracy_pct: accuracyPct,
      duration_seconds: payload.durationSeconds,
      status: "completed",
      anti_cheat_flag: antiCheat.flagged,
      anti_cheat_reason: antiCheat.reasons.join(",") || null,
      finished_at: new Date().toISOString(),
    })
    .select("*")
    .single();

  if (insertError || !session) {
    return NextResponse.json({ error: insertError?.message || "Oturum kaydedilemedi." }, { status: 400 });
  }

  if (payload.attempts.length > 0) {
    await admin.from("game_attempts").insert(
      payload.attempts.map((a) => ({
        session_id: session.id,
        user_id: user.id,
        topic_slug: a.topicSlug,
        prompt_text: a.promptText,
        expected_answer: a.expectedAnswer,
        submitted_answer: a.submittedAnswer,
        is_correct: a.isCorrect,
        response_time_ms: a.responseTimeMs,
      }))
    );
  }

  // Update active season leaderboard only if anti-cheat passed
  if (!antiCheat.flagged) {
    const { data: activeSeason } = await admin
      .from("seasons")
      .select("id")
      .eq("is_active", true)
      .order("starts_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (activeSeason?.id) {
      const { data: existing } = await admin
        .from("leaderboards")
        .select("best_score, total_points, games_played")
        .eq("season_id", activeSeason.id)
        .eq("game_slug", payload.gameSlug)
        .eq("user_id", user.id)
        .maybeSingle();

      const nextBest = Math.max(existing?.best_score || 0, payload.score);
      const nextTotal = (existing?.total_points || 0) + payload.score;
      const nextPlayed = (existing?.games_played || 0) + 1;

      await admin.from("leaderboards").upsert(
        {
          season_id: activeSeason.id,
          game_slug: payload.gameSlug,
          user_id: user.id,
          best_score: nextBest,
          total_points: nextTotal,
          games_played: nextPlayed,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "season_id,game_slug,user_id" }
      );
    }
  }

  await trackActivityEvent({
    userId: user.id,
    eventType: ACTIVITY_EVENT_TYPES.GAME_COMPLETED,
    entityType: "GAME_SESSION",
    entityId: session.id,
    payload: {
      game_slug: payload.gameSlug,
      score: payload.score,
      accuracy_pct: accuracyPct,
      anti_cheat_flagged: antiCheat.flagged,
    },
  });

  return NextResponse.json({ session, antiCheat }, { status: 201 });
}
