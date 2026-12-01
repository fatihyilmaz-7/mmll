import type { GameFinishPayload } from "@/lib/games/engine";

export interface AntiCheatVerdict {
  flagged: boolean;
  reasons: string[];
  trustScore: number; // 0..100
}

const MIN_AVG_RESPONSE_MS = 280; // Faster than human reaction + reading
const MAX_SCORE_PER_QUESTION = 250;

/**
 * Server-side Anti-Cheat anomaly validator for game sessions (T-0118).
 * Prevents forged payloads, inhuman speed bots, and impossible score tampering.
 */
export function evaluateGameAntiCheat(payload: GameFinishPayload): AntiCheatVerdict {
  const reasons: string[] = [];

  if (payload.maxScore > 0 && payload.score > payload.maxScore) {
    reasons.push("SCORE_EXCEEDS_MAX_SCORE");
  }

  const questionCount = Math.max(1, payload.attempts.length);
  if (payload.score > questionCount * MAX_SCORE_PER_QUESTION) {
    reasons.push("SCORE_CEILING_BREACHED");
  }

  if (payload.attempts.length >= 3) {
    const totalMs = payload.attempts.reduce((sum, a) => sum + Math.max(0, a.responseTimeMs), 0);
    const avgMs = totalMs / payload.attempts.length;
    if (avgMs < MIN_AVG_RESPONSE_MS) {
      reasons.push(`INHUMAN_AVG_LATENCY_${Math.round(avgMs)}MS`);
    }
  }

  if (payload.attempts.length >= 4 && payload.durationSeconds < 2) {
    reasons.push("DURATION_TOO_SHORT");
  }

  const trustScore = Math.max(0, 100 - reasons.length * 40);
  return {
    flagged: reasons.length > 0,
    reasons,
    trustScore,
  };
}
