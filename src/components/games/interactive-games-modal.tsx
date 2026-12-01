"use client";

import * as React from "react";
import { Check, Volume2, RotateCcw } from "lucide-react";
import { Button, Modal } from "@/components/ui";
import { GameHud, GameFinishView } from "@/components/games/game-hud";
import { usePlatformStore } from "@/stores/platform-store";
import type { GameAttemptInput, GameSlug } from "@/lib/games/engine";

export type ActiveInteractiveGame =
  | "word-match"
  | "sentence-builder"
  | "listening-challenge"
  | "speed-spelling"
  | null;

interface Props {
  game: ActiveInteractiveGame;
  onClose: () => void;
}

const WORD_PAIRS = [
  { id: "p1", en: "Look forward to", tr: "Dört gözle beklemek" },
  { id: "p2", en: "Give up", tr: "Vazgeçmek" },
  { id: "p3", en: "Figure out", tr: "Çözmek / Anlamak" },
  { id: "p4", en: "Carry on", tr: "Devam etmek" },
  { id: "p5", en: "Put off", tr: "Ertelemek" },
];

const SENTENCES = [
  {
    prompt: "B1 — Present Perfect",
    words: ["I", "have", "never", "visited", "London", "before."],
    scrambled: ["visited", "I", "before.", "never", "London", "have"],
  },
  {
    prompt: "B1 — Conditional Type 1",
    words: ["If", "it", "rains", "tomorrow,", "we", "will", "stay", "home."],
    scrambled: ["tomorrow,", "stay", "If", "will", "rains", "home.", "it", "we"],
  },
  {
    prompt: "B2 — Passive Voice",
    words: ["The", "meeting", "was", "postponed", "until", "Monday."],
    scrambled: ["postponed", "The", "Monday.", "was", "until", "meeting"],
  },
  {
    prompt: "B1 — Modals",
    words: ["You", "should", "practice", "speaking", "every", "day."],
    scrambled: ["speaking", "should", "day.", "You", "every", "practice"],
  },
];

const LISTENING_ITEMS = [
  {
    sentence: "Could you please send me the quarterly report before Friday afternoon?",
    question: "Konuşmacı raporu ne zamana kadar istiyor?",
    options: ["Pazartesi sabahı", "Cuma öğleden önce", "Salı akşamı", "Hafta sonu"],
    correctIndex: 1,
  },
  {
    sentence: "The train to Edinburgh departs from platform nine at quarter past eight.",
    question: "Edinburgh treni saat kaçta ve hangi perondan kalkıyor?",
    options: ["08:15 — 9. Peron", "08:45 — 6. Peron", "07:45 — 9. Peron", "09:15 — 8. Peron"],
    correctIndex: 0,
  },
  {
    sentence: "Although the weather was freezing, we decided to walk along the river.",
    question: "Soğuk havaya rağmen ne yapmaya karar verdiler?",
    options: ["Müze gezmek", "Evde kalmak", "Nehir kenarında yürümek", "Taksi çağırmak"],
    correctIndex: 2,
  },
  {
    sentence: "Remember to double-check your passport before leaving for the airport.",
    question: "Havaalanına çıkmadan önce neyi kontrol etmeleri hatırlatılıyor?",
    options: ["Bavul ağırlığı", "Pasaport", "Otel rezervasyonu", "Uçuş kapısı"],
    correctIndex: 1,
  },
];

const SPELLING_ITEMS = [
  { word: "environment", hint: "Çevre, doğal ortam (11 harf)" },
  { word: "necessary", hint: "Gerekli, zorunlu (9 harf)" },
  { word: "pronunciation", hint: "Telaffuz (13 harf)" },
  { word: "accommodation", hint: "Konaklama (13 harf)" },
  { word: "entrepreneur", hint: "Girişimci (12 harf)" },
];

const GAME_TITLES: Record<Exclude<ActiveInteractiveGame, null>, string> = {
  "word-match": "Word Match — Phrasal Verbs",
  "sentence-builder": "Sentence Builder — Cümle Kurma",
  "listening-challenge": "Listening Challenge — Dinleme",
  "speed-spelling": "Speed Spelling — Hızlı Yazım",
};

function speakEnglish(text: string, rate = 1.0) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = "en-US";
  utter.rate = rate;
  window.speechSynthesis.speak(utter);
}

export function InteractiveGamesModal({ game, onClose }: Props) {
  const currentUser = usePlatformStore((s) => s.currentUser);
  const submitGameResult = usePlatformStore((s) => s.submitGameResult);

  const [elapsed, setElapsed] = React.useState(0);
  const [finished, setFinished] = React.useState(false);
  const [score, setScore] = React.useState(0);
  const [maxScore, setMaxScore] = React.useState(5);
  const [streak, setStreak] = React.useState(0);
  const attemptsRef = React.useRef<GameAttemptInput[]>([]);
  const stepStartRef = React.useRef<number>(Date.now());

  // Word Match state
  const [selectedEn, setSelectedEn] = React.useState<string | null>(null);
  const [matchedIds, setMatchedIds] = React.useState<string[]>([]);
  const [wrongFlash, setWrongFlash] = React.useState<string | null>(null);

  // Sentence Builder state
  const [sentIdx, setSentIdx] = React.useState(0);
  const [pickedWords, setPickedWords] = React.useState<string[]>([]);

  // Listening state
  const [listenIdx, setListenIdx] = React.useState(0);

  // Spelling state
  const [spellIdx, setSpellIdx] = React.useState(0);
  const [spellInput, setSpellInput] = React.useState("");

  const resetAll = React.useCallback(() => {
    setElapsed(0);
    setFinished(false);
    setScore(0);
    setStreak(0);
    attemptsRef.current = [];
    stepStartRef.current = Date.now();
    setSelectedEn(null);
    setMatchedIds([]);
    setWrongFlash(null);
    setSentIdx(0);
    setPickedWords([]);
    setListenIdx(0);
    setSpellIdx(0);
    setSpellInput("");
    if (game === "word-match" || game === "speed-spelling") setMaxScore(5);
    else setMaxScore(4);
  }, [game]);

  React.useEffect(() => {
    if (game) resetAll();
  }, [game, resetAll]);

  React.useEffect(() => {
    if (!game || finished) return;
    const t = window.setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [game, finished]);

  const finalizeGame = React.useCallback(
    (finalScore: number, totalQuestions: number, topic: string, gameSlug: GameSlug) => {
      setScore(finalScore);
      setMaxScore(totalQuestions);
      setFinished(true);

      const mistakes = attemptsRef.current
        .filter((a) => !a.isCorrect)
        .map((a) => a.expectedAnswer);

      // Update client store immediately
      submitGameResult({
        studentId: currentUser.id,
        studentName: currentUser.name,
        gameTitle: gameSlug === "quiz-battle" ? "Quiz Battle" : GAME_TITLES[gameSlug],
        topic,
        score: finalScore,
        totalQuestions,
        durationSeconds: Math.max(1, elapsed),
        mistakes,
      });

      // Persist to backend API (fail-safe when in demo mode)
      void fetch("/api/games/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gameSlug,
          mode: "solo",
          score: finalScore,
          maxScore: totalQuestions,
          durationSeconds: Math.max(1, elapsed),
          attempts: attemptsRef.current,
        }),
      }).catch(() => null);
    },
    [currentUser.id, currentUser.name, elapsed, submitGameResult]
  );

  if (!game) return null;

  const title = GAME_TITLES[game];

  // --- WORD MATCH HANDLER ---
  const handlePickTr = (pair: (typeof WORD_PAIRS)[number]) => {
    if (!selectedEn || matchedIds.includes(pair.id)) return;
    const responseTimeMs = Date.now() - stepStartRef.current;
    stepStartRef.current = Date.now();

    const isCorrect = selectedEn === pair.id;
    attemptsRef.current.push({
      topicSlug: "phrasal-verbs",
      promptText: WORD_PAIRS.find((p) => p.id === selectedEn)?.en || "",
      expectedAnswer: pair.tr,
      submittedAnswer: pair.tr,
      isCorrect,
      responseTimeMs,
    });

    if (isCorrect) {
      const nextMatched = [...matchedIds, pair.id];
      const nextScore = score + 1;
      setMatchedIds(nextMatched);
      setScore(nextScore);
      setStreak((s) => s + 1);
      setSelectedEn(null);
      if (nextMatched.length === WORD_PAIRS.length) {
        finalizeGame(nextScore, WORD_PAIRS.length, "Phrasal Verbs", "word-match");
      }
    } else {
      setStreak(0);
      setWrongFlash(pair.id);
      setTimeout(() => setWrongFlash(null), 500);
    }
  };

  // --- SENTENCE BUILDER HANDLER ---
  const currentSentence = SENTENCES[sentIdx];
  const handleCheckSentence = () => {
    const submitted = pickedWords.join(" ");
    const expected = currentSentence.words.join(" ");
    const isCorrect = submitted === expected;
    const responseTimeMs = Date.now() - stepStartRef.current;
    stepStartRef.current = Date.now();

    attemptsRef.current.push({
      topicSlug: "sentence-order",
      promptText: currentSentence.prompt,
      expectedAnswer: expected,
      submittedAnswer: submitted,
      isCorrect,
      responseTimeMs,
    });

    const nextScore = isCorrect ? score + 1 : score;
    setScore(nextScore);
    setStreak(isCorrect ? streak + 1 : 0);

    if (sentIdx + 1 >= SENTENCES.length) {
      finalizeGame(nextScore, SENTENCES.length, "Sentence Structure", "sentence-builder");
    } else {
      setSentIdx((i) => i + 1);
      setPickedWords([]);
    }
  };

  // --- LISTENING HANDLER ---
  const currentListen = LISTENING_ITEMS[listenIdx];
  const handleAnswerListen = (optionIdx: number) => {
    const isCorrect = optionIdx === currentListen.correctIndex;
    const responseTimeMs = Date.now() - stepStartRef.current;
    stepStartRef.current = Date.now();

    attemptsRef.current.push({
      topicSlug: "listening-daily",
      promptText: currentListen.question,
      expectedAnswer: currentListen.options[currentListen.correctIndex],
      submittedAnswer: currentListen.options[optionIdx],
      isCorrect,
      responseTimeMs,
    });

    const nextScore = isCorrect ? score + 1 : score;
    setScore(nextScore);
    setStreak(isCorrect ? streak + 1 : 0);

    if (listenIdx + 1 >= LISTENING_ITEMS.length) {
      finalizeGame(nextScore, LISTENING_ITEMS.length, "Listening Comprehension", "listening-challenge");
    } else {
      setListenIdx((i) => i + 1);
    }
  };

  // --- SPEED SPELLING HANDLER ---
  const currentSpell = SPELLING_ITEMS[spellIdx];
  const handleCheckSpell = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = spellInput.trim().toLowerCase();
    const isCorrect = cleaned === currentSpell.word.toLowerCase();
    const responseTimeMs = Date.now() - stepStartRef.current;
    stepStartRef.current = Date.now();

    attemptsRef.current.push({
      topicSlug: "spelling-core",
      promptText: currentSpell.hint,
      expectedAnswer: currentSpell.word,
      submittedAnswer: cleaned,
      isCorrect,
      responseTimeMs,
    });

    const nextScore = isCorrect ? score + 1 : score;
    setScore(nextScore);
    setStreak(isCorrect ? streak + 1 : 0);
    setSpellInput("");

    if (spellIdx + 1 >= SPELLING_ITEMS.length) {
      finalizeGame(nextScore, SPELLING_ITEMS.length, "Academic Spelling", "speed-spelling");
    } else {
      setSpellIdx((i) => i + 1);
    }
  };

  const currentStep =
    game === "word-match"
      ? matchedIds.length
      : game === "sentence-builder"
        ? sentIdx
        : game === "listening-challenge"
          ? listenIdx
          : spellIdx;

  return (
    <Modal isOpen={Boolean(game)} onClose={onClose} title={title}>
      {finished ? (
        <GameFinishView
          title={title}
          score={score}
          maxScore={maxScore}
          durationSeconds={elapsed}
          onReplay={resetAll}
          onClose={onClose}
        />
      ) : (
        <div className="space-y-4">
          <GameHud
            title={title}
            currentStep={currentStep}
            totalSteps={maxScore}
            score={score}
            elapsedSeconds={elapsed}
            streak={streak}
          />

          {/* 1. WORD MATCH */}
          {game === "word-match" ? (
            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-2">
                <p className="text-[10px] font-bold uppercase text-slate-400">English</p>
                {WORD_PAIRS.map((pair) => {
                  const done = matchedIds.includes(pair.id);
                  const active = selectedEn === pair.id;
                  return (
                    <button
                      key={pair.id}
                      type="button"
                      disabled={done}
                      onClick={() => setSelectedEn(pair.id)}
                      className={`w-full rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition ${
                        done
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700 opacity-60"
                          : active
                            ? "border-primary-500 bg-primary-50 text-primary-700 ring-2 ring-primary-500/20"
                            : "border-slate-200 bg-white hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900"
                      }`}
                    >
                      {pair.en}
                    </button>
                  );
                })}
              </div>
              <div className="space-y-2">
                <p className="text-[10px] font-bold uppercase text-slate-400">Türkçe</p>
                {[...WORD_PAIRS].reverse().map((pair) => {
                  const done = matchedIds.includes(pair.id);
                  const isWrong = wrongFlash === pair.id;
                  return (
                    <button
                      key={pair.id}
                      type="button"
                      disabled={done}
                      onClick={() => handlePickTr(pair)}
                      className={`w-full rounded-xl border px-3 py-2.5 text-left text-xs font-medium transition ${
                        done
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700 opacity-60"
                          : isWrong
                            ? "border-rose-500 bg-rose-50 text-rose-700"
                            : "border-slate-200 bg-white hover:border-primary-300 dark:border-slate-700 dark:bg-slate-900"
                      }`}
                    >
                      {pair.tr}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {/* 2. SENTENCE BUILDER */}
          {game === "sentence-builder" && currentSentence ? (
            <div className="space-y-3">
              <p className="text-xs font-semibold text-primary-600">{currentSentence.prompt}</p>
              <div className="min-h-[60px] rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 p-2.5 flex flex-wrap gap-1.5 dark:border-slate-700 dark:bg-slate-950">
                {pickedWords.length === 0 ? (
                  <span className="text-xs text-slate-400">Kelimelere dokunarak doğru cümleyi kurun...</span>
                ) : (
                  pickedWords.map((word, idx) => (
                    <button
                      key={`${word}-${idx}`}
                      type="button"
                      onClick={() => setPickedWords((prev) => prev.filter((_, i) => i !== idx))}
                      className="rounded-lg bg-primary-600 px-2.5 py-1 text-xs font-semibold text-white"
                    >
                      {word}
                    </button>
                  ))
                )}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {currentSentence.scrambled.map((word, idx) => {
                  const usedCount = pickedWords.filter((w) => w === word).length;
                  const totalCount = currentSentence.scrambled.filter((w) => w === word).length;
                  const disabled = usedCount >= totalCount;
                  return (
                    <button
                      key={`${word}-${idx}`}
                      type="button"
                      disabled={disabled}
                      onClick={() => setPickedWords((prev) => [...prev, word])}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 disabled:opacity-30 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    >
                      {word}
                    </button>
                  );
                })}
              </div>

              <div className="flex gap-2 pt-1">
                <Button type="button" variant="outline" size="sm" onClick={() => setPickedWords([])} className="gap-1">
                  <RotateCcw className="h-3.5 w-3.5" /> Temizle
                </Button>
                <Button
                  type="button"
                  size="sm"
                  className="flex-1 gap-1"
                  disabled={pickedWords.length !== currentSentence.words.length}
                  onClick={handleCheckSentence}
                >
                  <Check className="h-3.5 w-3.5" /> Kontrol Et
                </Button>
              </div>
            </div>
          ) : null}

          {/* 3. LISTENING CHALLENGE */}
          {game === "listening-challenge" && currentListen ? (
            <div className="space-y-3">
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  className="flex-1 gap-1.5"
                  onClick={() => speakEnglish(currentListen.sentence, 1.0)}
                >
                  <Volume2 className="h-4 w-4" /> Dinle (1.0x)
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="gap-1.5"
                  onClick={() => speakEnglish(currentListen.sentence, 0.7)}
                >
                  <Volume2 className="h-4 w-4" /> Yavaş (0.7x)
                </Button>
              </div>

              <p className="text-xs font-bold text-slate-900 dark:text-white">{currentListen.question}</p>

              <div className="space-y-2">
                {currentListen.options.map((opt, idx) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => handleAnswerListen(idx)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-left text-xs font-medium hover:border-primary-500 hover:bg-primary-50/40 dark:border-slate-700 dark:bg-slate-900"
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {/* 4. SPEED SPELLING */}
          {game === "speed-spelling" && currentSpell ? (
            <form onSubmit={handleCheckSpell} className="space-y-3">
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
                <p className="text-xs font-bold text-slate-800 dark:text-slate-100">{currentSpell.hint}</p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => speakEnglish(currentSpell.word, 0.85)}
                  className="gap-1.5"
                >
                  <Volume2 className="h-4 w-4" /> Telaffuzu Dinle
                </Button>
              </div>

              <input
                value={spellInput}
                onChange={(e) => setSpellInput(e.target.value)}
                placeholder="İngilizce kelimeyi yazın..."
                autoFocus
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-mono dark:border-slate-700 dark:bg-slate-950"
              />
              <Button type="submit" className="w-full" disabled={!spellInput.trim()}>
                Gönder ({spellIdx + 1}/{SPELLING_ITEMS.length})
              </Button>
            </form>
          ) : null}
        </div>
      )}
    </Modal>
  );
}
