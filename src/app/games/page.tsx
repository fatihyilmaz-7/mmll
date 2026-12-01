"use client";

import * as React from "react";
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
import { usePlatform, type GameResultDTO } from "@/lib/platform/platform-context";

const GAMES_CATALOG = [
  {
    id: "quiz-battle",
    title: "Quiz Battle — Simple Past",
    description: "10 soruluk düzensiz fiil & Simple Past hız yarışması",
    level: "A2-B1",
    icon: Trophy,
    tone: "bg-primary-50 text-primary-600 dark:bg-primary-950 dark:text-primary-300",
  },
  {
    id: "word-match",
    title: "Word Match — Phrasal Verbs",
    description: "İngilizce phrasal verb ifadelerini Türkçe karşılıklarıyla eşleştir",
    level: "B1",
    icon: TextCursorInput,
    tone: "bg-emerald-50 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-300",
  },
  {
    id: "sentence-builder",
    title: "Sentence Builder — Cümle Kurma",
    description: "Karışık kelimeleri doğru İngilizce dilbilgisi sırasına diz",
    level: "B1-B2",
    icon: BookOpenCheck,
    tone: "bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-300",
  },
  {
    id: "listening-challenge",
    title: "Listening Challenge — Dinleme",
    description: "Doğal İngilizce telaffuzu (1.0x / 0.7x) dinle ve soruları yanıtla",
    level: "A2-C1",
    icon: AudioLines,
    tone: "bg-amber-50 text-amber-600 dark:bg-amber-950 dark:text-amber-300",
  },
  {
    id: "speed-spelling",
    title: "Speed Spelling — Hızlı Yazım",
    description: "İpucu ve telaffuzla akademik kelimeleri hatasız yaz",
    level: "B1-B2",
    icon: SpellCheck,
    tone: "bg-rose-50 text-rose-600 dark:bg-rose-950 dark:text-rose-300",
  },
] as const;

function aggregateTopics(list: GameResultDTO[]) {
  const map = new Map<string, { topic: string; correct: number; total: number }>();
  list.forEach((r) => {
    const cur = map.get(r.topic) ?? { topic: r.topic, correct: 0, total: 0 };
    cur.correct += r.score;
    cur.total += r.totalQuestions;
    map.set(r.topic, cur);
  });
  return Array.from(map.values()).map((item) => ({
    topic: item.topic,
    accuracy: item.total > 0 ? Math.round((item.correct / item.total) * 100) : 0,
  }));
}

export default function GamesPage() {
  const { data, loading, isStaff, isSuperAdmin } = usePlatform();
  const [quizOpen, setQuizOpen] = React.useState(false);
  const [activeGame, setActiveGame] = React.useState<ActiveInteractiveGame>(null);
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => setMounted(true), []);

  if (loading || !data) {
    return <div className="h-56 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />;
  }

  const { myGameResults, staffGameResults, permissions, visibleStudents } = data;
  const attempts = myGameResults.length;
  const totalMinutes = Math.round(
    myGameResults.reduce((s, r) => s + r.durationSeconds, 0) / 60
  );
  const avgAccuracy =
    attempts > 0
      ? Math.round(myGameResults.reduce((s, r) => s + r.accuracyPct, 0) / attempts)
      : 0;

  const myMistakes = Array.from(new Set(myGameResults.flatMap((r) => r.mistakes)));
  const chartSource = isStaff && staffGameResults.length > 0 ? staffGameResults : myGameResults;
  const topicChart = aggregateTopics(chartSource);

  const studentChart = visibleStudents
    .slice(0, permissions.maxStudentsVisible)
    .map((st) => {
      const mine = staffGameResults.filter((r) => r.userId === st.id);
      const acc =
        mine.length > 0
          ? Math.round(mine.reduce((s, r) => s + r.accuracyPct, 0) / mine.length)
          : 0;
      return { name: st.name.split(" ")[0], accuracy: acc, attempts: mine.length };
    });

  const handlePlay = (id: (typeof GAMES_CATALOG)[number]["id"]) => {
    if (id === "quiz-battle") setQuizOpen(true);
    else setActiveGame(id);
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">Game Space</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Oynadığın her oyun, geçirdiğin süre ve hata yaptığın konular veritabanına kaydedilip grafiklerle analiz edilir.
        </p>
      </div>

      {/* Personal KPI Strip */}
      <div className="grid grid-cols-3 gap-3">
        <Card className="p-3.5">
          <p className="flex items-center gap-1 text-[10px] font-bold uppercase text-slate-500">
            <Target className="h-3.5 w-3.5 text-primary-600" /> Doğruluk
          </p>
          <p className="mt-1 text-2xl font-black text-primary-600 dark:text-primary-400">{avgAccuracy}%</p>
        </Card>
        <Card className="p-3.5">
          <p className="flex items-center gap-1 text-[10px] font-bold uppercase text-slate-500">
            <Gamepad2 className="h-3.5 w-3.5 text-emerald-600" /> Tamamlanan Oyun
          </p>
          <p className="mt-1 text-2xl font-black text-slate-900 dark:text-white">{attempts}</p>
        </Card>
        <Card className="p-3.5">
          <p className="flex items-center gap-1 text-[10px] font-bold uppercase text-slate-500">
            <Clock3 className="h-3.5 w-3.5 text-amber-600" /> Pratik Süresi
          </p>
          <p className="mt-1 text-2xl font-black text-slate-900 dark:text-white">{totalMinutes} dk</p>
        </Card>
      </div>

      {/* 5 Playable Games Catalog */}
      <section className="space-y-2.5">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white">İnteraktif İngilizce Oyunları (5 Oyun)</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {GAMES_CATALOG.map((game) => {
            const Icon = game.icon;
            return (
              <Card key={game.id} className="flex items-center gap-3 p-3.5">
                <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${game.tone}`}>
                  <Icon className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <p className="truncate text-xs font-bold text-slate-900 dark:text-white">{game.title}</p>
                    <Badge variant="outline">{game.level}</Badge>
                  </div>
                  <p className="truncate text-[11px] text-slate-500">{game.description}</p>
                </div>
                <Button size="sm" onClick={() => handlePlay(game.id)} className="shrink-0 gap-1">
                  <Play className="h-3.5 w-3.5" />
                  Oyna
                </Button>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Topic Performance Chart & Mistakes */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="p-4 space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Konu Bazlı Başarı Grafiği</h2>
            <Badge variant="outline">Canlı DB Verisi</Badge>
          </div>
          {mounted && topicChart.length > 0 ? (
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topicChart} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="topic" tick={{ fontSize: 10 }} />
                  <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 10 }} />
                  <Tooltip formatter={(val) => [`%${val}`, "Başarı"]} />
                  <Bar dataKey="accuracy" radius={[6, 6, 0, 0]}>
                    {topicChart.map((entry) => (
                      <Cell
                        key={entry.topic}
                        fill={entry.accuracy >= 70 ? "#22C55E" : entry.accuracy >= 50 ? "#F59E0B" : "#EF4444"}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="py-10 text-center text-xs text-slate-400">
              İlk oyununu oynadığında grafikler otomatik dolacaktır.
            </p>
          )}
        </Card>

        <Card className="p-4 space-y-3">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">Hata Yapılan Konular & Kelimeler</h2>
          {myMistakes.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">Harika! Kayıtlı hata bulunmuyor.</p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {myMistakes.map((m) => (
                <span
                  key={m}
                  className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300"
                >
                  {m}
                </span>
              ))}
            </div>
          )}

          <div className="border-t border-slate-100 pt-3 dark:border-slate-800 space-y-1.5">
            <p className="text-[11px] font-bold uppercase text-slate-500">Son Oyun Kayıtların</p>
            {myGameResults.slice(0, 4).map((r) => (
              <div key={r.id} className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate font-medium text-slate-800 dark:text-slate-100">{r.summaryText}</span>
                <span className="shrink-0 font-mono text-[10px] text-slate-400">{r.durationSeconds}s</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Staff Class Metrics (Strictly Scoped + Respects SuperAdmin Teacher Permission Limits!) */}
      {isStaff ? (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
              <Users className="h-4 w-4 text-primary-600" />
              {isSuperAdmin ? "Tüm Öğrenciler Performans Metrikleri" : "Sınıfım — Öğrenci Performans Metrikleri"}
            </h2>
            <Badge variant="outline">
              Profil: {permissions.profileName} · Maks. {permissions.maxStudentsVisible} öğrenci · Son {permissions.metricsWindowDays} gün
            </Badge>
          </div>

          {!permissions.canViewGameMetrics ? (
            <Card className="p-6 text-center text-xs text-amber-700 bg-amber-50 dark:bg-amber-950/30 dark:text-amber-300">
              Oyun metriklerini görüntüleme yetkiniz SuperAdmin tarafından sınırlandırılmıştır.
            </Card>
          ) : (
            <>
              <Card className="p-4">
                {mounted && studentChart.length > 0 ? (
                  <div className="h-52 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={studentChart} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                        <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 10 }} />
                        <Tooltip formatter={(val) => [`%${val}`, "Ortalama Başarı"]} />
                        <Bar dataKey="accuracy" fill="#4F46E5" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <p className="py-8 text-center text-xs text-slate-400">Kapsam içi öğrenci oyun verisi henüz yok.</p>
                )}
              </Card>

              <Card className="divide-y divide-slate-100 p-0 dark:divide-slate-800">
                {staffGameResults.slice(0, 12).map((r) => (
                  <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-white">{r.summaryText}</p>
                      <p className="flex items-center gap-1.5 text-[10px] text-slate-500">
                        <Timer className="h-3 w-3" /> {r.durationSeconds} sn · {new Date(r.createdAt).toLocaleString("tr-TR")}
                        {permissions.canViewErrorDetails && r.mistakes.length > 0
                          ? ` · Hatalar: ${r.mistakes.join(", ")}`
                          : ""}
                      </p>
                    </div>
                    <Badge variant={r.accuracyPct >= 70 ? "success" : r.accuracyPct >= 50 ? "warning" : "danger"}>
                      {r.score}/{r.totalQuestions} (%{r.accuracyPct})
                    </Badge>
                  </div>
                ))}
              </Card>
            </>
          )}
        </section>
      ) : null}

      <QuizGameModal open={quizOpen} onClose={() => setQuizOpen(false)} />
      <InteractiveGamesModal game={activeGame} onClose={() => setActiveGame(null)} />
    </div>
  );
}
