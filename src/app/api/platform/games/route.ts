import { NextResponse, type NextRequest } from "next/server";
import crypto from "node:crypto";
import { z } from "zod";
import { getDb } from "@/lib/db/sqlite";
import { getSessionUser, logActivity } from "@/lib/auth/local-auth";

const gameResultSchema = z.object({
  gameSlug: z.string().min(1).max(60),
  gameTitle: z.string().min(1).max(120),
  topic: z.string().min(1).max(120),
  score: z.number().int().min(0),
  totalQuestions: z.number().int().min(1),
  durationSeconds: z.number().int().min(1).max(7200),
  mistakes: z.array(z.string()).default([]),
});

/**
 * POST /api/platform/games
 * Persists every game session's duration, score, topic & exact mistakes into SQLite
 * (e.g. "Fatih Yılmaz Simple Past konusunda 5/10 yaptı").
 */
export async function POST(req: NextRequest) {
  const user = getSessionUser();
  if (!user) return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz JSON." }, { status: 400 });
  }

  const parsed = gameResultSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Doğrulama hatası", details: parsed.error.flatten() }, { status: 422 });
  }

  const d = parsed.data;
  const accuracyPct = Math.min(100, Math.round((d.score / d.totalQuestions) * 100));
  const summaryText = `${user.name} ${d.topic} konusunda ${d.score}/${d.totalQuestions} yaptı`;
  const id = `gr-${crypto.randomUUID().slice(0, 10)}`;
  const now = new Date().toISOString();

  const db = getDb();
  db.prepare(
    `
    INSERT INTO game_results (id, user_id, game_slug, game_title, topic, score, total_questions, accuracy_pct, duration_seconds, mistakes_json, summary_text, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `
  ).run(
    id,
    user.id,
    d.gameSlug,
    d.gameTitle,
    d.topic,
    d.score,
    d.totalQuestions,
    accuracyPct,
    d.durationSeconds,
    JSON.stringify(d.mistakes),
    summaryText,
    now
  );

  logActivity({
    user,
    eventType: "GAME_COMPLETED",
    details: `${summaryText} (${d.durationSeconds} sn · %${accuracyPct})`,
  });

  return NextResponse.json({ ok: true, id, summaryText, accuracyPct }, { status: 201 });
}
