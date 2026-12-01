"use client";

import * as React from "react";
import Link from "next/link";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AudioLines,
  BookOpenCheck,
  Clock3,
  Crown,
  Gamepad2,
  Play,
  SpellCheck,
  Target,
  TextCursorInput,
  Timer,
  Trophy,
  Users,
} from "lucide-react";
import { Badge, Button, Card } from "@/components/ui";
import { QuizGameModal } from "@/components/games/quiz-game-modal";
import {
  InteractiveGamesModal,
  type ActiveInteractiveGame,
} from "@/components/games/interactive-games-modal";
import { useI18n } from "@/lib/i18n";
import { usePlatformStore } from "@/stores/platform-store";
import { gameStatsFor, visibleStudentsFor } from "@/lib/platform/selectors";
import type { GameDefinition, GameResult } from "@/types/platform";

const ACCENT_CLASS: Record<GameDefinition["accent"], string> = {
  primary: "bg-primary-50 text-primary-600 dark:bg-primary-950 dark:text-primary-300",
  accent: "bg-emerald-50 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-300",
  warning: "bg-amber-50 text-amber-600 dark:bg-amber-950 dark:text-amber-300",
  danger: "bg-rose-50 text-rose-600 dark:bg-rose-950 dark:text-rose-300",
  indigo: "bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-300",
};

const ICONS: Record<GameDefinition["icon"], React.ComponentType<{ className?: string }>> = {
  match: TextCursorInput,
  quiz: Trophy,
  sentence: BookOpenCheck,
  listening: AudioLines,
  spelling: SpellCheck,
};

function aggregateByTopic(results: GameResult[]) {
  const map = new Map<string, { topic: string; correct: number; total: number }>();
  results.forEach((result) => {
    const current = map.get(result.topic) ?? { topic: result.topic, correct: 0, total: 0 };
    current.correct += result.score;
    current.total += result.totalQuestions;
    map.set(result.topic, current);
  });
  return Array.from(map.values()).map((item) => ({
    topic: item.topic,
    accuracy: item.total > 0 ? Math.round((item.correct / item.total) * 100) : 0,
  }));
}

export default function GamesPage() {
  const { t } = useI18n();

  const currentUser = usePlatformStore((state) => state.currentUser);
  const users = usePlatformStore((state) => state.users);
  const games = usePlatformStore((state) => state.games);
  const results = usePlatformStore((state) => state.gameResults);
  const permissions = usePlatformStore((state) => state.teacherPermissions);

  const [quizOpen, setQuizOpen] = React.useState(false);
  const [activeGame, setActiveGame] = React.useState<ActiveInteractiveGame>(null);
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);

  const isStaff = currentUser.role === "TEACHER" || currentUser.role === "SUPER_ADMIN";
  const myStats = gameStatsFor(results, currentUser.id);

  const scopeStudents = visibleStudentsFor(currentUser, users);
  const permission = permissions[currentUser.id];
  const limitedStudents =
    currentUser.role === "TEACHER" && permission
      ? scopeStudents.slice(0, permission.maxStudentMetricsLimit)
      : scopeStudents;

  const scopeIds = new Set(limitedStudents.map((student) => student.id));
  const scopeResults = isStaff
    ? results.filter((result) => scopeIds.has(result.studentId))
    : myStats.results;

  const topicData = aggregateByTopic(scopeResults);
  const studentData = limitedStudents.map((student) => {
    const stats = gameStatsFor(results, student.id);
    return { name: student.name.split(" ")[0], accuracy: stats.accuracy, attempts: stats.attempts };
  });

  const leaderboard = React.useMemo(() => {
    const map = new Map<string, { id: string; name: string; points: number; games: number }>();
    results.forEach((r) => {
      const cur = map.get(r.studentId) ?? { id: r.studentId, name: r.studentName, points: 0, games: 0 };
      cur.points += r.score * 25;
      cur.games += 1;
      map.set(r.studentId, cur);
    });
    return Array.from(map.values()).sort((a, b) => b.points - a.points);
  }, [results]);

  const handlePlay = (game: GameDefinition) => {
    if (game.id === "game-past-tense") {
      setQuizOpen(true);
    } else if (game.id === "game-phrasal") {
      setActiveGame("word-match");
    } else if (game.id === "game-sentence") {
      setActiveGame("sentence-builder");
    } else if (game.id === "game-listening") {
      setActiveGame("listening-challenge");
    } else {
      setActiveGame("speed-spelling");
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-bold text-slate-900 dark:text-white">{t("games.title")}</h1>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">{t("games.subtitle")}</p>
      </div>

      {/* Metric cards */}
      <div className="grid grid-cols-3 gap-2">
        <Card className="p-2.5">
          <p className="flex items-center gap-1 text-[9px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            <Target className="h-3 w-3" />
            {t("games.accuracy")}
          </p>
          <p className="mt-1 text-lg font-black text-primary-600 dark:text-primary-400">{myStats.accuracy}%</p>
        </Card>
        <Card className="p-2.5">
          <p className="flex items-center gap-1 text-[9px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            <Gamepad2 className="h-3 w-3" />
            {t("games.attempts")}
          </p>
          <p className="mt-1 text-lg font-black text-slate-900 dark:text-white">{myStats.attempts}</p>
        </Card>
        <Card className="p-2.5">
          <p className="flex items-center gap-1 text-[9px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            <Clock3 className="h-3 w-3" />
            {t("games.minutes")}
          </p>
          <p className="mt-1 text-lg font-black text-slate-900 dark:text-white">{myStats.totalMinutes}</p>
        </Card>
      </div>

      {/* Game catalog */}
      <section className="space-y-2">
        <h2 className="px-1 text-sm font-bold text-slate-900 dark:text-white">{t("games.catalog")}</h2>
        <div className="space-y-2">
          {games.map((game) => {
            const Icon = ICONS[game.icon];
            return (
              <Card key={game.id} className="flex items-center gap-2.5 p-3">
                <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${ACCENT_CLASS[game.accent]}`}>
                  <Icon className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <p className="truncate text-xs font-bold text-slate-900 dark:text-white">{game.title}</p>
                    <Badge variant="outline">{game.level}</Badge>
                  </div>
                  <p className="truncate text-[10px] text-slate-500 dark:text-slate-400">{game.description}</p>
                </div>
                <Button size="sm" variant="primary" onClick={() => handlePlay(game)} className="shrink-0 gap-1">
                  <Play className="h-3 w-3" />
                  {t("games.playNow")}
                </Button>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Topic performance chart */}
      <section className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">{t("games.performanceByTopic")}</h2>
          <span className="text-[10px] text-slate-400">{t("games.recordedHint")}</span>
        </div>
        <Card className="p-3">
          {topicData.length === 0 ? (
            <p className="py-6 text-center text-[11px] text-slate-400">{t("games.noData")}</p>
          ) : mounted ? (
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topicData} margin={{ top: 4, right: 4, bottom: 0, left: -22 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="topic" tick={{ fontSize: 9 }} interval={0} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 9 }} unit="%" />
                  <Tooltip contentStyle={{ fontSize: 11, borderRadius: 8 }} formatter={(value) => [`${value}%`, t("games.accuracy")]} />
                  <Bar dataKey="accuracy" radius={[4, 4, 0, 0]}>
                    {topicData.map((entry) => (
                      <Cell key={entry.topic} fill={entry.accuracy >= 70 ? "#22C55E" : entry.accuracy >= 50 ? "#F59E0B" : "#EF4444"} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-44 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800" />
          )}
        </Card>
      </section>

      {/* Weak topics */}
      {myStats.mistakes.length > 0 ? (
        <section className="space-y-2">
          <h2 className="px-1 text-sm font-bold text-slate-900 dark:text-white">{t("games.weakTopics")}</h2>
          <Card className="p-3">
            <div className="flex flex-wrap gap-1.5">
              {Array.from(new Set(myStats.mistakes)).slice(0, 12).map((mistake) => (
                <span
                  key={mistake}
                  className="rounded-lg bg-rose-50 px-2 py-1 text-[10px] font-medium text-rose-700 dark:bg-rose-950 dark:text-rose-300"
                >
                  {mistake}
                </span>
              ))}
            </div>
          </Card>
        </section>
      ) : null}

      {/* Staff: class metrics */}
      {isStaff ? (
        <section className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <h2 className="flex items-center gap-1 text-sm font-bold text-slate-900 dark:text-white">
              <Users className="h-4 w-4 text-primary-600 dark:text-primary-400" />
              {t("games.classMetrics")}
            </h2>
            <span className="text-[10px] text-slate-400">
              {t("games.scopeCount", { count: limitedStudents.length })}
              {currentUser.role === "TEACHER" && permission ? ` · ${t("games.limit", { limit: permission.maxStudentMetricsLimit })}` : ""}
            </span>
          </div>
          <Card className="p-3">
            {mounted ? (
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={studentData} margin={{ top: 4, right: 4, bottom: 0, left: -22 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 9 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 9 }} unit="%" />
                    <Tooltip contentStyle={{ fontSize: 11, borderRadius: 8 }} formatter={(value) => [`${value}%`, t("games.accuracy")]} />
                    <Bar dataKey="accuracy" fill="#4F46E5" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-44 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800" />
            )}
          </Card>

          <div className="space-y-1.5">
            {scopeResults.slice(0, 6).map((result) => (
              <div
                key={result.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-2 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="min-w-0">
                  <p className="truncate text-[11px] font-semibold text-slate-800 dark:text-slate-100">
                    {result.studentName} · {result.topic}
                  </p>
                  <p className="flex items-center gap-1 text-[9px] text-slate-400">
                    <Timer className="h-2.5 w-2.5" />
                    {result.durationSeconds}s · {new Date(result.timestamp).toLocaleDateString("tr-TR")}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-lg px-2 py-0.5 text-[10px] font-bold ${
                    result.score / result.totalQuestions >= 0.7
                      ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                      : "bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-300"
                  }`}
                >
                  {result.score}/{result.totalQuestions}
                </span>
              </div>
            ))}
          </div>
          <p className="px-1 text-[10px] text-slate-400">{t("games.teacherScopeNote")}</p>
        </section>
      ) : null}

      {/* Seasonal Leaderboard */}
      <section className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <h2 className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
            <Crown className="h-4 w-4 text-amber-500" />
            Sezon 1 Liderlik Tablosu
          </h2>
          <Link href="/games/stats" className="text-[11px] font-semibold text-primary-600 dark:text-primary-400">
            Tüm İstatistiklerim →
          </Link>
        </div>
        <Card className="divide-y divide-slate-100 p-0 dark:divide-slate-800">
          {leaderboard.slice(0, 5).map((entry, idx) => (
            <div key={entry.id} className="flex items-center justify-between px-3 py-2 text-xs">
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-amber-50 font-bold text-amber-700 dark:bg-amber-950 dark:text-amber-300">
                  {idx + 1}
                </span>
                <span className="font-semibold text-slate-800 dark:text-slate-100">{entry.name}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] text-slate-400">{entry.games} oyun</span>
                <Badge variant="success">{entry.points} XP</Badge>
              </div>
            </div>
          ))}
        </Card>
      </section>

      <QuizGameModal open={quizOpen} onClose={() => setQuizOpen(false)} />
      <InteractiveGamesModal game={activeGame} onClose={() => setActiveGame(null)} />
    </div>
  );
}
