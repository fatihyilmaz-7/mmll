import { create } from "zustand";

export interface GameAttemptRecord {
  topicId: string;
  topicName: string;
  isCorrect: boolean;
  responseTimeMs: number;
}

interface GameState {
  activeSessionId: string | null;
  gameId: string | null;
  score: number;
  streak: number;
  attempts: GameAttemptRecord[];
  startSession: (sessionId: string, gameId: string) => void;
  recordAttempt: (attempt: GameAttemptRecord) => void;
  finishSession: () => void;
}

export const useGameStore = create<GameState>((set) => ({
  activeSessionId: null,
  gameId: null,
  score: 0,
  streak: 0,
  attempts: [],
  startSession: (sessionId, gameId) =>
    set({ activeSessionId: sessionId, gameId, score: 0, streak: 0, attempts: [] }),
  recordAttempt: (attempt) =>
    set((state) => {
      const newScore = attempt.isCorrect ? state.score + 100 : state.score;
      const newStreak = attempt.isCorrect ? state.streak + 1 : 0;
      return {
        score: newScore,
        streak: newStreak,
        attempts: [...state.attempts, attempt],
      };
    }),
  finishSession: () => set({ activeSessionId: null, gameId: null }),
}));
