import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  getDbClient,
  getSessionPlatformUser,
  logPlatformActivity,
} from "@/lib/supabase/platform-db";

const gameSubmitSchema = z.object({
  gameSlug: z.string().min(1).max(60),
  gameTitle: z.string().min(1).max(140),
  topic: z.string().min(1).max(100),
  cefrLevel: z.enum(["A1", "A2", "B1", "B2", "C1", "C2"]).optional().default("B1"),
  score: z.number().int().min(0),
  totalQuestions: z.number().int().min(1),
  durationSeconds: z.number().int().min(1),
  mistakes: z.array(z.string()).default([]),
  mistakeCards: z
    .array(
      z.object({
        word: z.string().min(1),
        translation: z.string().default(""),
        example: z.string().optional().default(""),
      })
    )
    .optional()
    .default([]),
});

export async function POST(req: NextRequest) {
  const user = await getSessionPlatformUser();
  if (!user) return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz JSON." }, { status: 400 });
  }

  const parsed = gameSubmitSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: "Doğrulama hatası." }, { status: 422 });
  }

  const d = parsed.data;
  const accuracyPct = Math.min(
    100,
    Math.max(0, Math.round((d.score / Math.max(1, d.totalQuestions)) * 100))
  );
  const summaryText = `${user.name} ${d.topic} (${d.gameTitle}) oyununda ${d.score}/${d.totalQuestions} yaptı`;

  const db = getDbClient();

  const { data: inserted, error } = await db
    .from("game_results")
    .insert({
      user_id: user.id,
      game_slug: d.gameSlug,
      game_title: d.gameTitle,
      topic: d.topic,
      cefr_level: d.cefrLevel,
      score: d.score,
      total_questions: d.totalQuestions,
      accuracy_pct: accuracyPct,
      duration_seconds: d.durationSeconds,
      mistakes: Array.from(new Set(d.mistakes)).slice(0, 30),
      summary_text: summaryText,
    })
    .select("id")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  // Award XP based on score + accuracy (scaled for large tier progression)
  const earnedXp = Math.max(150, d.score * 120 + accuracyPct * 5);
  await db
    .from("users")
    .update({ xp_points: (user.xpPoints || 0) + earnedXp })
    .eq("id", user.id);

  // Automatically funnel mistakes into Spaced Repetition Vocabulary Deck (SRS)!
  const now = new Date().toISOString();
  const srsEntries =
    d.mistakeCards.length > 0
      ? d.mistakeCards.map((c) => ({
          user_id: user.id,
          word: c.word.slice(0, 120),
          translation: c.translation.slice(0, 180) || d.topic,
          example_sentence: c.example || "",
          cefr_level: d.cefrLevel,
          mastery_score: 20,
          review_count: 1,
          last_reviewed_at: now,
          next_review_at: now,
        }))
      : d.mistakes.slice(0, 10).map((m) => {
          const [left, right] = m.includes("->") ? m.split("->") : m.includes("=") ? m.split("=") : [m, d.topic];
          return {
            user_id: user.id,
            word: left.trim().slice(0, 120),
            translation: (right || d.topic).trim().slice(0, 180),
            example_sentence: "",
            cefr_level: d.cefrLevel,
            mastery_score: 20,
            review_count: 1,
            last_reviewed_at: now,
            next_review_at: now,
          };
        });

  if (srsEntries.length > 0) {
    await db
      .from("vocabulary_mastery")
      .upsert(srsEntries, { onConflict: "user_id,word" });
  }

  await logPlatformActivity({
    user,
    eventType: "GAME_COMPLETED",
    details: `${summaryText} (%${accuracyPct}, ${d.durationSeconds} sn, +${earnedXp} XP)`,
  });

  return NextResponse.json(
    { ok: true, id: inserted.id, accuracyPct, earnedXp, summaryText },
    { status: 201 }
  );
}
