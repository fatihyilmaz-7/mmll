import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  getDbClient,
  getSessionPlatformUser,
  logPlatformActivity,
} from "@/lib/supabase/platform-db";

const academySchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("add_vocab"),
    word: z.string().min(1).max(120),
    translation: z.string().min(1).max(180),
    exampleSentence: z.string().max(400).optional().default(""),
    cefrLevel: z.enum(["A1", "A2", "B1", "B2", "C1", "C2"]).default("B1"),
  }),
  z.object({
    action: z.literal("review_vocab"),
    word: z.string().min(1),
    rating: z.enum(["again", "hard", "good", "easy"]),
  }),
  z.object({
    action: z.literal("delete_vocab"),
    word: z.string().min(1),
  }),
  z.object({
    action: z.literal("complete_lesson"),
    lessonSlug: z.string().min(1).max(80),
    lessonTitle: z.string().min(1).max(140),
    cefrLevel: z.enum(["A1", "A2", "B1", "B2", "C1", "C2"]),
    score: z.number().int().min(0),
    maxScore: z.number().int().min(1),
  }),
  z.object({
    action: z.literal("complete_placement"),
    determinedLevel: z.enum(["A1", "A2", "B1", "B2", "C1", "C2"]),
    recommendedTarget: z.enum(["A1", "A2", "B1", "B2", "C1", "C2"]),
    score: z.number().int().min(0),
    total: z.number().int().min(1),
  }),
]);

export async function POST(req: NextRequest) {
  const user = await getSessionPlatformUser();
  if (!user) return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz JSON." }, { status: 400 });
  }

  const parsed = academySchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: "Doğrulama hatası." }, { status: 422 });
  }

  const db = getDbClient();
  const d = parsed.data;
  const now = new Date().toISOString();

  if (d.action === "add_vocab") {
    const { error } = await db.from("vocabulary_mastery").upsert(
      {
        user_id: user.id,
        word: d.word.trim(),
        translation: d.translation.trim(),
        example_sentence: d.exampleSentence.trim(),
        cefr_level: d.cefrLevel,
        mastery_score: 30,
        review_count: 1,
        last_reviewed_at: now,
        next_review_at: now,
      },
      { onConflict: "user_id,word" }
    );
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    await logPlatformActivity({
      user,
      eventType: "VOCAB_ADDED",
      details: `Kelime defterine eklendi: ${d.word} (${d.cefrLevel})`,
    });
    return NextResponse.json({ ok: true }, { status: 201 });
  }

  if (d.action === "review_vocab") {
    const { data: cur } = await db
      .from("vocabulary_mastery")
      .select("mastery_score, review_count")
      .eq("user_id", user.id)
      .eq("word", d.word)
      .maybeSingle();

    const prevScore = Number(cur?.mastery_score ?? 30);
    const prevReviews = Number(cur?.review_count ?? 1);

    const deltaMap = { again: -20, hard: 8, good: 22, easy: 35 } as const;
    const hoursMap = { again: 0.1, hard: 8, good: 36, easy: 96 } as const;

    const nextScore = Math.max(0, Math.min(100, prevScore + deltaMap[d.rating]));
    const nextReview = new Date(Date.now() + hoursMap[d.rating] * 3600_000).toISOString();

    await db
      .from("vocabulary_mastery")
      .update({
        mastery_score: nextScore,
        review_count: prevReviews + 1,
        last_reviewed_at: now,
        next_review_at: nextReview,
      })
      .eq("user_id", user.id)
      .eq("word", d.word);

    return NextResponse.json({ ok: true, masteryScore: nextScore, nextReviewAt: nextReview });
  }

  if (d.action === "delete_vocab") {
    await db
      .from("vocabulary_mastery")
      .delete()
      .eq("user_id", user.id)
      .eq("word", d.word);
    return NextResponse.json({ ok: true });
  }

  if (d.action === "complete_lesson") {
    const { error } = await db.from("lesson_progress").upsert(
      {
        user_id: user.id,
        lesson_slug: d.lessonSlug,
        cefr_level: d.cefrLevel,
        score: d.score,
        max_score: d.maxScore,
        completed_at: now,
      },
      { onConflict: "user_id,lesson_slug" }
    );
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    const bonusXp = 750;
    await db
      .from("users")
      .update({ xp_points: (user.xpPoints || 0) + bonusXp })
      .eq("id", user.id);

    await logPlatformActivity({
      user,
      eventType: "LESSON_COMPLETED",
      details: `Akademi dersi tamamlandı: ${d.lessonTitle} (${d.score}/${d.maxScore})`,
    });
    return NextResponse.json({ ok: true, bonusXp });
  }

  if (d.action === "complete_placement") {
    const { error } = await db
      .from("users")
      .update({
        current_level: d.determinedLevel,
        target_level: d.recommendedTarget,
        xp_points: (user.xpPoints || 0) + 1_500,
      })
      .eq("id", user.id);

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    await logPlatformActivity({
      user,
      eventType: "PLACEMENT_TEST_COMPLETED",
      details: `CEFR Seviye Tespit Sınavı tamamlandı: Mevcut ${d.determinedLevel} → Hedef ${d.recommendedTarget} (${d.score}/${d.total})`,
    });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Geçersiz işlem." }, { status: 400 });
}
