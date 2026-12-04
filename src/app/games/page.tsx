"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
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
  Blocks,
  BookOpenCheck,
  Brain,
  Clock3,
  Compass,
  Flame,
  Gamepad2,
  Grid3X3,
  Layers,
  Play,
  Rocket,
  SearchCheck,
  Sparkles,
  SpellCheck,
  Target,
  TextCursorInput,
  Timer,
  Trophy,
  Users,
  Volume2,
} from "lucide-react";
import { Badge, Button, Card } from "@/components/ui";
import { QuizGameModal } from "@/components/games/quiz-game-modal";
import {
  InteractiveGamesModal,
  type ActiveInteractiveGame,
} from "@/components/games/interactive-games-modal";
import { SuperWordQuestModal } from "@/components/games/super-word-quest-modal";
import { LexiBlocksModal } from "@/components/games/lexi-blocks-modal";
import {
  ArcadeCanvasGamesModal,
  type ExtraArcadeSlug,
} from "@/components/games/arcade-canvas-games-modal";
import {
  ProSkillGamesModal,
  type ProSkillGameSlug,
} from "@/components/games/pro-skill-games-modal";
import {
  GAME_TOPICS,
  type CefrFilter,
  type GameTopicKey,
} from "@/lib/games/question-bank";
import { usePlatform, type GameResultDTO } from "@/lib/platform/platform-context";
import { formatXp, isExemptFromStudentRank } from "@/lib/ranks";

const GRAPHICAL_2D_GAMES = [
  {
    id: "super-word-quest" as const,
    title: "Super Word Quest 2D",
    badge: "2D PLATFORMER",
    description:
      "Super Mario tarzı 2D yan kaydırmalı platform oyunu! Engelleri aş, canavarları ez ve doğru [?] dilbilgisi bloğuna zıpla.",
    gradient: "from-[#086288] via-[#2677A0] to-[#4D8DBA]",
    icon: Gamepad2,
  },
  {
    id: "lexi-blocks" as const,
    title: "LexiBlocks 2D (Tetris)",
    badge: "2D FALLING BLOCKS",
    description:
      "Yukarıdan düşen renkli İngilizce kelime bloklarını doğru Türkçe anlam sütunlarına indir ve blok yığınlarını patlat!",
    gradient: "from-[#4D8DBA] via-[#086288] to-[#042A3D]",
    icon: Blocks,
  },
  {
    id: "block-blast-edu" as const,
    title: "Word Block Blast 2D",
    badge: "8x8 BLOCK PUZZLE",
    description:
      "İngilizce soruları bilerek L, T ve 2x2 blok parçaları kazan, 8x8 tahtaya yerleştir ve tam satır/sütunları temizle!",
    gradient: "from-amber-500 via-orange-500 to-rose-600",
    icon: Grid3X3,
  },
  {
    id: "word-invaders" as const,
    title: "Galactic Word Invaders 2D",
    badge: "2D SPACE SHOOTER",
    description:
      "Uzay gemisini yönet, lazer ateşle ve hedef cümleyi tamamlayan doğru İngilizce UFO'yu vur!",
    gradient: "from-emerald-500 via-teal-600 to-cyan-700",
    icon: Rocket,
  },
  {
    id: "pac-word-maze" as const,
    title: "Neon Pac-Word Maze 2D",
    badge: "2D MAZE CHASE",
    description:
      "Neon labirentte hayaletlerden kaçarak doğru İngilizce kelime küresini yakala!",
    gradient: "from-[#086288] via-[#051F2E] to-[#03141E]",
    icon: Compass,
  },
];

const CLASSIC_SKILL_GAMES = [
  {
    id: "quiz-battle" as const,
    title: "Quiz Battle Arena",
    description: "50/50 jokerli ve seri çarpanlı 10 soruluk hız düellosu",
    level: "A1-C1",
    icon: Trophy,
    tone: "bg-primary-50 text-primary-600 dark:bg-primary-950 dark:text-primary-300",
  },
  {
    id: "word-match" as const,
    title: "Word Match — Phrasal Verbs",
    description: "İngilizce deyimsel fiilleri Türkçe karşılıklarıyla eşleştir",
    level: "B1",
    icon: TextCursorInput,
    tone: "bg-emerald-50 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-300",
  },
  {
    id: "sentence-builder" as const,
    title: "Sentence Builder — Cümle Kurma",
    description: "Karışık kelimeleri doğru İngilizce sözdizimine göre diz",
    level: "B1-B2",
    icon: BookOpenCheck,
    tone: "bg-[#97D7FF]/25 text-[#086288] dark:bg-[#086288]/50 dark:text-[#97D7FF]",
  },
  {
    id: "listening-challenge" as const,
    title: "Listening Lab — Dinleme (1.0x / 0.7x)",
    description: "Doğal İngilizce telaffuzu dinle ve anlam sorularını çöz",
    level: "A2-C1",
    icon: AudioLines,
    tone: "bg-amber-50 text-amber-600 dark:bg-amber-950 dark:text-amber-300",
  },
  {
    id: "speed-spelling" as const,
    title: "Speed Spelling Bee — Hızlı Yazım",
    description: "Telaffuz ve ipucuyla akademik kelimeleri hatasız yaz",
    level: "B1-C1",
    icon: SpellCheck,
    tone: "bg-rose-50 text-rose-600 dark:bg-rose-950 dark:text-rose-300",
  },
];

const PRO_CHALLENGE_GAMES = [
  {
    id: "word-sprint-survival" as const,
    title: "Word Sprint: 60 Sn Hayatta Kalma",
    badge: "60s SURVIVAL",
    description:
      "60 saniyelik geri sayım ve 3 can! Ardışık doğru cevaplarla seri çarpanını artır ve 15 zorlu dalgayı aş.",
    gradient: "from-rose-600 via-orange-600 to-amber-500",
    icon: Flame,
  },
  {
    id: "error-detective" as const,
    title: "Grammar Error Detective (Hata Avcısı)",
    badge: "B1–C1 DETECTOR",
    description:
      "IELTS ve akademik cümlelerdeki gizli gramer hatasını 4 bölüm arasından bul ve kuralı gör.",
    gradient: "from-[#062B3D] via-[#086288] to-[#2677A0]",
    icon: SearchCheck,
  },
  {
    id: "idiom-architect" as const,
    title: "Idiom & Collocation Lab",
    badge: "C1 NATIVE LAB",
    description:
      "Gerçek iş ve günlük konuşma İngilizcesindeki doğal deyimleri (hit the nail on the head, cut corners vb.) çöz.",
    gradient: "from-violet-600 via-purple-600 to-fuchsia-600",
    icon: Sparkles,
  },
  {
    id: "synonym-matrix" as const,
    title: "Synonym & Antonym Clash",
    badge: "EŞ / ZIT MATRİSİ",
    description:
      "Her turda değişen Eş Anlamlı / Zıt Anlamlı komutuna göre hızlı karar ver, 3 canını kaybetmeden ilerle.",
    gradient: "from-emerald-600 via-teal-600 to-cyan-600",
    icon: Layers,
  },
  {
    id: "memory-duo" as const,
    title: "Memory Flip: Academic Pair Hunter",
    badge: "4×3 HAFIZA",
    description:
      "12 kapalı karttan İngilizce–Türkçe akademik eşleşmeleri en az hamleyle yakala.",
    gradient: "from-[#4D8DBA] via-[#086288] to-[#041E2B]",
    icon: Brain,
  },
  {
    id: "dictation-pro" as const,
    title: "Voice Dictation & Cloze Pro",
    badge: "SESLİ DİKTE",
    description:
      "Tam İngilizce cümleyi doğal hızda veya yavaş modda dinle, eksik akademik kelimeyi duyarak hatasız yaz.",
    gradient: "from-amber-600 via-yellow-600 to-orange-500",
    icon: Volume2,
  },
];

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

function GamesContent() {
  const searchParams = useSearchParams();
  const { data, loading, isStaff, isSuperAdmin } = usePlatform();

  const [selectedTopic, setSelectedTopic] = React.useState<GameTopicKey>("ALL");
  const [selectedCefr, setSelectedCefr] = React.useState<CefrFilter>("ALL");

  const [marioOpen, setMarioOpen] = React.useState(false);
  const [tetrisOpen, setTetrisOpen] = React.useState(false);
  const [extraArcade, setExtraArcade] = React.useState<ExtraArcadeSlug>(null);
  const [quizOpen, setQuizOpen] = React.useState(false);
  const [activeClassic, setActiveClassic] = React.useState<ActiveInteractiveGame>(null);
  const [activePro, setActivePro] = React.useState<ProSkillGameSlug>(null);
  const [categoryFilter, setCategoryFilter] = React.useState<"ALL" | "ARCADE" | "PRO" | "CLASSIC">("ALL");
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => setMounted(true), []);

  const launchSlug = React.useCallback((slug: string) => {
    if (slug === "super-word-quest") setMarioOpen(true);
    else if (slug === "lexi-blocks") setTetrisOpen(true);
    else if (
      slug === "block-blast-edu" ||
      slug === "word-invaders" ||
      slug === "pac-word-maze"
    ) {
      setExtraArcade(slug);
    } else if (slug === "quiz-battle") setQuizOpen(true);
    else if (
      slug === "word-match" ||
      slug === "sentence-builder" ||
      slug === "listening-challenge" ||
      slug === "speed-spelling"
    ) {
      setActiveClassic(slug);
    } else if (
      slug === "word-sprint-survival" ||
      slug === "error-detective" ||
      slug === "idiom-architect" ||
      slug === "synonym-matrix" ||
      slug === "memory-duo" ||
      slug === "dictation-pro"
    ) {
      setActivePro(slug);
    }
  }, []);

  React.useEffect(() => {
    const playParam = searchParams.get("play");
    if (playParam) launchSlug(playParam);
  }, [searchParams, launchSlug]);

  if (loading || !data) {
    return <div className="h-56 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />;
  }

  const { myGameResults, staffGameResults, permissions, visibleStudents, vocabulary } = data;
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

  return (
    <div className="space-y-6">
      {/* Header + Dynamic Topic & CEFR Selectors */}
      <div className="flex flex-col gap-3 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">
              Game Space — 16 İnteraktif, Zeka & 2D Arcade Oyun
            </h1>
            {!isExemptFromStudentRank(data.user.roles) ? (
              <Badge variant="success">{formatXp(data.user.xpPoints)} XP</Badge>
            ) : null}
          </div>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Konu ve CEFR seviyeni seç; her oyundaki süren, skorun ve hataların Supabase&apos;e ve Kelime Defterine kaydedilir.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Oyun konusu seçimi"
            value={selectedTopic}
            onChange={(e) => setSelectedTopic(e.target.value as GameTopicKey)}
            className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          >
            {GAME_TOPICS.map((t) => (
              <option key={t.key} value={t.key}>
                {t.label}
              </option>
            ))}
          </select>

          <select
            aria-label="CEFR zorluk seçimi"
            value={selectedCefr}
            onChange={(e) => setSelectedCefr(e.target.value as CefrFilter)}
            className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          >
            <option value="ALL">Seviye: Tümü (A1-C1)</option>
            <option value="A1">A1 Beginner</option>
            <option value="A2">A2 Elementary</option>
            <option value="B1">B1 Intermediate</option>
            <option value="B2">B2 Upper-Int</option>
            <option value="C1">C1 Advanced</option>
          </select>
        </div>
      </div>

      {/* Personal KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card className="p-3.5">
          <p className="flex items-center gap-1 text-[10px] font-bold uppercase text-slate-500">
            <Target className="h-3.5 w-3.5 text-primary-600" /> Doğruluk
          </p>
          <p className="mt-1 text-2xl font-black text-primary-600 dark:text-primary-400">
            %{avgAccuracy}
          </p>
        </Card>
        <Card className="p-3.5">
          <p className="flex items-center gap-1 text-[10px] font-bold uppercase text-slate-500">
            <Gamepad2 className="h-3.5 w-3.5 text-emerald-600" /> Oynanan Oyun
          </p>
          <p className="mt-1 text-2xl font-black text-slate-900 dark:text-white">{attempts}</p>
        </Card>
        <Card className="p-3.5">
          <p className="flex items-center gap-1 text-[10px] font-bold uppercase text-slate-500">
            <Clock3 className="h-3.5 w-3.5 text-amber-600" /> Pratik Süresi
          </p>
          <p className="mt-1 text-2xl font-black text-slate-900 dark:text-white">
            {totalMinutes} dk
          </p>
        </Card>
        <Link href="/learn">
          <Card className="h-full p-3.5 transition hover:border-[#4D8DBA]">
            <p className="flex items-center gap-1 text-[10px] font-bold uppercase text-[#086288] dark:text-[#97D7FF]">
              <Brain className="h-3.5 w-3.5" /> SRS Kelime Defteri
            </p>
            <p className="mt-1 text-2xl font-black text-slate-900 dark:text-white">
              {vocabulary.length} kart →
            </p>
          </Card>
        </Link>
      </div>

      {/* Category Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { key: "ALL", label: "Tüm Oyunlar (16)" },
            { key: "PRO", label: "Zamanlı & Zeka Düellosu (6 Yeni)" },
            { key: "ARCADE", label: "2D Canvas Arcade (5)" },
            { key: "CLASSIC", label: "Dil Becerileri (5)" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setCategoryFilter(tab.key)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-extrabold transition ${
              categoryFilter === tab.key
                ? "bg-[#086288] text-[#FFEFC4] shadow"
                : "border border-[#4D8DBA]/25 bg-white text-slate-700 hover:bg-[#97D7FF]/20 dark:border-[#97D7FF]/15 dark:bg-[#051F2E] dark:text-[#B9DCF2]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* SECTION 0: NEW PRO CHALLENGES & TIMED DUELS (6 GAMES) */}
      {categoryFilter === "ALL" || categoryFilter === "PRO" ? (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-sm font-black uppercase tracking-wide text-slate-900 dark:text-white">
              <Flame className="h-4 w-4 text-rose-500" />
              Zamanlı & Zeka Odaklı İleri Düzey Oyunlar
            </h2>
            <Badge variant="warning">6 Zorlu Düello</Badge>
          </div>

          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3">
            {PRO_CHALLENGE_GAMES.map((g) => {
              const Icon = g.icon;
              return (
                <div
                  key={g.id}
                  className="group flex flex-col justify-between overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className={`bg-gradient-to-br ${g.gradient} p-4 text-white`}>
                    <div className="flex items-center justify-between">
                      <span className="rounded-full bg-black/25 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider">
                        {g.badge}
                      </span>
                      <Icon className="h-6 w-6 opacity-90" />
                    </div>
                    <h3 className="mt-3 text-base font-black tracking-tight">{g.title}</h3>
                  </div>

                  <div className="flex flex-1 flex-col justify-between gap-3 p-4">
                    <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      {g.description}
                    </p>
                    <Button
                      size="sm"
                      onClick={() => launchSlug(g.id)}
                      className="w-full gap-1.5"
                    >
                      <Play className="h-3.5 w-3.5" />
                      Düelloyu Başlat
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* SECTION 1: 2D GRAPHICAL & ARCADE CANVAS GAMES */}
      {categoryFilter === "ALL" || categoryFilter === "ARCADE" ? (
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-1.5 text-sm font-black uppercase tracking-wide text-slate-900 dark:text-white">
            <Sparkles className="h-4 w-4 text-amber-500" />
            2D Grafik, Platform & Blok Oyunları (60 FPS Canvas)
          </h2>
          <Badge variant="default">5 Grafik Oyun</Badge>
        </div>

        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3">
          {GRAPHICAL_2D_GAMES.map((g) => {
            const Icon = g.icon;
            return (
              <div
                key={g.id}
                className="group flex flex-col justify-between overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg dark:border-slate-800 dark:bg-slate-900"
              >
                <div className={`bg-gradient-to-br ${g.gradient} p-4 text-white`}>
                  <div className="flex items-center justify-between">
                    <span className="rounded-full bg-black/25 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider">
                      {g.badge}
                    </span>
                    <Icon className="h-6 w-6 opacity-90" />
                  </div>
                  <h3 className="mt-3 text-base font-black tracking-tight">{g.title}</h3>
                </div>

                <div className="flex flex-1 flex-col justify-between gap-3 p-4">
                  <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {g.description}
                  </p>
                  <Button
                    size="sm"
                    onClick={() => launchSlug(g.id)}
                    className="w-full gap-1.5"
                  >
                    <Play className="h-3.5 w-3.5" />
                    2D Oyunu Başlat
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
      ) : null}

      {/* SECTION 2: CLASSIC SKILL, LISTENING & SPELLING GAMES */}
      {categoryFilter === "ALL" || categoryFilter === "CLASSIC" ? (
      <section className="space-y-2.5">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white">
          Hızlı Dilbilgisi, Dinleme & Yazım Oyunları (5 Oyun)
        </h2>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {CLASSIC_SKILL_GAMES.map((game) => {
            const Icon = game.icon;
            return (
              <Card key={game.id} className="flex items-center gap-3 p-3.5">
                <span
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${game.tone}`}
                >
                  <Icon className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                      {game.title}
                    </p>
                    <Badge variant="outline">{game.level}</Badge>
                  </div>
                  <p className="truncate text-[11px] text-slate-500">{game.description}</p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => launchSlug(game.id)}
                  className="shrink-0 gap-1"
                >
                  <Play className="h-3.5 w-3.5" />
                  Oyna
                </Button>
              </Card>
            );
          })}
        </div>
      </section>
      ) : null}

      {/* Topic Performance Chart & Mistakes */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="space-y-2 p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Konu Bazlı Başarı Grafiği
            </h2>
            <Badge variant="outline">Canlı Supabase Verisi</Badge>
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
                        fill={
                          entry.accuracy >= 70
                            ? "#22C55E"
                            : entry.accuracy >= 50
                              ? "#F59E0B"
                              : "#EF4444"
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="py-10 text-center text-xs text-slate-400">
              İlk oyununu tamamladığında Supabase performans grafiğin burada görünecektir.
            </p>
          )}
        </Card>

        <Card className="space-y-3 p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Hata Yapılan Konular & Kelimeler
            </h2>
            <Link href="/learn" className="text-xs font-semibold text-primary-600 hover:underline">
              SRS Kartlarla Çalış →
            </Link>
          </div>
          {myMistakes.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">
              Kayıtlı hata bulunmuyor.
            </p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {myMistakes.slice(0, 18).map((m) => (
                <span
                  key={m}
                  className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300"
                >
                  {m}
                </span>
              ))}
            </div>
          )}

          <div className="space-y-1.5 border-t border-slate-100 pt-3 dark:border-slate-800">
            <p className="text-[11px] font-bold uppercase text-slate-500">Son Oyun Kayıtların</p>
            {myGameResults.slice(0, 5).map((r) => (
              <div key={r.id} className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate font-medium text-slate-800 dark:text-slate-100">
                  {r.summaryText}
                </span>
                <span className="shrink-0 font-mono text-[10px] text-slate-400">
                  {r.durationSeconds}s
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Staff Class Metrics */}
      {isStaff ? (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
              <Users className="h-4 w-4 text-primary-600" />
              {isSuperAdmin
                ? "Tüm Öğrenciler Performans Metrikleri"
                : "Sınıfım — Öğrenci Performans Metrikleri"}
            </h2>
            <Badge variant="outline">
              Profil: {permissions.profileName} · Maks. {permissions.maxStudentsVisible} öğrenci ·
              Son {permissions.metricsWindowDays} gün
            </Badge>
          </div>

          {!permissions.canViewGameMetrics ? (
            <Card className="bg-amber-50 p-6 text-center text-xs text-amber-700 dark:bg-amber-950/30 dark:text-amber-300">
              Oyun metriklerini görüntüleme yetkiniz SuperAdmin tarafından sınırlandırılmıştır.
            </Card>
          ) : (
            <>
              <Card className="p-4">
                {mounted && studentChart.length > 0 ? (
                  <div className="h-52 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={studentChart}
                        margin={{ top: 8, right: 8, bottom: 0, left: -18 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                        <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 10 }} />
                        <Tooltip formatter={(val) => [`%${val}`, "Ortalama Başarı"]} />
                        <Bar dataKey="accuracy" fill="#086288" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <p className="py-8 text-center text-xs text-slate-400">
                    Kapsam içi öğrenci oyun verisi henüz yok.
                  </p>
                )}
              </Card>

              <Card className="divide-y divide-slate-100 p-0 dark:divide-slate-800">
                {staffGameResults.slice(0, 12).map((r) => (
                  <div
                    key={r.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-white">
                        {r.summaryText}
                      </p>
                      <p className="flex items-center gap-1.5 text-[10px] text-slate-500">
                        <Timer className="h-3 w-3" /> {r.durationSeconds} sn ·{" "}
                        {new Date(r.createdAt).toLocaleString("tr-TR")}
                        {permissions.canViewErrorDetails && r.mistakes.length > 0
                          ? ` · Hatalar: ${r.mistakes.join(", ")}`
                          : ""}
                      </p>
                    </div>
                    <Badge
                      variant={
                        r.accuracyPct >= 70
                          ? "success"
                          : r.accuracyPct >= 50
                            ? "warning"
                            : "danger"
                      }
                    >
                      {r.score}/{r.totalQuestions} (%{r.accuracyPct})
                    </Badge>
                  </div>
                ))}
              </Card>
            </>
          )}
        </section>
      ) : null}

      {/* Modals for All 10 Games */}
      <SuperWordQuestModal
        open={marioOpen}
        onClose={() => setMarioOpen(false)}
        topic={selectedTopic}
        cefr={selectedCefr}
      />
      <LexiBlocksModal
        open={tetrisOpen}
        onClose={() => setTetrisOpen(false)}
        topic={selectedTopic}
        cefr={selectedCefr}
      />
      <ArcadeCanvasGamesModal
        game={extraArcade}
        onClose={() => setExtraArcade(null)}
        topic={selectedTopic}
        cefr={selectedCefr}
      />
      <QuizGameModal
        open={quizOpen}
        onClose={() => setQuizOpen(false)}
        topic={selectedTopic}
        cefr={selectedCefr}
      />
      <InteractiveGamesModal
        game={activeClassic}
        onClose={() => setActiveClassic(null)}
      />
      <ProSkillGamesModal
        game={activePro}
        onClose={() => setActivePro(null)}
        topic={selectedTopic}
        cefr={selectedCefr}
      />
    </div>
  );
}

export default function GamesPage() {
  return (
    <React.Suspense
      fallback={<div className="h-56 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />}
    >
      <GamesContent />
    </React.Suspense>
  );
}
