"use client";

import * as React from "react";
import { CheckCircle2, RotateCcw, XCircle } from "lucide-react";
import { Button, Modal, useToast } from "@/components/ui";
import { demoQuiz } from "@/data/demo";
import { useI18n } from "@/lib/i18n";
import { usePlatformStore } from "@/stores/platform-store";

export function QuizGameModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useI18n();
  const { addToast } = useToast();
  const currentUser = usePlatformStore((state) => state.currentUser);
  const submitGameResult = usePlatformStore((state) => state.submitGameResult);

  const [index, setIndex] = React.useState(0);
  const [correct, setCorrect] = React.useState(0);
  const [mistakes, setMistakes] = React.useState<string[]>([]);
  const [selected, setSelected] = React.useState<number | null>(null);
  const [finished, setFinished] = React.useState(false);
  const startedAt = React.useRef<number>(Date.now());

  const question = demoQuiz[index];

  const restart = () => {
    setIndex(0);
    setCorrect(0);
    setMistakes([]);
    setSelected(null);
    setFinished(false);
    startedAt.current = Date.now();
  };

  const handleSelect = (optionIndex: number) => {
    if (selected !== null) return;
    setSelected(optionIndex);

    if (optionIndex === question.answerIndex) {
      setCorrect((value) => value + 1);
    } else {
      setMistakes((current) => [...current, question.vocabulary]);
    }
  };

  const next = () => {
    if (index + 1 >= demoQuiz.length) {
      const finalCorrect = correct;
      const durationSeconds = Math.round((Date.now() - startedAt.current) / 1000);
      setFinished(true);
      submitGameResult({
        studentId: currentUser.id,
        studentName: currentUser.name,
        gameTitle: "Past Tense Master",
        topic: "Simple Past",
        score: finalCorrect,
        totalQuestions: demoQuiz.length,
        durationSeconds,
        mistakes,
      });
      addToast(
        t("games.resultToast", { score: finalCorrect, total: demoQuiz.length }),
        "success",
        t("games.resultToastTitle")
      );
      return;
    }
    setIndex((value) => value + 1);
    setSelected(null);
  };

  const close = () => {
    restart();
    onClose();
  };

  return (
    <Modal isOpen={open} onClose={close} title={t("games.quizTitle")} description={t("games.quizSubtitle")}>
      {finished ? (
        <div className="space-y-4 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <div>
            <p className="text-2xl font-black text-slate-900 dark:text-white">
              {correct}/{demoQuiz.length}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">{t("games.savedToMetrics")}</p>
          </div>

          {mistakes.length > 0 ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-left dark:border-amber-900 dark:bg-amber-950/40">
              <p className="mb-1 text-[10px] font-bold uppercase tracking-wide text-amber-700 dark:text-amber-300">
                {t("games.weakTopics")}
              </p>
              <ul className="space-y-0.5 text-[11px] text-amber-800 dark:text-amber-200">
                {Array.from(new Set(mistakes)).map((item) => (
                  <li key={item}>• {item}</li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
              {t("games.perfect")}
            </p>
          )}

          <div className="flex gap-2">
            <Button variant="outline" className="flex-1 gap-1" onClick={restart}>
              <RotateCcw className="h-4 w-4" />
              {t("games.retry")}
            </Button>
            <Button className="flex-1" onClick={close}>
              {t("common.close")}
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-[10px] font-semibold text-slate-500 dark:text-slate-400">
            <span>
              {t("games.questionOf", { current: index + 1, total: demoQuiz.length })}
            </span>
            <span className="rounded-full bg-primary-50 px-2 py-0.5 text-primary-700 dark:bg-primary-950 dark:text-primary-300">
              {t("games.correctCount", { count: correct })}
            </span>
          </div>

          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
            <div
              className="h-full rounded-full bg-primary-600 transition-all"
              style={{ width: `${((index + (selected !== null ? 1 : 0)) / demoQuiz.length) * 100}%` }}
            />
          </div>

          <p className="text-sm font-bold text-slate-900 dark:text-white">{question.prompt}</p>

          <div className="space-y-1.5">
            {question.options.map((option, optionIndex) => {
              const isAnswer = optionIndex === question.answerIndex;
              const isPicked = optionIndex === selected;
              const showState = selected !== null;

              return (
                <button
                  key={option}
                  type="button"
                  onClick={() => handleSelect(optionIndex)}
                  className={`flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-left text-xs font-medium transition ${
                    showState && isAnswer
                      ? "border-emerald-400 bg-emerald-50 text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950 dark:text-emerald-200"
                      : showState && isPicked
                        ? "border-rose-400 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-200"
                        : "border-slate-200 bg-white text-slate-700 hover:border-primary-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  }`}
                >
                  <span>{option}</span>
                  {showState && isAnswer ? <CheckCircle2 className="h-4 w-4" /> : null}
                  {showState && isPicked && !isAnswer ? <XCircle className="h-4 w-4" /> : null}
                </button>
              );
            })}
          </div>

          <Button className="w-full" disabled={selected === null} onClick={next}>
            {index + 1 >= demoQuiz.length ? t("games.finish") : t("games.next")}
          </Button>
        </div>
      )}
    </Modal>
  );
}
