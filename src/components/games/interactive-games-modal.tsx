"use client";

import * as React from "react";
import { Check, Volume2, RotateCcw } from "lucide-react";
import { Button, Modal } from "@/components/ui";
import { GameHud, GameFinishView } from "@/components/games/game-hud";
import { usePlatform } from "@/lib/platform/platform-context";
import {
  LISTENING_BANK,
  SENTENCE_BUILDER_BANK,
  SPELLING_BANK,
  WORD_MATCH_BANK,
  shuffleArray,
  type ListeningChallengeItem,
  type SentenceBuilderItem,
  type SpellingChallengeItem,
  type WordMatchPair,
} from "@/lib/games/question-bank";
import { playArcadeSfx } from "@/lib/games/sfx";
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
  const { refresh } = usePlatform();

  const [elapsed, setElapsed] = React.useState(0);
  const [finished, setFinished] = React.useState(false);
  const [score, setScore] = React.useState(0);
  const [maxScore, setMaxScore] = React.useState(6);
  const [streak, setStreak] = React.useState(0);
  const attemptsRef = React.useRef<GameAttemptInput[]>([]);
  const stepStartRef = React.useRef<number>(Date.now());

  // Dynamic round state per game
  const [wordWaves, setWordWaves] = React.useState<WordMatchPair[][]>([]);
  const [wordWaveIdx, setWordWaveIdx] = React.useState(0);
  const [shuffledTrOrder, setShuffledTrOrder] = React.useState<WordMatchPair[]>([]);
  const [selectedEn, setSelectedEn] = React.useState<string | null>(null);
  const [matchedIds, setMatchedIds] = React.useState<string[]>([]);
  const [wrongFlash, setWrongFlash] = React.useState<string | null>(null);

  const [sentences, setSentences] = React.useState<
    Array<SentenceBuilderItem & { scrambled: string[] }>
  >([]);
  const [sentIdx, setSentIdx] = React.useState(0);
  const [pickedWords, setPickedWords] = React.useState<string[]>([]);
  const [sentFeedback, setSentFeedback] = React.useState<string | null>(null);

  const [listeningItems, setListeningItems] = React.useState<ListeningChallengeItem[]>([]);
  const [listenIdx, setListenIdx] = React.useState(0);

  const [spellingItems, setSpellingItems] = React.useState<SpellingChallengeItem[]>([]);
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
    setSentFeedback(null);
    setListenIdx(0);
    setSpellIdx(0);
    setSpellInput("");

    if (game === "word-match") {
      const picked = shuffleArray(WORD_MATCH_BANK).slice(0, 12);
      const wave1 = picked.slice(0, 6);
      const wave2 = picked.slice(6, 12);
      setWordWaves([wave1, wave2]);
      setWordWaveIdx(0);
      setShuffledTrOrder(shuffleArray(wave1));
      setMaxScore(12);
    } else if (game === "sentence-builder") {
      const picked = shuffleArray(SENTENCE_BUILDER_BANK)
        .slice(0, 6)
        .map((s) => ({ ...s, scrambled: shuffleArray(s.words) }));
      setSentences(picked);
      setMaxScore(picked.length);
    } else if (game === "listening-challenge") {
      const picked = shuffleArray(LISTENING_BANK).slice(0, 6);
      setListeningItems(picked);
      setMaxScore(picked.length);
    } else if (game === "speed-spelling") {
      const picked = shuffleArray(SPELLING_BANK).slice(0, 8);
      setSpellingItems(picked);
      setMaxScore(picked.length);
    }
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
      playArcadeSfx("win");

      const mistakes = attemptsRef.current
        .filter((a) => !a.isCorrect)
        .map((a) => `${a.promptText} -> ${a.expectedAnswer}`);

      void fetch("/api/platform/games", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gameSlug,
          gameTitle: GAME_TITLES[gameSlug as Exclude<ActiveInteractiveGame, null>],
          topic,
          score: finalScore,
          totalQuestions,
          durationSeconds: Math.max(1, elapsed),
          mistakes,
        }),
      })
        .then(() => refresh())
        .catch(() => null);
    },
    [elapsed, refresh]
  );

  if (!game) return null;

  const title = GAME_TITLES[game];
  const activeWave = wordWaves[wordWaveIdx] || [];

  // --- WORD MATCH HANDLER (2 WAVES OF 6 PAIRS = 12 MATCHES) ---
  const handlePickTr = (pair: WordMatchPair) => {
    if (!selectedEn || matchedIds.includes(pair.id)) return;
    const responseTimeMs = Date.now() - stepStartRef.current;
    stepStartRef.current = Date.now();

    const isCorrect = selectedEn === pair.id;
    const enPair = activeWave.find((p) => p.id === selectedEn);
    attemptsRef.current.push({
      topicSlug: "phrasal-verbs",
      promptText: enPair?.en || "",
      expectedAnswer: enPair?.tr || pair.tr,
      submittedAnswer: pair.tr,
      isCorrect,
      responseTimeMs,
    });

    if (isCorrect) {
      playArcadeSfx("coin");
      const nextMatched = [...matchedIds, pair.id];
      const nextScore = score + 1;
      setMatchedIds(nextMatched);
      setScore(nextScore);
      setStreak((s) => s + 1);
      setSelectedEn(null);
      if (nextMatched.length === activeWave.length) {
        if (wordWaveIdx + 1 < wordWaves.length) {
          const nextIdx = wordWaveIdx + 1;
          setWordWaveIdx(nextIdx);
          setMatchedIds([]);
          setShuffledTrOrder(shuffleArray(wordWaves[nextIdx]));
        } else {
          finalizeGame(nextScore, 12, "Phrasal Verbs", "word-match");
        }
      }
    } else {
      playArcadeSfx("wrong");
      setStreak(0);
      setWrongFlash(pair.id);
      setTimeout(() => setWrongFlash(null), 500);
    }
  };

  // --- SENTENCE BUILDER HANDLER ---
  const currentSentence = sentences[sentIdx];
  const handleCheckSentence = () => {
    if (!currentSentence) return;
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
    playArcadeSfx(isCorrect ? "coin" : "wrong");
    setSentFeedback(isCorrect ? "Doğru dizilim!" : `Doğrusu: ${expected}`);

    window.setTimeout(() => {
      setSentFeedback(null);
      if (sentIdx + 1 >= sentences.length) {
        finalizeGame(nextScore, sentences.length, "Sentence Structure", "sentence-builder");
      } else {
        setSentIdx((i) => i + 1);
        setPickedWords([]);
      }
    }, 900);
  };

  // --- LISTENING HANDLER ---
  const currentListen = listeningItems[listenIdx];
  const handleAnswerListen = (optionIdx: number) => {
    if (!currentListen) return;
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
    playArcadeSfx(isCorrect ? "coin" : "wrong");

    if (listenIdx + 1 >= listeningItems.length) {
      finalizeGame(nextScore, listeningItems.length, "Listening Comprehension", "listening-challenge");
    } else {
      setListenIdx((i) => i + 1);
    }
  };

  // --- SPEED SPELLING HANDLER ---
  const currentSpell = spellingItems[spellIdx];
  const handleCheckSpell = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentSpell) return;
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
    playArcadeSfx(isCorrect ? "coin" : "wrong");
    setSpellInput("");

    if (spellIdx + 1 >= spellingItems.length) {
      finalizeGame(nextScore, spellingItems.length, "Academic Spelling", "speed-spelling");
    } else {
      setSpellIdx((i) => i + 1);
    }
  };

  const currentStep =
    game === "word-match"
      ? wordWaveIdx * 6 + matchedIds.length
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
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs font-bold text-[#086288] dark:text-[#97D7FF]">
                <span>Tur {wordWaveIdx + 1} / {wordWaves.length}</span>
                <span>Eşleştirilen: {matchedIds.length} / {activeWave.length}</span>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-2">
                  <p className="text-[10px] font-bold uppercase text-slate-400">English</p>
                  {activeWave.map((pair) => {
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
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700 opacity-60 dark:border-emerald-800 dark:bg-emerald-950/40"
                            : active
                              ? "border-[#086288] bg-[#97D7FF]/25 text-[#086288] ring-2 ring-[#4D8DBA]/30 dark:text-white"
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
                  {shuffledTrOrder.map((pair) => {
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
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700 opacity-60 dark:border-emerald-800 dark:bg-emerald-950/40"
                            : isWrong
                              ? "border-rose-500 bg-rose-50 text-rose-700 dark:bg-rose-950/50"
                              : "border-slate-200 bg-white hover:border-[#086288] dark:border-slate-700 dark:bg-slate-900"
                        }`}
                      >
                        {pair.tr}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : null}

          {/* 2. SENTENCE BUILDER */}
          {game === "sentence-builder" && currentSentence ? (
            <div className="space-y-3">
              <p className="text-xs font-bold text-[#086288] dark:text-[#97D7FF]">
                {currentSentence.prompt}
              </p>
              <div className="flex min-h-[64px] flex-wrap gap-1.5 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 p-2.5 dark:border-slate-700 dark:bg-slate-950">
                {pickedWords.length === 0 ? (
                  <span className="text-xs text-slate-400">Kelimelere dokunarak doğru cümleyi kurun...</span>
                ) : (
                  pickedWords.map((word, idx) => (
                    <button
                      key={`${word}-${idx}`}
                      type="button"
                      onClick={() => setPickedWords((prev) => prev.filter((_, i) => i !== idx))}
                      className="rounded-lg bg-[#086288] px-2.5 py-1 text-xs font-semibold text-white"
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

              {sentFeedback ? (
                <p className="rounded-xl bg-[#FFEFC4]/70 px-3 py-2 text-xs font-bold text-[#086288]">
                  {sentFeedback}
                </p>
              ) : null}

              <div className="flex gap-2 pt-1">
                <Button type="button" variant="outline" size="sm" onClick={() => setPickedWords([])} className="gap-1">
                  <RotateCcw className="h-3.5 w-3.5" /> Temizle
                </Button>
                <Button
                  type="button"
                  size="sm"
                  className="flex-1 gap-1"
                  disabled={pickedWords.length !== currentSentence.words.length || Boolean(sentFeedback)}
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
                  onClick={() => speakEnglish(currentListen.sentence, 0.72)}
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
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-left text-xs font-medium hover:border-[#086288] hover:bg-[#97D7FF]/15 dark:border-slate-700 dark:bg-slate-900"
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
              <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                    {currentSpell.hint}
                  </span>
                  <span className="rounded-full bg-[#FFEFC4] px-2 py-0.5 text-[10px] font-bold text-[#086288]">
                    {currentSpell.cefr}
                  </span>
                </div>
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
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 font-mono text-sm dark:border-slate-700 dark:bg-slate-950"
              />
              <Button type="submit" className="w-full" disabled={!spellInput.trim()}>
                Gönder ({spellIdx + 1}/{spellingItems.length})
              </Button>
            </form>
          ) : null}
        </div>
      )}
    </Modal>
  );
}
