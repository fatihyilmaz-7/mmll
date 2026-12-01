"use client";

import * as React from "react";
import { Award, Clock, Flame, RotateCcw, Trophy } from "lucide-react";
import { Button, Card } from "@/components/ui";

interface GameHudProps {
  title: string;
  currentStep: number;
  totalSteps: number;
  score: number;
  elapsedSeconds: number;
  streak?: number;
}

export function GameHud({
  title,
  currentStep,
  totalSteps,
  score,
  elapsedSeconds,
  streak = 0,
}: GameHudProps) {
  const pct = totalSteps > 0 ? Math.min(100, Math.round((currentStep / totalSteps) * 100)) : 0;

  return (
    <div className="space-y-2 pb-2 border-b border-slate-100 dark:border-slate-800">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-bold text-slate-900 dark:text-white truncate">{title}</span>
        <div className="flex items-center gap-2 shrink-0">
          {streak >= 2 ? (
            <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-50 px-2 py-0.5 font-bold text-amber-700 dark:bg-amber-950 dark:text-amber-300">
              <Flame className="h-3 w-3" /> {streak}x
            </span>
          ) : null}
          <span className="inline-flex items-center gap-1 rounded-full bg-primary-50 px-2 py-0.5 font-bold text-primary-700 dark:bg-primary-950 dark:text-primary-300">
            <Trophy className="h-3 w-3" /> {score}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            <Clock className="h-3 w-3" /> {elapsedSeconds}s
          </span>
        </div>
      </div>

      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
        <div
          className="h-full rounded-full bg-gradient-to-r from-primary-600 to-emerald-500 transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

interface GameFinishViewProps {
  title: string;
  score: number;
  maxScore: number;
  durationSeconds: number;
  onReplay: () => void;
  onClose: () => void;
}

export function GameFinishView({
  title,
  score,
  maxScore,
  durationSeconds,
  onReplay,
  onClose,
}: GameFinishViewProps) {
  const accuracy = maxScore > 0 ? Math.round((score / maxScore) * 100) : 0;

  return (
    <div className="space-y-4 py-4 text-center">
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400">
        <Award className="h-9 w-9" />
      </div>
      <div>
        <h3 className="text-base font-bold text-slate-900 dark:text-white">{title} Tamamlandı!</h3>
        <p className="mt-1 text-xs text-slate-500">Performansın profiline ve liderlik tablosuna işlendi.</p>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <Card className="p-2.5">
          <p className="text-[10px] text-slate-500">Skor</p>
          <p className="text-lg font-black text-primary-600">
            {score}/{maxScore}
          </p>
        </Card>
        <Card className="p-2.5">
          <p className="text-[10px] text-slate-500">Doğruluk</p>
          <p className="text-lg font-black text-emerald-600">{accuracy}%</p>
        </Card>
        <Card className="p-2.5">
          <p className="text-[10px] text-slate-500">Süre</p>
          <p className="text-lg font-black text-slate-900 dark:text-white">{durationSeconds}s</p>
        </Card>
      </div>

      <div className="flex gap-2">
        <Button variant="outline" className="flex-1 gap-1.5" onClick={onReplay}>
          <RotateCcw className="h-4 w-4" />
          Tekrar Oyna
        </Button>
        <Button variant="primary" className="flex-1" onClick={onClose}>
          Bitir
        </Button>
      </div>
    </div>
  );
}
