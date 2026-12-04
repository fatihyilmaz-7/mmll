"use client";

import * as React from "react";
import {
  Award,
  BookOpen,
  Brain,
  CheckCircle2,
  Compass,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Volume2,
} from "lucide-react";
import { Badge, Button, Card, Input, Modal, useToast } from "@/components/ui";
import { usePlatform } from "@/lib/platform/platform-context";
import { formatXp, isExemptFromStudentRank } from "@/lib/ranks";
import { cn } from "@/lib/utils";

type CefrLevel = "A1" | "A2" | "B1" | "B2" | "C1" | "C2";

interface LessonModule {
  slug: string;
  level: CefrLevel;
  title: string;
  subtitle: string;
  ruleSummary: string;
  keyExamples: Array<{ en: string; tr: string }>;
  dialogue: Array<{ speaker: string; line: string }>;
  quiz: Array<{ prompt: string; options: string[]; correctIndex: number }>;
}

const CURRICULUM: LessonModule[] = [
  {
    slug: "a1-greetings-to-be",
    level: "A1",
    title: "Verb 'To Be' & Daily Introductions",
    subtitle: "Kendini tanıtma, meslekler ve temel durum cümleleri",
    ruleSummary:
      "I am / You are / He-She-It is / We-They are yapısı eylem içermeyen durum, kimlik ve konum cümlelerinde kullanılır.",
    keyExamples: [
      { en: "I am a software engineer from Istanbul.", tr: "İstanbul'dan bir yazılım mühendisiyim." },
      { en: "Are they ready for the meeting?", tr: "Toplantı için hazırlar mı?" },
      { en: "She isn't at the office today.", tr: "Bugün ofiste değil." },
    ],
    dialogue: [
      { speaker: "Emma", line: "Hi! Are you new in the Speaking Club?" },
      { speaker: "Kerem", line: "Yes, I am! This is my first live session." },
      { speaker: "Emma", line: "Welcome aboard! Our topic today is daily routines." },
    ],
    quiz: [
      { prompt: "My colleagues ___ very helpful during onboarding.", options: ["am", "is", "are", "be"], correctIndex: 2 },
      { prompt: "___ your teacher from the United Kingdom?", options: ["Are", "Is", "Am", "Do"], correctIndex: 1 },
      { prompt: "I ___ not available at 3 PM, let's meet at 5 PM.", options: ["is", "are", "am", "were"], correctIndex: 2 },
    ],
  },
  {
    slug: "a2-past-simple-irregular",
    level: "A2",
    title: "Past Simple & Essential Irregular Verbs",
    subtitle: "Geçmişteki tamamlanmış olayları ve hikayeleri anlatma",
    ruleSummary:
      "Olumlu cümlelerde fiilin 2. hali (V2: went, bought, saw) kullanılır. Soru ve olumsuzda 'did / didn't + V1 (yalın fiil)' gelir!",
    keyExamples: [
      { en: "We caught the early flight to Berlin yesterday.", tr: "Dün Berlin'e sabah erken uçağını yakaladık." },
      { en: "Did you see the email I sent last night?", tr: "Dün gece gönderdiğim e-postayı gördün mü?" },
      { en: "They didn't bring their laptops to class.", tr: "Sınıfa dizüstü bilgisayarlarını getirmediler." },
    ],
    dialogue: [
      { speaker: "Teacher", line: "What did you do over the weekend?" },
      { speaker: "Student", line: "I went hiking with friends and took amazing photos." },
      { speaker: "Teacher", line: "Awesome! Did it rain at all?" },
    ],
    quiz: [
      { prompt: "Did she ___ you about the schedule change?", options: ["told", "tell", "telling", "tells"], correctIndex: 1 },
      { prompt: "Last month, our team ___ a brand-new mobile app.", options: ["builded", "built", "build", "building"], correctIndex: 1 },
      { prompt: "I ___ my keys at home this morning.", options: ["forget", "forgotten", "forgot", "forgetting"], correctIndex: 2 },
    ],
  },
  {
    slug: "b1-present-perfect-experience",
    level: "B1",
    title: "Present Perfect vs. Past Simple",
    subtitle: "Deneyimler, yakın geçmiş sonuçları ve zaman zarfları",
    ruleSummary:
      "Zamanı belirsiz deneyimler ve etkisi süren durumlar için 'have/has + V3' (ever, never, just, already, yet, since, for); net geçmiş zaman için Past Simple kullanılır.",
    keyExamples: [
      { en: "I have lived in Ankara for six years.", tr: "Altı yıldır Ankara'da yaşıyorum (hala devam ediyor)." },
      { en: "Have you ever given a presentation in English?", tr: "Hiç İngilizce sunum yaptın mı?" },
      { en: "She has just uploaded the homework PDF.", tr: "Ödev PDF dosyasını az önce yükledi." },
    ],
    dialogue: [
      { speaker: "Liam", line: "Have you finished reviewing the quarterly report yet?" },
      { speaker: "Deniz", line: "Yes, I've already sent my feedback, and I called the client at 2 PM." },
    ],
    quiz: [
      { prompt: "We ___ each other since university.", options: ["knew", "have known", "know", "are knowing"], correctIndex: 1 },
      { prompt: "I ___ to London in 2022 for a conference.", options: ["have gone", "have been", "went", "gone"], correctIndex: 2 },
      { prompt: "Has the lesson started ___?", options: ["already", "just", "yet", "ever"], correctIndex: 2 },
    ],
  },
  {
    slug: "b1-phrasal-verbs-power",
    level: "B1",
    title: "High-Frequency Phrasal Verbs",
    subtitle: "Günlük ve profesyonel hayatta en sık kullanılan 15 deyimsel fiil",
    ruleSummary:
      "Fiil + edat birleşimleri kelimenin anlamını tamamen değiştirebilir: figure out (çözmek), put off (ertelemek), run out of (tükenmek), look forward to + V-ing.",
    keyExamples: [
      { en: "Let's figure out the root cause of this bug.", tr: "Bu hatanın kök nedenini çözelim." },
      { en: "Never put off until tomorrow what you can do today.", tr: "Bugün yapabileceğini yarına erteleme." },
      { en: "I look forward to hearing from you soon.", tr: "Yakında sizden haber almayı dört gözle bekliyorum." },
    ],
    dialogue: [
      { speaker: "Sarah", line: "Did they call off the outdoor event?" },
      { speaker: "Mert", line: "No, they just put it off until Sunday because of the storm." },
    ],
    quiz: [
      { prompt: "We ran ___ coffee in the office kitchen.", options: ["away", "out of", "into", "over"], correctIndex: 1 },
      { prompt: "I look forward to ___ your team in person.", options: ["meet", "met", "meeting", "meets"], correctIndex: 2 },
      { prompt: "Could you please ___ the volume down a bit?", options: ["turn", "make", "get", "take"], correctIndex: 0 },
    ],
  },
  {
    slug: "b2-conditionals-mastery",
    level: "B2",
    title: "Conditionals (Type 1, 2 & 3) in Real Speech",
    subtitle: "Olasılıklar, hayali senaryolar ve geçmiş pişmanlıklar",
    ruleSummary:
      "Type 1 (Gerçek olasılık): If + Present, will + V1. Type 2 (Şu an hayali): If + Past (were), would + V1. Type 3 (Geçmişin tersi): If + had V3, would have V3.",
    keyExamples: [
      { en: "If I were you, I would negotiate a remote contract.", tr: "Senin yerinde olsam uzaktan çalışma sözleşmesi müzakere ederdim." },
      { en: "If we had left earlier, we wouldn't have missed the train.", tr: "Daha erken çıksaydık treni kaçırmazdık." },
    ],
    dialogue: [
      { speaker: "Coach", line: "What would you change if you led the product team?" },
      { speaker: "Elif", line: "If I led the team, I'd prioritize mobile performance first." },
    ],
    quiz: [
      { prompt: "If I ___ more free time, I would join two Speaking Clubs every day.", options: ["have", "had", "will have", "would have"], correctIndex: 1 },
      { prompt: "If she had studied phrasal verbs, she ___ the quiz.", options: ["passed", "would pass", "would have passed", "will pass"], correctIndex: 2 },
      { prompt: "Unless it ___ tonight, the match will go ahead.", options: ["rains", "rained", "will rain", "rain"], correctIndex: 0 },
    ],
  },
  {
    slug: "c1-academic-business-fluency",
    level: "C1",
    title: "C1 Executive Persuasion, Inversion & Hedging",
    subtitle: "Üst düzey toplantı, IELTS Writing/Speaking ve diplomatik dil",
    ruleSummary:
      "Olumsuz zarflarla cümleye başlarken devrik yapı (Not only did we..., Seldom have I seen...) vurguyu güçlendirir.",
    keyExamples: [
      { en: "Not only did revenue grow, but customer retention also doubled.", tr: "Gelir artmakla kalmadı, müşteri tutundurma da ikiye katlandı." },
      { en: "The data seems to suggest a gradual shift in user behavior.", tr: "Veriler kullanıcı davranışında kademeli bir kaymaya işaret ediyor görünüyor." },
    ],
    dialogue: [
      { speaker: "Director", line: "Rarely have we seen such rapid adoption in Q1." },
      { speaker: "Lead", line: "Indeed, though it might be prudent to monitor server load closely." },
    ],
    quiz: [
      { prompt: "Not only ___ fluent English, but she also negotiates in Spanish.", options: ["she speaks", "does she speak", "spoke she", "she does speak"], correctIndex: 1 },
      { prompt: "Seldom ___ such a well-structured argument in an essay.", options: ["I have read", "have I read", "I read", "did I have read"], correctIndex: 1 },
      { prompt: "Which phrase is polite C1 hedging in a disagreement?", options: ["You are wrong.", "No way.", "I see your point, though another angle might be...", "Stop talking."], correctIndex: 2 },
    ],
  },
];

const PLACEMENT_QUESTIONS: Array<{
  level: CefrLevel;
  weight: number;
  prompt: string;
  options: string[];
  correctIndex: number;
}> = [
  { level: "A1", weight: 1, prompt: "Where ___ your parents live?", options: ["is", "are", "do", "does"], correctIndex: 2 },
  { level: "A1", weight: 1, prompt: "There aren't ___ chairs in the classroom.", options: ["some", "any", "much", "a"], correctIndex: 1 },
  { level: "A2", weight: 2, prompt: "While I ___ dinner, the phone rang.", options: ["cooked", "was cooking", "am cooking", "have cooked"], correctIndex: 1 },
  { level: "A2", weight: 2, prompt: "This hotel is ___ expensive than the hostel.", options: ["most", "more", "very", "much"], correctIndex: 1 },
  { level: "B1", weight: 3, prompt: "She avoided ___ about the budget during lunch.", options: ["talk", "to talk", "talking", "talked"], correctIndex: 2 },
  { level: "B1", weight: 3, prompt: "The report ___ by the manager before 5 PM yesterday.", options: ["signed", "was signed", "has signed", "is signing"], correctIndex: 1 },
  { level: "B2", weight: 4, prompt: "By this time next year, I ___ from university.", options: ["graduate", "will graduate", "will have graduated", "graduated"], correctIndex: 2 },
  { level: "B2", weight: 4, prompt: "I wish I ___ harder for last week's interview.", options: ["prepared", "had prepared", "would prepare", "prepare"], correctIndex: 1 },
  { level: "C1", weight: 5, prompt: "Hardly had the conference begun ___ the fire alarm went off.", options: ["than", "when", "after", "then"], correctIndex: 1 },
  { level: "C1", weight: 5, prompt: "The proposal was rejected on the ___ that it lacked empirical evidence.", options: ["grounds", "reasons", "causes", "floors"], correctIndex: 0 },
];

function speakText(text: string, rate = 0.95) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "en-US";
  u.rate = rate;
  window.speechSynthesis.speak(u);
}

export default function LearnAcademyPage() {
  const { addToast } = useToast();
  const { data, loading, refresh } = usePlatform();

  const [tab, setTab] = React.useState<"lessons" | "vocab" | "placement">("lessons");
  const [levelFilter, setLevelFilter] = React.useState<string>("ALL");

  // Active Lesson Modal
  const [activeLesson, setActiveLesson] = React.useState<LessonModule | null>(null);
  const [quizAnswers, setQuizAnswers] = React.useState<Record<number, number>>({});
  const [quizSubmitted, setQuizSubmitted] = React.useState(false);

  // Vocabulary SRS state
  const [cardIndex, setCardIndex] = React.useState(0);
  const [flipped, setFlipped] = React.useState(false);
  const [newWord, setNewWord] = React.useState("");
  const [newTr, setNewTr] = React.useState("");
  const [newExample, setNewExample] = React.useState("");
  const [newLevel, setNewLevel] = React.useState<CefrLevel>("B1");
  const [addingWord, setAddingWord] = React.useState(false);

  // Placement Test state
  const [pIdx, setPIdx] = React.useState(0);
  const [pPoints, setPPoints] = React.useState(0);
  const [pCorrectCount, setPCorrectCount] = React.useState(0);
  const [pDone, setPDone] = React.useState<{ current: CefrLevel; target: CefrLevel } | null>(null);

  if (loading || !data) {
    return <div className="h-56 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />;
  }

  const completedMap = new Map(data.completedLessons.map((l) => [l.lessonSlug, l]));
  const vocabList = data.vocabulary;
  const dueVocab = vocabList.filter((v) => new Date(v.nextReviewAt).getTime() <= Date.now());
  const reviewDeck = dueVocab.length > 0 ? dueVocab : vocabList;
  const currentCard = reviewDeck[cardIndex % Math.max(1, reviewDeck.length)] || null;

  const filteredLessons = CURRICULUM.filter(
    (l) => levelFilter === "ALL" || l.level === levelFilter
  );

  const handleCompleteLesson = async () => {
    if (!activeLesson) return;
    let right = 0;
    activeLesson.quiz.forEach((q, idx) => {
      if (quizAnswers[idx] === q.correctIndex) right += 1;
    });
    const pct = Math.round((right / activeLesson.quiz.length) * 100);
    setQuizSubmitted(true);

    const res = await fetch("/api/platform/academy", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "complete_lesson",
        lessonSlug: activeLesson.slug,
        lessonTitle: activeLesson.title,
        cefrLevel: activeLesson.level,
        score: pct,
        maxScore: 100,
      }),
    });
    if (res.ok) {
      addToast(`Ders tamamlandı! Skor: %${pct} (+40 XP)`, "success");
      await refresh();
    }
  };

  const handleAddVocab = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWord.trim() || !newTr.trim()) return;
    setAddingWord(true);
    try {
      const res = await fetch("/api/platform/academy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "add_vocab",
          word: newWord.trim(),
          translation: newTr.trim(),
          exampleSentence: newExample.trim(),
          cefrLevel: newLevel,
        }),
      });
      if (res.ok) {
        addToast("Kelime aralıklı tekrar (SRS) destenize eklendi!", "success");
        setNewWord("");
        setNewTr("");
        setNewExample("");
        await refresh();
      }
    } finally {
      setAddingWord(false);
    }
  };

  const handleRateCard = async (rating: "again" | "hard" | "good" | "easy") => {
    if (!currentCard) return;
    await fetch("/api/platform/academy", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "review_vocab",
        word: currentCard.word,
        rating,
      }),
    });
    setFlipped(false);
    setCardIndex((i) => i + 1);
    await refresh();
  };

  const handleDeleteVocab = async (word: string) => {
    await fetch("/api/platform/academy", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "delete_vocab", word }),
    });
    await refresh();
  };

  const handlePlacementAnswer = async (optIdx: number) => {
    const q = PLACEMENT_QUESTIONS[pIdx];
    const isRight = optIdx === q.correctIndex;
    const nextPoints = isRight ? pPoints + q.weight : pPoints;
    const nextCorrect = isRight ? pCorrectCount + 1 : pCorrectCount;

    if (pIdx + 1 >= PLACEMENT_QUESTIONS.length) {
      const maxPts = PLACEMENT_QUESTIONS.reduce((s, item) => s + item.weight, 0);
      const ratio = nextPoints / maxPts;
      let determined: CefrLevel = "A1";
      let target: CefrLevel = "A2";
      if (ratio >= 0.86) {
        determined = "C1";
        target = "C2";
      } else if (ratio >= 0.7) {
        determined = "B2";
        target = "C1";
      } else if (ratio >= 0.5) {
        determined = "B1";
        target = "B2";
      } else if (ratio >= 0.3) {
        determined = "A2";
        target = "B1";
      }

      setPPoints(nextPoints);
      setPCorrectCount(nextCorrect);
      setPDone({ current: determined, target });

      await fetch("/api/platform/academy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "complete_placement",
          determinedLevel: determined,
          recommendedTarget: target,
          score: nextCorrect,
          total: PLACEMENT_QUESTIONS.length,
        }),
      });
      addToast(`Seviyeniz ${determined} olarak belirlendi ve profilinize işlendi! (+100 XP)`, "success");
      await refresh();
    } else {
      setPPoints(nextPoints);
      setPCorrectCount(nextCorrect);
      setPIdx((i) => i + 1);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-[#97D7FF]/30 bg-gradient-to-r from-[#086288] via-[#2677A0] to-[#4D8DBA] p-5 text-white shadow-lg">
        <div>
          <span className="inline-flex items-center gap-1 rounded-full bg-[#FFEFC4] px-3 py-0.5 text-[11px] font-bold text-[#086288]">
            <Sparkles className="h-3.5 w-3.5" /> CEFR A1–C2 İngilizce Akademisi
          </span>
          <h1 className="mt-2 text-2xl font-black tracking-tight">
            Dersler, Akıllı Kelime Defteri & Seviye Testi
          </h1>
          <p className="mt-1 text-xs text-[#97D7FF]">
            Mevcut Seviye: <strong className="text-[#FFEFC4]">{data.user.currentLevel}</strong> · Hedef:{" "}
            <strong className="text-[#FFEFC4]">{data.user.targetLevel}</strong>
            {!isExemptFromStudentRank(data.user.roles) ? (
              <>
                {" "}
                · Toplam XP:{" "}
                <strong className="text-[#FFEFC4]">{formatXp(data.user.xpPoints)} XP</strong>
              </>
            ) : null}
          </p>
        </div>

        <div className="flex gap-1.5 rounded-2xl bg-[#03141E]/25 p-1 backdrop-blur">
          {(
            [
              { id: "lessons", label: "Ders Modülleri", icon: BookOpen },
              { id: "vocab", label: `Kelime SRS (${vocabList.length})`, icon: Brain },
              { id: "placement", label: "Seviye Testi", icon: Compass },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition",
                  tab === item.id
                    ? "bg-[#FFEFC4] text-[#086288] shadow"
                    : "text-white/90 hover:bg-white/10"
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: CEFR INTERACTIVE LESSONS */}
      {tab === "lessons" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {["ALL", "A1", "A2", "B1", "B2", "C1"].map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setLevelFilter(lvl)}
                  className={cn(
                    "rounded-xl px-3 py-1.5 text-xs font-bold transition",
                    levelFilter === lvl
                      ? "bg-primary-600 text-white shadow-sm"
                      : "bg-white text-slate-600 hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-300"
                  )}
                >
                  {lvl === "ALL" ? "Tüm Seviyeler" : lvl}
                </button>
              ))}
            </div>
            <Badge variant="success">
              {data.completedLessons.length} / {CURRICULUM.length} Modül Tamamlandı
            </Badge>
          </div>

          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
            {filteredLessons.map((mod) => {
              const done = completedMap.get(mod.slug);
              return (
                <Card key={mod.slug} className="flex flex-col justify-between gap-3 p-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="default">{mod.level}</Badge>
                      {done ? (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600">
                          <CheckCircle2 className="h-4 w-4" /> Tamamlandı (%{done.score})
                        </span>
                      ) : (
                        <span className="text-[11px] font-semibold text-amber-600">+40 XP</span>
                      )}
                    </div>
                    <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                      {mod.title}
                    </h2>
                    <p className="text-xs text-slate-500">{mod.subtitle}</p>
                  </div>

                  <Button
                    size="sm"
                    variant={done ? "outline" : "primary"}
                    onClick={() => {
                      setActiveLesson(mod);
                      setQuizAnswers({});
                      setQuizSubmitted(false);
                    }}
                  >
                    {done ? "Dersi Tekrar Çalış" : "Derse Başla →"}
                  </Button>
                </Card>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* TAB 2: SPACED REPETITION VOCABULARY (SRS) */}
      {tab === "vocab" ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {/* Interactive Flashcard Player */}
          <Card className="space-y-4 p-5 lg:col-span-2">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                  Aralıklı Tekrar (SRS) Kelime Kartları
                </h2>
                <p className="text-xs text-slate-500">
                  Oyunlarda hata yaptığınız kelimeler buraya otomatik eklenir ve unutma eğrisine göre sorulur.
                </p>
              </div>
              <Badge variant="default">{dueVocab.length} tekrar bekliyor</Badge>
            </div>

            {!currentCard ? (
              <div className="rounded-2xl border border-dashed border-slate-200 py-14 text-center text-xs text-slate-400 dark:border-slate-800">
                Henüz kelime eklenmedi. Sağdaki formdan kelime ekleyin veya Game Space&apos;de bir oyun oynayın!
              </div>
            ) : (
              <div className="space-y-4">
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => setFlipped((f) => !f)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") setFlipped((f) => !f);
                  }}
                  className="flex min-h-[210px] cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-[#4D8DBA]/30 bg-gradient-to-br from-[#F0F8FE] via-white to-[#FFEFC4]/40 p-6 text-center shadow-sm transition hover:shadow-md dark:border-[#97D7FF]/25 dark:from-[#072B40] dark:via-[#051F2E] dark:to-[#086288]/50"
                >
                  <div className="mb-2 flex items-center gap-2">
                    <Badge variant="outline">{currentCard.cefrLevel}</Badge>
                    <Badge variant={currentCard.masteryScore >= 75 ? "success" : "warning"}>
                      Hakimiyet: %{currentCard.masteryScore}
                    </Badge>
                  </div>

                  {!flipped ? (
                    <>
                      <p className="text-2xl font-black text-slate-900 dark:text-white">
                        {currentCard.word}
                      </p>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          speakText(currentCard.word);
                        }}
                        className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-semibold text-primary-600 shadow-sm dark:bg-slate-800"
                      >
                        <Volume2 className="h-3.5 w-3.5" /> Telaffuzu Dinle
                      </button>
                      <p className="mt-4 text-[11px] text-slate-400">
                        Anlamını görmek için karta dokunun
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="text-xl font-extrabold text-emerald-700 dark:text-emerald-400">
                        {currentCard.translation}
                      </p>
                      {currentCard.exampleSentence ? (
                        <p className="mt-2 max-w-md text-xs italic text-slate-600 dark:text-slate-300">
                          &ldquo;{currentCard.exampleSentence}&rdquo;
                        </p>
                      ) : null}
                    </>
                  )}
                </div>

                <div className="grid grid-cols-4 gap-2">
                  <Button variant="danger" size="sm" onClick={() => void handleRateCard("again")}>
                    Tekrarla
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => void handleRateCard("hard")}>
                    Zor (+8%)
                  </Button>
                  <Button variant="primary" size="sm" onClick={() => void handleRateCard("good")}>
                    İyi (+22%)
                  </Button>
                  <Button variant="accent" size="sm" onClick={() => void handleRateCard("easy")}>
                    Kolay (+35%)
                  </Button>
                </div>
              </div>
            )}

            {/* Saved Vocabulary List */}
            {vocabList.length > 0 ? (
              <div className="space-y-1.5 border-t border-slate-100 pt-4 dark:border-slate-800">
                <p className="text-xs font-bold text-slate-500">Kayıtlı Kelimelerim ({vocabList.length})</p>
                <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
                  {vocabList.map((v) => (
                    <div
                      key={v.word}
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-800/40"
                    >
                      <div className="min-w-0">
                        <span className="font-bold text-slate-900 dark:text-white">{v.word}</span>{" "}
                        <span className="text-slate-500">— {v.translation}</span>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <Badge variant={v.masteryScore >= 75 ? "success" : "outline"}>
                          %{v.masteryScore}
                        </Badge>
                        <button
                          type="button"
                          onClick={() => speakText(v.word)}
                          className="p-1 text-slate-400 hover:text-primary-600"
                          aria-label="Seslendir"
                        >
                          <Volume2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteVocab(v.word)}
                          className="p-1 text-slate-400 hover:text-rose-600"
                          aria-label="Sil"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </Card>

          {/* Add Custom Word Card */}
          <Card className="h-fit space-y-3 p-5">
            <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900 dark:text-white">
              <Plus className="h-4 w-4 text-primary-600" /> Yeni Kelime / Kalıp Ekle
            </h3>
            <form onSubmit={handleAddVocab} className="space-y-3">
              <Input
                label="İngilizce Kelime / Deyim"
                value={newWord}
                onChange={(e) => setNewWord(e.target.value)}
                placeholder="Örn: resilient / call off"
                required
              />
              <Input
                label="Türkçe Karşılığı"
                value={newTr}
                onChange={(e) => setNewTr(e.target.value)}
                placeholder="Örn: dayanıklı / iptal etmek"
                required
              />
              <Input
                label="Örnek Cümle (Opsiyonel)"
                value={newExample}
                onChange={(e) => setNewExample(e.target.value)}
                placeholder="She remained resilient during challenges."
              />
              <div>
                <label className="mb-1 block text-xs font-semibold">CEFR Seviyesi</label>
                <select
                  value={newLevel}
                  onChange={(e) => setNewLevel(e.target.value as CefrLevel)}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900"
                >
                  {["A1", "A2", "B1", "B2", "C1", "C2"].map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>
              <Button type="submit" isLoading={addingWord} className="w-full">
                Kelime Defterine Kaydet
              </Button>
            </form>
          </Card>
        </div>
      ) : null}

      {/* TAB 3: CEFR PLACEMENT TEST */}
      {tab === "placement" ? (
        <Card className="mx-auto max-w-2xl space-y-5 p-6">
          {pDone ? (
            <div className="space-y-4 py-4 text-center">
              <Award className="mx-auto h-14 w-14 text-amber-500" />
              <h2 className="text-2xl font-black text-slate-900 dark:text-white">
                Mevcut Seviyeniz: {pDone.current}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                10 soruda <strong>{pCorrectCount}</strong> doğru yanıt! Önerilen 3 aylık hedef seviyeniz{" "}
                <strong>{pDone.target}</strong> olarak Supabase profilinize kaydedildi.
              </p>
              <Button
                variant="outline"
                onClick={() => {
                  setPIdx(0);
                  setPPoints(0);
                  setPCorrectCount(0);
                  setPDone(null);
                }}
                className="gap-1.5"
              >
                <RotateCcw className="h-4 w-4" /> Testi Yeniden Çöz
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                    CEFR Seviye Tespit Sınavı (A1 → C1)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Soru {pIdx + 1} / {PLACEMENT_QUESTIONS.length} · Ölçülen düzey:{" "}
                    {PLACEMENT_QUESTIONS[pIdx].level}
                  </p>
                </div>
                <Badge variant="default">{PLACEMENT_QUESTIONS[pIdx].level}</Badge>
              </div>

              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className="h-full bg-primary-600 transition-all"
                  style={{ width: `${((pIdx + 1) / PLACEMENT_QUESTIONS.length) * 100}%` }}
                />
              </div>

              <p className="rounded-2xl bg-slate-50 p-4 text-sm font-bold text-slate-900 dark:bg-slate-800/70 dark:text-white">
                {PLACEMENT_QUESTIONS[pIdx].prompt}
              </p>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {PLACEMENT_QUESTIONS[pIdx].options.map((opt, idx) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => void handlePlacementAnswer(idx)}
                    className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-left text-xs font-semibold transition hover:border-primary-500 hover:bg-primary-50/40 dark:border-slate-700 dark:bg-slate-900"
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          )}
        </Card>
      ) : null}

      {/* Lesson Interactive Study Modal */}
      <Modal
        isOpen={Boolean(activeLesson)}
        onClose={() => setActiveLesson(null)}
        title={activeLesson ? `${activeLesson.level} · ${activeLesson.title}` : ""}
      >
        {activeLesson ? (
          <div className="max-h-[75vh] space-y-4 overflow-y-auto pr-1">
            <div className="rounded-2xl bg-[#97D7FF]/25 p-3.5 text-xs leading-relaxed text-[#062B3D] dark:bg-[#086288]/45 dark:text-[#FFEFC4]">
              <strong>Dilbilgisi Özeti:</strong> {activeLesson.ruleSummary}
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                Anahtar Cümleler (Dinlemek için dokunun)
              </p>
              {activeLesson.keyExamples.map((ex) => (
                <button
                  key={ex.en}
                  type="button"
                  onClick={() => speakText(ex.en)}
                  className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-2.5 text-left text-xs hover:border-primary-400 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div>
                    <p className="font-bold text-slate-900 dark:text-white">{ex.en}</p>
                    <p className="text-[11px] text-slate-500">{ex.tr}</p>
                  </div>
                  <Volume2 className="h-4 w-4 shrink-0 text-primary-600" />
                </button>
              ))}
            </div>

            <div className="space-y-1.5 rounded-2xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-900/60">
              <p className="text-xs font-bold text-slate-700 dark:text-slate-200">Örnek Diyalog</p>
              {activeLesson.dialogue.map((d, i) => (
                <p key={i} className="text-xs text-slate-700 dark:text-slate-300">
                  <strong>{d.speaker}:</strong> {d.line}
                </p>
              ))}
            </div>

            <div className="space-y-3 border-t border-slate-200 pt-3 dark:border-slate-800">
              <p className="text-xs font-extrabold uppercase text-primary-600">
                Mini Pekiştirme Testi ({activeLesson.quiz.length} Soru)
              </p>
              {activeLesson.quiz.map((q, qIdx) => (
                <div key={q.prompt} className="space-y-1.5">
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">
                    {qIdx + 1}. {q.prompt}
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {q.options.map((opt, oIdx) => {
                      const picked = quizAnswers[qIdx] === oIdx;
                      const isCorrect = q.correctIndex === oIdx;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() =>
                            !quizSubmitted && setQuizAnswers((prev) => ({ ...prev, [qIdx]: oIdx }))
                          }
                          className={cn(
                            "rounded-lg border px-2.5 py-2 text-left text-xs font-semibold transition",
                            quizSubmitted
                              ? isCorrect
                                ? "border-emerald-500 bg-emerald-50 text-emerald-700"
                                : picked
                                  ? "border-rose-500 bg-rose-50 text-rose-700"
                                  : "border-slate-200 opacity-50"
                              : picked
                                ? "border-primary-600 bg-primary-50 text-primary-700"
                                : "border-slate-200 hover:border-slate-300 dark:border-slate-700"
                          )}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}

              <Button
                className="w-full"
                disabled={
                  quizSubmitted || Object.keys(quizAnswers).length < activeLesson.quiz.length
                }
                onClick={() => void handleCompleteLesson()}
              >
                {quizSubmitted ? "Ders Tamamlandı ✓" : "Testi Kontrol Et ve Dersi Tamamla"}
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
