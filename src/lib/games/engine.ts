/**
 * Modular GameEngine Interface & Shared Types (T-0103).
 * Every game in LangRoom implements a consistent lifecycle: init -> play -> attempt -> finish.
 */

export type GameSlug =
  | "word-match"
  | "quiz-battle"
  | "sentence-builder"
  | "listening-challenge"
  | "speed-spelling";

export interface GameAttemptInput {
  topicSlug: string;
  promptText: string;
  expectedAnswer: string;
  submittedAnswer: string;
  isCorrect: boolean;
  responseTimeMs: number;
}

export interface GameFinishPayload {
  gameSlug: GameSlug;
  score: number;
  maxScore: number;
  durationSeconds: number;
  attempts: GameAttemptInput[];
}

export interface GameEngine<TState, TAction> {
  slug: GameSlug;
  createInitialState: () => TState;
  reduce: (state: TState, action: TAction) => TState;
  isFinished: (state: TState) => boolean;
  summarize: (state: TState) => GameFinishPayload;
}

export interface TopicPerformanceSummary {
  topicSlug: string;
  attempts: number;
  correct: number;
  accuracyPct: number;
  avgResponseMs: number;
  isWeak: boolean;
}

export function calculateTopicPerformance(
  attempts: Array<{ topic_slug: string; is_correct: boolean; response_time_ms: number }>
): TopicPerformanceSummary[] {
  const map = new Map<string, { attempts: number; correct: number; totalMs: number }>();

  for (const item of attempts) {
    const entry = map.get(item.topic_slug) ?? { attempts: 0, correct: 0, totalMs: 0 };
    entry.attempts += 1;
    if (item.is_correct) entry.correct += 1;
    entry.totalMs += Math.max(0, item.response_time_ms || 0);
    map.set(item.topic_slug, entry);
  }

  return Array.from(map.entries())
    .map(([topicSlug, stat]) => {
      const accuracyPct = stat.attempts > 0 ? Math.round((stat.correct / stat.attempts) * 100) : 0;
      return {
        topicSlug,
        attempts: stat.attempts,
        correct: stat.correct,
        accuracyPct,
        avgResponseMs: stat.attempts > 0 ? Math.round(stat.totalMs / stat.attempts) : 0,
        isWeak: stat.attempts >= 2 && accuracyPct < 70,
      };
    })
    .sort((a, b) => a.accuracyPct - b.accuracyPct);
}
