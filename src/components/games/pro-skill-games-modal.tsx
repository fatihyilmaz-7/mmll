"use client";

import * as React from "react";
import {
  CheckCircle2,
  Clock,
  Flame,
  Heart,
  RotateCcw,
  Sparkles,
  Trophy,
  Volume2,
  XCircle,
} from "lucide-react";
import { Badge, Button, Modal } from "@/components/ui";
import { usePlatform } from "@/lib/platform/platform-context";
import {
  DICTATION_PRO_BANK,
  ERROR_DETECTIVE_BANK,
  IDIOM_COLLOCATION_BANK,
  SYNONYM_ANTONYM_BANK,
  WORD_MATCH_BANK,
  getFilteredChallenges,
  shuffleArray,
  type ArcadeChallenge,
  type CefrFilter,
  type DictationItem,
  type ErrorSpottingItem,
  type GameTopicKey,
  type IdiomCollocationItem,
  type SynonymAntonymItem,
} from "@/lib/games/question-bank";
import { playArcadeSfx } from "@/lib/games/sfx";
import { cn } from "@/lib/utils";

export type ProSkillGameSlug =
  | "word-sprint-survival"
  | "error-detective"
  | "idiom-architect"
  | "synonym-matrix"
  | "memory-duo"
  | "dictation-pro"
  | null;

interface Props {
  game: ProSkillGameSlug;
  onClose: () => void;
  topic: GameTopicKey;
  cefr: CefrFilter;
}

const PRO_GAME_TITLES: Record<Exclude<ProSkillGameSlug, null>, string> = {
  "word-sprint-survival": "Word Sprint: 60 Sn Hayatta Kalma",
  "error-detective": "Grammar Error Detective (Hata Avcısı)",
  "idiom-architect": "Idiom & Collocation Lab (C1)",
  "synonym-matrix": "Synonym & Antonym Clash",
  "memory-duo": "Memory Flip: Academic Pair Hunter",
  "dictation-pro": "Voice Dictation & Cloze Pro",
};

interface MemoryCard {
  uid: string;
  pairId: string;
  label: string;
  lang: "en" | "tr";
  matched: boolean;
}

function speakSentence(text: string, rate = 1.0) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "en-US";
  u.rate = rate;
  window.speechSynthesis.speak(u);
}

export function ProSkillGamesModal({ game, onClose, topic, cefr }: Props) {
  const { refresh } = usePlatform();

  const [elapsed, setElapsed] = React.useState(0);
  const [countdown, setCountdown] = React.useState(60);
  const [lives, setLives] = React.useState(3);
  const [streak, setStreak] = React.useState(0);
  const [score, setScore] = React.useState(0);
  const [totalSteps, setTotalSteps] = React.useState(8);
  const [finished, setFinished] = React.useState(false);
  const [mistakes, setMistakes] = React.useState<string[]>([]);
  const liveScoreRef = React.useRef(0);
  const sprintIdxRef = React.useRef(0);
  const mistakesRef = React.useRef<string[]>([]);
  const mistakeCardsRef = React.useRef<
    Array<{ word: string; translation: string; example: string }>
  >([]);

  // Sprint state
  const [sprintPool, setSprintPool] = React.useState<
    Array<{ item: ArcadeChallenge; options: string[] }>
  >([]);
  const [sprintIdx, setSprintIdx] = React.useState(0);

  // Error Detective state
  const [errorPool, setErrorPool] = React.useState<ErrorSpottingItem[]>([]);
  const [errorIdx, setErrorIdx] = React.useState(0);
  const [pickedSegment, setPickedSegment] = React.useState<number | null>(null);

  // Idiom Lab state
  const [idiomPool, setIdiomPool] = React.useState<
    Array<{ item: IdiomCollocationItem; options: string[] }>
  >([]);
  const [idiomIdx, setIdiomIdx] = React.useState(0);
  const [pickedIdiom, setPickedIdiom] = React.useState<string | null>(null);

  // Synonym/Antonym Clash state
  const [synPool, setSynPool] = React.useState<
    Array<{ item: SynonymAntonymItem; options: string[] }>
  >([]);
  const [synIdx, setSynIdx] = React.useState(0);
  const [pickedSyn, setPickedSyn] = React.useState<string | null>(null);

  // Memory Flip 4x3 state
  const [memCards, setMemCards] = React.useState<MemoryCard[]>([]);
  const [flippedIndices, setFlippedIndices] = React.useState<number[]>([]);
  const [memMoves, setMemMoves] = React.useState(0);
  const memLockedRef = React.useRef(false);

  // Dictation Pro state
  const [dictPool, setDictPool] = React.useState<DictationItem[]>([]);
  const [dictIdx, setDictIdx] = React.useState(0);
  const [dictInput, setDictInput] = React.useState("");
  const [dictFeedback, setDictFeedback] = React.useState<string | null>(null);

  const finalize = React.useCallback(
    async (
      slug: Exclude<ProSkillGameSlug, null>,
      finalRight: number,
      maxCount: number,
      errs: string[]
    ) => {
      setFinished(true);
      playArcadeSfx("win");
      await fetch("/api/platform/games", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gameSlug: slug,
          gameTitle: PRO_GAME_TITLES[slug],
          topic: topic === "ALL" ? "Pro Challenge" : topic,
          cefrLevel: cefr === "ALL" ? "B2" : cefr,
          score: finalRight,
          totalQuestions: Math.max(1, maxCount),
          durationSeconds: Math.max(1, elapsed),
          mistakes: errs,
          mistakeCards: mistakeCardsRef.current,
        }),
      }).catch(() => null);
      await refresh();
    },
    [topic, cefr, elapsed, refresh]
  );

  const resetAll = React.useCallback(() => {
    setElapsed(0);
    setCountdown(60);
    setLives(3);
    setStreak(0);
    setScore(0);
    setFinished(false);
    setMistakes([]);
    mistakeCardsRef.current = [];
    setSprintIdx(0);
    setErrorIdx(0);
    setPickedSegment(null);
    setIdiomIdx(0);
    setPickedIdiom(null);
    setSynIdx(0);
    setPickedSyn(null);
    setFlippedIndices([]);
    setMemMoves(0);
    memLockedRef.current = false;
    setDictIdx(0);
    setDictInput("");
    setDictFeedback(null);

    if (game === "word-sprint-survival") {
      const items = getFilteredChallenges(topic, cefr, 15).map((item) => ({
        item,
        options: shuffleArray([item.correct, ...item.distractors]),
      }));
      setSprintPool(items);
      setTotalSteps(items.length);
    } else if (game === "error-detective") {
      const items = shuffleArray(ERROR_DETECTIVE_BANK).slice(0, 8);
      setErrorPool(items);
      setTotalSteps(items.length);
    } else if (game === "idiom-architect") {
      const items = shuffleArray(IDIOM_COLLOCATION_BANK)
        .slice(0, 8)
        .map((item) => ({ item, options: shuffleArray([item.correct, ...item.distractors]) }));
      setIdiomPool(items);
      setTotalSteps(items.length);
    } else if (game === "synonym-matrix") {
      const items = shuffleArray(SYNONYM_ANTONYM_BANK)
        .slice(0, 10)
        .map((item) => ({ item, options: shuffleArray([item.correct, ...item.distractors]) }));
      setSynPool(items);
      setTotalSteps(items.length);
    } else if (game === "memory-duo") {
      const pairs = shuffleArray(WORD_MATCH_BANK).slice(0, 6);
      const cards: MemoryCard[] = shuffleArray(
        pairs.flatMap((p) => [
          { uid: `${p.id}-en`, pairId: p.id, label: p.en, lang: "en" as const, matched: false },
          { uid: `${p.id}-tr`, pairId: p.id, label: p.tr, lang: "tr" as const, matched: false },
        ])
      );
      setMemCards(cards);
      setTotalSteps(6);
    } else if (game === "dictation-pro") {
      const items = shuffleArray(DICTATION_PRO_BANK).slice(0, 6);
      setDictPool(items);
      setTotalSteps(items.length);
    }
  }, [game, topic, cefr]);

  React.useEffect(() => {
    if (game) resetAll();
  }, [game, resetAll]);

  // Main timer + 60s countdown for Sprint Survival
  React.useEffect(() => {
    liveScoreRef.current = score;
  }, [score]);

  React.useEffect(() => {
    sprintIdxRef.current = sprintIdx;
  }, [sprintIdx]);

  React.useEffect(() => {
    mistakesRef.current = mistakes;
  }, [mistakes]);

  React.useEffect(() => {
    if (!game || finished) return;
    const t = window.setInterval(() => {
      setElapsed((s) => s + 1);
      if (game === "word-sprint-survival") {
        setCountdown((prev) => {
          if (prev <= 1) {
            void finalize(
              "word-sprint-survival",
              liveScoreRef.current,
              Math.max(1, sprintIdxRef.current),
              mistakesRef.current
            );
            return 0;
          }
          return prev - 1;
        });
      }
    }, 1000);
    return () => window.clearInterval(t);
  }, [game, finished, finalize]);

  if (!game) return null;
  const title = PRO_GAME_TITLES[game];

  // 1. SPRINT SURVIVAL HANDLER
  const handleSprintPick = (opt: string) => {
    const cur = sprintPool[sprintIdx];
    if (!cur || finished) return;
    const ok = opt === cur.item.correct;
    const nextScore = ok ? score + 1 : score;
    const nextLives = ok ? lives : lives - 1;
    const nextMistakes = ok
      ? mistakes
      : mistakes.includes(cur.item.word)
        ? mistakes
        : [...mistakes, cur.item.word];

    if (ok) {
      playArcadeSfx("coin");
      setStreak((s) => s + 1);
      setScore(nextScore);
    } else {
      playArcadeSfx("wrong");
      setStreak(0);
      setLives(nextLives);
      setMistakes(nextMistakes);
      mistakeCardsRef.current.push({
        word: cur.item.word,
        translation: cur.item.translation,
        example: cur.item.example,
      });
    }

    if (nextLives <= 0 || sprintIdx + 1 >= sprintPool.length) {
      void finalize("word-sprint-survival", nextScore, sprintPool.length, nextMistakes);
    } else {
      setSprintIdx((i) => i + 1);
    }
  };

  // 2. ERROR DETECTIVE HANDLER
  const handlePickSegment = (segIdx: number) => {
    const cur = errorPool[errorIdx];
    if (!cur || pickedSegment !== null) return;
    setPickedSegment(segIdx);
    const ok = segIdx === cur.errorIndex;
    const nextScore = ok ? score + 1 : score;
    const nextMistakes = ok ? mistakes : [...mistakes, cur.correction];

    if (ok) {
      playArcadeSfx("coin");
      setScore(nextScore);
      setStreak((s) => s + 1);
    } else {
      playArcadeSfx("wrong");
      setStreak(0);
      setMistakes(nextMistakes);
      mistakeCardsRef.current.push({
        word: cur.segments[cur.errorIndex],
        translation: `Doğrusu: ${cur.correction}`,
        example: cur.explanation,
      });
    }

    window.setTimeout(() => {
      setPickedSegment(null);
      if (errorIdx + 1 >= errorPool.length) {
        void finalize("error-detective", nextScore, errorPool.length, nextMistakes);
      } else {
        setErrorIdx((i) => i + 1);
      }
    }, 1500);
  };

  // 3. IDIOM LAB HANDLER
  const handlePickIdiom = (opt: string) => {
    const cur = idiomPool[idiomIdx];
    if (!cur || pickedIdiom !== null) return;
    setPickedIdiom(opt);
    const ok = opt === cur.item.correct;
    const nextScore = ok ? score + 1 : score;
    const nextMistakes = ok ? mistakes : [...mistakes, cur.item.correct];

    if (ok) {
      playArcadeSfx("coin");
      setScore(nextScore);
      setStreak((s) => s + 1);
    } else {
      playArcadeSfx("wrong");
      setStreak(0);
      setMistakes(nextMistakes);
      mistakeCardsRef.current.push({
        word: cur.item.correct,
        translation: cur.item.meaning,
        example: cur.item.prompt.replace("___", cur.item.correct),
      });
    }

    window.setTimeout(() => {
      setPickedIdiom(null);
      if (idiomIdx + 1 >= idiomPool.length) {
        void finalize("idiom-architect", nextScore, idiomPool.length, nextMistakes);
      } else {
        setIdiomIdx((i) => i + 1);
      }
    }, 1150);
  };

  // 4. SYNONYM/ANTONYM HANDLER
  const handlePickSyn = (opt: string) => {
    const cur = synPool[synIdx];
    if (!cur || pickedSyn !== null) return;
    setPickedSyn(opt);
    const ok = opt === cur.item.correct;
    const nextScore = ok ? score + 1 : score;
    const nextLives = ok ? lives : lives - 1;
    const nextMistakes = ok ? mistakes : [...mistakes, `${cur.item.targetWord} (${cur.item.correct})`];

    if (ok) {
      playArcadeSfx("coin");
      setScore(nextScore);
      setStreak((s) => s + 1);
    } else {
      playArcadeSfx("wrong");
      setStreak(0);
      setLives(nextLives);
      setMistakes(nextMistakes);
      mistakeCardsRef.current.push({
        word: cur.item.targetWord,
        translation: `${cur.item.hintTr} (${cur.item.mode === "SYNONYM" ? "Eş" : "Zıt"}: ${cur.item.correct})`,
        example: "",
      });
    }

    window.setTimeout(() => {
      setPickedSyn(null);
      if (nextLives <= 0 || synIdx + 1 >= synPool.length) {
        void finalize("synonym-matrix", nextScore, synPool.length, nextMistakes);
      } else {
        setSynIdx((i) => i + 1);
      }
    }, 750);
  };

  // 5. MEMORY FLIP HANDLER
  const handleFlipCard = (idx: number) => {
    if (memLockedRef.current || finished) return;
    if (memCards[idx]?.matched || flippedIndices.includes(idx)) return;

    const nextFlipped = [...flippedIndices, idx];
    setFlippedIndices(nextFlipped);

    if (nextFlipped.length === 2) {
      memLockedRef.current = true;
      const nextMoves = memMoves + 1;
      setMemMoves(nextMoves);
      const [aIdx, bIdx] = nextFlipped;
      const cardA = memCards[aIdx];
      const cardB = memCards[bIdx];

      if (cardA.pairId === cardB.pairId) {
        playArcadeSfx("coin");
        const nextScore = score + 1;
        setScore(nextScore);
        setStreak((s) => s + 1);
        const updated = memCards.map((c, i) =>
          i === aIdx || i === bIdx ? { ...c, matched: true } : c
        );
        setMemCards(updated);
        setFlippedIndices([]);
        memLockedRef.current = false;

        if (updated.every((c) => c.matched)) {
          void finalize("memory-duo", 6, Math.max(6, Math.round(nextMoves / 2)), mistakes);
        }
      } else {
        playArcadeSfx("wrong");
        setStreak(0);
        window.setTimeout(() => {
          setFlippedIndices([]);
          memLockedRef.current = false;
        }, 700);
      }
    }
  };

  // 6. DICTATION PRO HANDLER
  const handleDictSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cur = dictPool[dictIdx];
    if (!cur || dictFeedback !== null) return;
    const clean = dictInput.trim().toLowerCase();
    const ok = clean === cur.missingWord.toLowerCase();
    const nextScore = ok ? score + 1 : score;
    const nextMistakes = ok ? mistakes : [...mistakes, cur.missingWord];

    if (ok) {
      playArcadeSfx("coin");
      setScore(nextScore);
      setStreak((s) => s + 1);
      setDictFeedback("Doğru! Tam isabet.");
    } else {
      playArcadeSfx("wrong");
      setStreak(0);
      setMistakes(nextMistakes);
      setDictFeedback(`Doğru kelime: "${cur.missingWord}"`);
      mistakeCardsRef.current.push({
        word: cur.missingWord,
        translation: cur.hintTr,
        example: `${cur.beforeBlank} ${cur.missingWord} ${cur.afterBlank}`,
      });
    }

    window.setTimeout(() => {
      setDictFeedback(null);
      setDictInput("");
      if (dictIdx + 1 >= dictPool.length) {
        void finalize("dictation-pro", nextScore, dictPool.length, nextMistakes);
      } else {
        setDictIdx((i) => i + 1);
      }
    }, 1100);
  };

  const accuracy = totalSteps > 0 ? Math.min(100, Math.round((score / totalSteps) * 100)) : 0;

  return (
    <Modal isOpen={Boolean(game)} onClose={onClose} title={title}>
      {finished ? (
        <div className="space-y-4 py-3 text-center">
          <Trophy className="mx-auto h-12 w-12 text-[#086288] dark:text-[#FFEFC4]" />
          <div>
            <h3 className="text-xl font-black text-slate-900 dark:text-white">
              Düello Tamamlandı!
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              Skor: <strong>{score}</strong> / {totalSteps} (%{accuracy}) · Süre: {elapsed} sn
            </p>
          </div>
          {mistakes.length > 0 ? (
            <div className="rounded-2xl border border-amber-300/40 bg-amber-50/70 p-3 text-left text-xs dark:bg-amber-950/30">
              <p className="font-bold text-amber-800 dark:text-amber-300">
                SRS Kelime Defterine Eklenenler:
              </p>
              <p className="mt-1 text-amber-700 dark:text-amber-200">{mistakes.join(", ")}</p>
            </div>
          ) : null}
          <div className="flex gap-2">
            <Button variant="outline" className="flex-1 gap-1.5" onClick={resetAll}>
              <RotateCcw className="h-4 w-4" /> Tekrar Oyna
            </Button>
            <Button className="flex-1" onClick={onClose}>
              Kapat
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* HUD */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#041E2B] px-3.5 py-2.5 text-xs font-bold text-white">
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1 text-[#FFEFC4]">
                <Sparkles className="h-3.5 w-3.5" /> {score}
              </span>
              <span className="inline-flex items-center gap-1 text-[#97D7FF]">
                <Flame className="h-3.5 w-3.5 text-amber-400" /> {streak}x
              </span>
              {(game === "word-sprint-survival" || game === "synonym-matrix") && (
                <span className="inline-flex items-center gap-0.5">
                  {[0, 1, 2].map((i) => (
                    <Heart
                      key={i}
                      className={cn(
                        "h-3.5 w-3.5",
                        i < lives ? "fill-rose-500 text-rose-500" : "text-slate-600"
                      )}
                    />
                  ))}
                </span>
              )}
            </div>
            <span className="inline-flex items-center gap-1 font-mono text-[#FFEFC4]">
              <Clock className="h-3.5 w-3.5" />
              {game === "word-sprint-survival" ? `${countdown}s kaldı` : `${elapsed}s`}
            </span>
          </div>

          {/* 1. WORD SPRINT SURVIVAL */}
          {game === "word-sprint-survival" && sprintPool[sprintIdx] ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs">
                <Badge variant="default">{sprintPool[sprintIdx].item.cefr}</Badge>
                <span className="font-semibold text-[#4D8DBA]">
                  Dalga {sprintIdx + 1} / {sprintPool.length}
                </span>
              </div>
              <div className="rounded-2xl border border-[#4D8DBA]/25 bg-[#F4F9FD] p-4 dark:border-[#97D7FF]/15 dark:bg-[#051F2E]">
                <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                  {sprintPool[sprintIdx].item.prompt}
                </p>
                <p className="mt-1 text-xs text-[#086288] dark:text-[#97D7FF]">
                  İpucu: {sprintPool[sprintIdx].item.shortClue}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {sprintPool[sprintIdx].options.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => handleSprintPick(opt)}
                    className="rounded-xl border border-[#4D8DBA]/30 bg-white px-3 py-3 text-xs font-extrabold text-slate-900 transition hover:border-[#086288] hover:bg-[#97D7FF]/20 dark:border-[#97D7FF]/20 dark:bg-[#03141E] dark:text-white"
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {/* 2. GRAMMAR ERROR DETECTIVE */}
          {game === "error-detective" && errorPool[errorIdx] ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs">
                <Badge variant="danger">{errorPool[errorIdx].cefr} · Hata Avı</Badge>
                <span className="font-semibold text-[#4D8DBA]">
                  Soru {errorIdx + 1} / {errorPool.length}
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-[#B9DCF2]">
                Cümledeki dilbilgisi hatası içeren hatalı bölümü seçin:
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {errorPool[errorIdx].segments.map((seg, i) => {
                  const revealed = pickedSegment !== null;
                  const isTrueErr = i === errorPool[errorIdx].errorIndex;
                  const isPicked = pickedSegment === i;
                  return (
                    <button
                      key={`${errorPool[errorIdx].id}-${i}`}
                      type="button"
                      disabled={revealed}
                      onClick={() => handlePickSegment(i)}
                      className={cn(
                        "flex items-center justify-between rounded-xl border px-3.5 py-3 text-left text-xs font-bold transition",
                        !revealed &&
                          "border-[#4D8DBA]/30 bg-white hover:border-[#086288] hover:bg-[#97D7FF]/20 dark:border-[#97D7FF]/15 dark:bg-[#051F2E]",
                        revealed &&
                          isTrueErr &&
                          "border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
                        revealed &&
                          isPicked &&
                          !isTrueErr &&
                          "border-rose-500 bg-rose-500/15 text-rose-600 dark:text-rose-300"
                      )}
                    >
                      <span>{seg}</span>
                      {revealed && isTrueErr ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : null}
                      {revealed && isPicked && !isTrueErr ? (
                        <XCircle className="h-4 w-4 shrink-0" />
                      ) : null}
                    </button>
                  );
                })}
              </div>
              {pickedSegment !== null ? (
                <div className="rounded-xl border border-[#4D8DBA]/25 bg-[#FFEFC4]/70 p-3 text-xs text-[#086288]">
                  <p className="font-extrabold">Doğrusu: {errorPool[errorIdx].correction}</p>
                  <p className="mt-0.5">{errorPool[errorIdx].explanation}</p>
                </div>
              ) : null}
            </div>
          ) : null}

          {/* 3. IDIOM & COLLOCATION LAB */}
          {game === "idiom-architect" && idiomPool[idiomIdx] ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs">
                <Badge variant="warning">{idiomPool[idiomIdx].item.cefr} Deyim & Kalıp</Badge>
                <span className="font-semibold text-[#4D8DBA]">
                  {idiomIdx + 1} / {idiomPool.length}
                </span>
              </div>
              <div className="rounded-2xl border border-[#4D8DBA]/25 bg-[#F4F9FD] p-4 dark:border-[#97D7FF]/15 dark:bg-[#051F2E]">
                <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                  {idiomPool[idiomIdx].item.prompt}
                </p>
                <p className="mt-1 text-xs text-[#086288] dark:text-[#97D7FF]">
                  Hedef Anlam: {idiomPool[idiomIdx].item.meaning}
                </p>
              </div>
              <div className="space-y-2">
                {idiomPool[idiomIdx].options.map((opt) => {
                  const revealed = pickedIdiom !== null;
                  const isCorrect = opt === idiomPool[idiomIdx].item.correct;
                  const isMine = opt === pickedIdiom;
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={revealed}
                      onClick={() => handlePickIdiom(opt)}
                      className={cn(
                        "w-full rounded-xl border px-3.5 py-2.5 text-left text-xs font-bold transition",
                        !revealed &&
                          "border-slate-200 bg-white hover:border-[#086288] dark:border-slate-700 dark:bg-[#03141E]",
                        revealed &&
                          isCorrect &&
                          "border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
                        revealed &&
                          isMine &&
                          !isCorrect &&
                          "border-rose-500 bg-rose-500/15 text-rose-600"
                      )}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {/* 4. SYNONYM & ANTONYM MATRIX */}
          {game === "synonym-matrix" && synPool[synIdx] ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span
                  className={cn(
                    "rounded-full px-3 py-1 text-[11px] font-black",
                    synPool[synIdx].item.mode === "SYNONYM"
                      ? "bg-emerald-500 text-white"
                      : "bg-rose-600 text-white"
                  )}
                >
                  {synPool[synIdx].item.mode === "SYNONYM"
                    ? "EŞ ANLAMLI BUL (SYNONYM)"
                    : "ZIT ANLAMLI BUL (ANTONYM)"}
                </span>
                <span className="text-xs font-semibold text-[#4D8DBA]">
                  {synIdx + 1} / {synPool.length}
                </span>
              </div>

              <div className="rounded-2xl border border-[#4D8DBA]/25 bg-[#F4F9FD] p-4 text-center dark:border-[#97D7FF]/15 dark:bg-[#051F2E]">
                <p className="text-2xl font-black text-slate-900 dark:text-white">
                  {synPool[synIdx].item.targetWord}
                </p>
                <p className="mt-1 text-xs font-semibold text-[#4D8DBA] dark:text-[#97D7FF]">
                  ({synPool[synIdx].item.hintTr})
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {synPool[synIdx].options.map((opt) => {
                  const revealed = pickedSyn !== null;
                  const ok = opt === synPool[synIdx].item.correct;
                  const mine = opt === pickedSyn;
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={revealed}
                      onClick={() => handlePickSyn(opt)}
                      className={cn(
                        "rounded-xl border px-3 py-3 text-xs font-extrabold transition",
                        !revealed &&
                          "border-slate-200 bg-white hover:border-[#086288] dark:border-slate-700 dark:bg-[#03141E]",
                        revealed && ok && "border-emerald-500 bg-emerald-500/20 text-emerald-700 dark:text-emerald-300",
                        revealed && mine && !ok && "border-rose-500 bg-rose-500/20 text-rose-600"
                      )}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {/* 5. MEMORY FLIP 4x3 */}
          {game === "memory-duo" ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-[#97D7FF]">
                <span>Eşleşen Çift: {score} / 6</span>
                <span>Hamle Sayısı: {memMoves}</span>
              </div>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {memCards.map((card, idx) => {
                  const isOpen = card.matched || flippedIndices.includes(idx);
                  return (
                    <button
                      key={card.uid}
                      type="button"
                      onClick={() => handleFlipCard(idx)}
                      className={cn(
                        "flex min-h-[76px] items-center justify-center rounded-2xl border p-2 text-center text-xs font-bold transition-all",
                        card.matched
                          ? "border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                          : isOpen
                            ? "border-[#086288] bg-[#FFEFC4] text-[#086288]"
                            : "border-[#4D8DBA]/30 bg-gradient-to-br from-[#086288] to-[#051F2E] text-[#97D7FF] hover:scale-[1.02]"
                      )}
                    >
                      {isOpen ? (
                        <span className="leading-tight">{card.label}</span>
                      ) : (
                        <span className="text-base font-black">?</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {/* 6. VOICE DICTATION & CLOZE PRO */}
          {game === "dictation-pro" && dictPool[dictIdx] ? (
            <form onSubmit={handleDictSubmit} className="space-y-3">
              <div className="flex items-center justify-between text-xs">
                <Badge variant="default">{dictPool[dictIdx].cefr} · Sesli Dikte</Badge>
                <span className="font-semibold text-[#4D8DBA]">
                  Cümle {dictIdx + 1} / {dictPool.length}
                </span>
              </div>

              <div className="flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  className="flex-1 gap-1.5"
                  onClick={() =>
                    speakSentence(
                      `${dictPool[dictIdx].beforeBlank} ${dictPool[dictIdx].missingWord} ${dictPool[dictIdx].afterBlank}`,
                      1.0
                    )
                  }
                >
                  <Volume2 className="h-4 w-4" /> Cümleyi Dinle (1.0x)
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="gap-1.5"
                  onClick={() =>
                    speakSentence(
                      `${dictPool[dictIdx].beforeBlank} ${dictPool[dictIdx].missingWord} ${dictPool[dictIdx].afterBlank}`,
                      0.75
                    )
                  }
                >
                  <Volume2 className="h-4 w-4" /> Yavaş (0.75x)
                </Button>
              </div>

              <div className="rounded-2xl border border-[#4D8DBA]/25 bg-[#F4F9FD] p-3.5 text-sm leading-relaxed dark:border-[#97D7FF]/15 dark:bg-[#051F2E]">
                <span>{dictPool[dictIdx].beforeBlank} </span>
                <span className="rounded-md bg-[#FFEFC4] px-2 py-0.5 font-mono font-black text-[#086288]">
                  {dictPool[dictIdx].missingWord[0]}
                  {"_".repeat(Math.max(3, dictPool[dictIdx].missingWord.length - 1))}
                </span>
                <span> {dictPool[dictIdx].afterBlank}</span>
                <p className="mt-1.5 text-xs font-semibold text-[#4D8DBA]">
                  Anlam İpucu: {dictPool[dictIdx].hintTr} ({dictPool[dictIdx].missingWord.length} harf)
                </p>
              </div>

              {dictFeedback ? (
                <p className="rounded-xl bg-[#FFEFC4] px-3 py-2 text-xs font-bold text-[#086288]">
                  {dictFeedback}
                </p>
              ) : null}

              <input
                value={dictInput}
                onChange={(e) => setDictInput(e.target.value)}
                placeholder="Duyduğunuz eksik kelimeyi yazın..."
                autoFocus
                className="h-11 w-full rounded-xl border border-[#4D8DBA]/35 bg-white px-3 font-mono text-sm dark:border-[#97D7FF]/20 dark:bg-[#03141E]"
              />
              <Button
                type="submit"
                className="w-full"
                disabled={!dictInput.trim() || Boolean(dictFeedback)}
              >
                Doğrula ({dictIdx + 1}/{dictPool.length})
              </Button>
            </form>
          ) : null}
        </div>
      )}
    </Modal>
  );
}
