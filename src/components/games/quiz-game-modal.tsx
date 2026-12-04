"use client";

import * as React from "react";
import { CheckCircle2, Clock3, RotateCcw, Sparkles, Trophy, XCircle } from "lucide-react";
import { Button, Modal } from "@/components/ui";
import { usePlatform } from "@/lib/platform/platform-context";
import {
  getFilteredChallenges,
  shuffleArray,
  type ArcadeChallenge,
  type CefrFilter,
  type GameTopicKey,
} from "@/lib/games/question-bank";
import { playArcadeSfx } from "@/lib/games/sfx";

interface Props {
  open: boolean;
  onClose: () => void;
  topic?: GameTopicKey;
  cefr?: CefrFilter;
}

export function QuizGameModal({ open, onClose, topic = "ALL", cefr = "ALL" }: Props) {
  const { refresh } = usePlatform();
  const [questions, setQuestions] = React.useState<
    Array<{ item: ArcadeChallenge; options: string[] }>
  >([]);
  const [index, setIndex] = React.useState(0);
  const [score, setScore] = React.useState(0);
  const [streak, setStreak] = React.useState(0);
  const [mistakes, setMistakes] = React.useState<string[]>([]);
  const [elapsed, setElapsed] = React.useState(0);
  const [selected, setSelected] = React.useState<string | null>(null);
  const [fiftyUsed, setFiftyUsed] = React.useState(false);
  const [hiddenOpts, setHiddenOpts] = React.useState<string[]>([]);
  const [finished, setFinished] = React.useState(false);

  const mistakeCardsRef = React.useRef<
    Array<{ word: string; translation: string; example: string }>
  >([]);

  const reset = React.useCallback(() => {
    const raw = getFilteredChallenges(topic, cefr, 10);
    setQuestions(
      raw.map((item) => ({
        item,
        options: shuffleArray([item.correct, ...item.distractors]),
      }))
    );
    mistakeCardsRef.current = [];
    setIndex(0);
    setScore(0);
    setStreak(0);
    setMistakes([]);
    setElapsed(0);
    setSelected(null);
    setFiftyUsed(false);
    setHiddenOpts([]);
    setFinished(false);
  }, [topic, cefr]);

  React.useEffect(() => {
    if (open) reset();
  }, [open, reset]);

  React.useEffect(() => {
    if (!open || finished) return;
    const t = window.setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [open, finished]);

  const current = questions[index];

  const handleFiftyFifty = () => {
    if (!current || fiftyUsed || selected !== null) return;
    setFiftyUsed(true);
    const wrong = current.options.filter((o) => o !== current.item.correct).slice(0, 2);
    setHiddenOpts(wrong);
  };

  const handleChoose = async (opt: string) => {
    if (!current || selected !== null) return;
    setSelected(opt);
    const isCorrect = opt === current.item.correct;
    const nextScore = isCorrect ? score + 1 : score;
    const nextStreak = isCorrect ? streak + 1 : 0;
    const nextMistakes = isCorrect
      ? mistakes
      : mistakes.includes(current.item.word)
        ? mistakes
        : [...mistakes, current.item.word];

    if (!isCorrect) {
      playArcadeSfx("wrong");
      mistakeCardsRef.current.push({
        word: current.item.word,
        translation: current.item.translation,
        example: current.item.example,
      });
    } else {
      playArcadeSfx("coin");
    }

    setScore(nextScore);
    setStreak(nextStreak);
    setMistakes(nextMistakes);

    window.setTimeout(async () => {
      if (index + 1 >= questions.length) {
        setFinished(true);
        playArcadeSfx("win");
        await fetch("/api/platform/games", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            gameSlug: "quiz-battle",
            gameTitle: "Quiz Battle Arena",
            topic: topic === "ALL" ? current.item.topic : topic,
            cefrLevel: cefr === "ALL" ? current.item.cefr : cefr,
            score: nextScore,
            totalQuestions: questions.length,
            durationSeconds: Math.max(1, elapsed),
            mistakes: nextMistakes,
            mistakeCards: mistakeCardsRef.current,
          }),
        });
        await refresh();
      } else {
        setIndex((i) => i + 1);
        setSelected(null);
        setHiddenOpts([]);
      }
    }, 550);
  };

  return (
    <Modal isOpen={open} onClose={onClose} title="Quiz Battle Arena (10 Soru + 50/50 Joker)">
      {finished ? (
        <div className="space-y-4 py-3 text-center">
          <Trophy className="mx-auto h-12 w-12 text-amber-500" />
          <div>
            <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
              Skorun: {score} / {questions.length}
            </h3>
            <p className="text-xs text-slate-500">
              Süre: {elapsed} saniye · Tüm hatalar Supabase veritabanına ve SRS kelime defterine kaydedildi!
            </p>
          </div>
          {mistakes.length > 0 ? (
            <div className="rounded-xl bg-rose-50 p-3 text-left dark:bg-rose-950/40">
              <p className="mb-1.5 text-[11px] font-bold text-rose-700 dark:text-rose-300">
                Hata Yapılan Noktalar:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {mistakes.map((m) => (
                  <span
                    key={m}
                    className="rounded-lg bg-white px-2 py-0.5 text-[11px] font-semibold text-rose-700 dark:bg-slate-900 dark:text-rose-300"
                  >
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
      ) : current ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>
              Soru {index + 1} / {questions.length} · {current.item.cefr}
              {streak >= 2 ? ` · 🔥 ${streak}x Seri` : ""}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={fiftyUsed}
                onClick={handleFiftyFifty}
                className="inline-flex items-center gap-1 rounded-lg bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800 disabled:opacity-40 dark:bg-amber-950 dark:text-amber-300"
              >
                <Sparkles className="h-3 w-3" /> 50/50 Joker
              </button>
              <span className="inline-flex items-center gap-1 font-mono">
                <Clock3 className="h-3.5 w-3.5" /> {elapsed}s · Skor: {score}
              </span>
            </div>
          </div>

          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
            <div
              className="h-full bg-primary-600 transition-all"
              style={{ width: `${((index + 1) / questions.length) * 100}%` }}
            />
          </div>

          <p className="rounded-2xl bg-slate-50 p-4 text-sm font-bold text-slate-900 dark:bg-slate-800/70 dark:text-white">
            {current.item.prompt}
          </p>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {current.options.map((opt) => {
              if (hiddenOpts.includes(opt)) {
                return (
                  <div
                    key={opt}
                    className="rounded-xl border border-dashed border-slate-200 px-3.5 py-3 text-xs text-slate-300 dark:border-slate-800"
                  >
                    Elendi
                  </div>
                );
              }
              const isChosen = selected === opt;
              const isRight = opt === current.item.correct;
              return (
                <button
                  key={opt}
                  type="button"
                  disabled={selected !== null}
                  onClick={() => void handleChoose(opt)}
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
                  {selected !== null && isRight ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  ) : null}
                  {selected !== null && isChosen && !isRight ? (
                    <XCircle className="h-4 w-4 text-rose-600" />
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </Modal>
  );
}
