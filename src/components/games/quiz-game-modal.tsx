"use client";

import * as React from "react";
import { CheckCircle2, Clock3, RotateCcw, Trophy, XCircle } from "lucide-react";
import { Button, Modal } from "@/components/ui";
import { usePlatform } from "@/lib/platform/platform-context";

interface QuizQuestion {
  prompt: string;
  options: string[];
  correctIndex: number;
  mistakeLabel: string;
}

const SIMPLE_PAST_QUESTIONS: QuizQuestion[] = [
  { prompt: "Yesterday, I ___ to the library with my classmates.", options: ["go", "went", "gone", "going"], correctIndex: 1, mistakeLabel: "go -> went" },
  { prompt: "She ___ a new English dictionary last weekend.", options: ["buy", "buyed", "bought", "buying"], correctIndex: 2, mistakeLabel: "buy -> bought" },
  { prompt: "Mr. Emre ___ us irregular verbs in Tuesday's class.", options: ["teached", "taught", "teach", "teaching"], correctIndex: 1, mistakeLabel: "teach -> taught" },
  { prompt: "We ___ the early morning train to London.", options: ["catched", "caught", "catch", "catching"], correctIndex: 1, mistakeLabel: "catch -> caught" },
  { prompt: "Fatih ___ three essays for his IELTS preparation.", options: ["writed", "written", "wrote", "writes"], correctIndex: 2, mistakeLabel: "write -> wrote" },
  { prompt: "Did you ___ the film we discussed in Speaking Club?", options: ["saw", "seen", "see", "seeing"], correctIndex: 2, mistakeLabel: "Did + V1 (see)" },
  { prompt: "They ___ not finish the assignment before midnight.", options: ["did", "were", "was", "have"], correctIndex: 0, mistakeLabel: "did not + V1" },
  { prompt: "My friend ___ me a great podcast recommendation.", options: ["bringed", "brought", "bring", "brings"], correctIndex: 1, mistakeLabel: "bring -> brought" },
  { prompt: "I ___ about moving abroad after graduation.", options: ["thinked", "thought", "think", "thinking"], correctIndex: 1, mistakeLabel: "think -> thought" },
  { prompt: "The lesson ___ exactly at 8 PM.", options: ["beginned", "begun", "began", "begins"], correctIndex: 2, mistakeLabel: "begin -> began" },
];

export function QuizGameModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { refresh } = usePlatform();
  const [index, setIndex] = React.useState(0);
  const [score, setScore] = React.useState(0);
  const [mistakes, setMistakes] = React.useState<string[]>([]);
  const [elapsed, setElapsed] = React.useState(0);
  const [selected, setSelected] = React.useState<number | null>(null);
  const [finished, setFinished] = React.useState(false);

  const reset = React.useCallback(() => {
    setIndex(0);
    setScore(0);
    setMistakes([]);
    setElapsed(0);
    setSelected(null);
    setFinished(false);
  }, []);

  React.useEffect(() => {
    if (open) reset();
  }, [open, reset]);

  React.useEffect(() => {
    if (!open || finished) return;
    const t = window.setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [open, finished]);

  const current = SIMPLE_PAST_QUESTIONS[index];

  const handleChoose = async (optIdx: number) => {
    if (selected !== null) return;
    setSelected(optIdx);
    const isCorrect = optIdx === current.correctIndex;
    const nextScore = isCorrect ? score + 1 : score;
    const nextMistakes = isCorrect ? mistakes : [...mistakes, current.mistakeLabel];
    setScore(nextScore);
    setMistakes(nextMistakes);

    window.setTimeout(async () => {
      if (index + 1 >= SIMPLE_PAST_QUESTIONS.length) {
        setFinished(true);
        await fetch("/api/platform/games", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            gameSlug: "quiz-battle",
            gameTitle: "Quiz Battle — Simple Past",
            topic: "Simple Past",
            score: nextScore,
            totalQuestions: SIMPLE_PAST_QUESTIONS.length,
            durationSeconds: Math.max(1, elapsed),
            mistakes: nextMistakes,
          }),
        });
        await refresh();
      } else {
        setIndex((i) => i + 1);
        setSelected(null);
      }
    }, 550);
  };

  return (
    <Modal isOpen={open} onClose={onClose} title="Quiz Battle — Simple Past (10 Soru)">
      {finished ? (
        <div className="space-y-4 py-3 text-center">
          <Trophy className="mx-auto h-12 w-12 text-amber-500" />
          <div>
            <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
              Skorun: {score} / {SIMPLE_PAST_QUESTIONS.length}
            </h3>
            <p className="text-xs text-slate-500">
              Süre: {elapsed} saniye · Tüm hatalar ve metrikler veritabanına kaydedildi!
            </p>
          </div>
          {mistakes.length > 0 ? (
            <div className="rounded-xl bg-rose-50 p-3 text-left dark:bg-rose-950/40">
              <p className="text-[11px] font-bold text-rose-700 dark:text-rose-300 mb-1.5">
                Hata Yapılan Noktalar:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {mistakes.map((m) => (
                  <span key={m} className="rounded-lg bg-white px-2 py-0.5 text-[11px] font-semibold text-rose-700 dark:bg-slate-900 dark:text-rose-300">
                    {m}
                  </span>
                ))}
              </div>
            </div>
          ) : null}
          <div className="flex gap-2">
            <Button variant="outline" className="flex-1 gap-1" onClick={reset}>
              <RotateCcw className="h-4 w-4" /> Tekrar Oyna
            </Button>
            <Button className="flex-1" onClick={onClose}>
              Grafikleri Gör
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Soru {index + 1} / {SIMPLE_PAST_QUESTIONS.length}</span>
            <span className="inline-flex items-center gap-1 font-mono">
              <Clock3 className="h-3.5 w-3.5" /> {elapsed}s · Skor: {score}
            </span>
          </div>

          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
            <div
              className="h-full bg-primary-600 transition-all"
              style={{ width: `${((index + 1) / SIMPLE_PAST_QUESTIONS.length) * 100}%` }}
            />
          </div>

          <p className="rounded-2xl bg-slate-50 p-4 text-sm font-bold text-slate-900 dark:bg-slate-800/70 dark:text-white">
            {current.prompt}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {current.options.map((opt, idx) => {
              const isChosen = selected === idx;
              const isRight = idx === current.correctIndex;
              return (
                <button
                  key={opt}
                  type="button"
                  disabled={selected !== null}
                  onClick={() => void handleChoose(idx)}
                  className={`flex items-center justify-between rounded-xl border px-3.5 py-3 text-left text-xs font-semibold transition ${
                    selected === null
                      ? "border-slate-200 bg-white hover:border-primary-500 hover:bg-primary-50/40 dark:border-slate-700 dark:bg-slate-900"
                      : isRight
                        ? "border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                        : isChosen
                          ? "border-rose-500 bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-300"
                          : "border-slate-200 opacity-50 dark:border-slate-800"
                  }`}
                >
                  <span>{opt}</span>
                  {selected !== null && isRight ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : null}
                  {selected !== null && isChosen && !isRight ? <XCircle className="h-4 w-4 text-rose-600" /> : null}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </Modal>
  );
}
