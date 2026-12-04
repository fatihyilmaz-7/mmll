"use client";

import * as React from "react";
import { RotateCcw, Trophy } from "lucide-react";
import { Badge, Button, Modal } from "@/components/ui";
import { usePlatform } from "@/lib/platform/platform-context";
import {
  getFilteredChallenges,
  shuffleArray,
  type ArcadeChallenge,
  type CefrFilter,
  type GameTopicKey,
} from "@/lib/games/question-bank";
import { playArcadeSfx } from "@/lib/games/sfx";

export type ExtraArcadeSlug = "block-blast-edu" | "word-invaders" | "pac-word-maze" | null;

interface Props {
  game: ExtraArcadeSlug;
  onClose: () => void;
  topic: GameTopicKey;
  cefr: CefrFilter;
}

const POLYOMINO_SHAPES: Array<{ name: string; color: string; cells: Array<[number, number]> }> = [
  { name: "2x2 Square", color: "#f59e0b", cells: [[0, 0], [0, 1], [1, 0], [1, 1]] },
  { name: "3-Bar H", color: "#3b82f6", cells: [[0, 0], [0, 1], [0, 2]] },
  { name: "3-Bar V", color: "#10b981", cells: [[0, 0], [1, 0], [2, 0]] },
  { name: "L-Block", color: "#ec4899", cells: [[0, 0], [1, 0], [1, 1]] },
  { name: "T-Block", color: "#8b5cf6", cells: [[0, 0], [0, 1], [0, 2], [1, 1]] },
];

export function ArcadeCanvasGamesModal({ game, onClose, topic, cefr }: Props) {
  const { refresh } = usePlatform();

  const [elapsed, setElapsed] = React.useState(0);
  const [finished, setFinished] = React.useState(false);
  const [score, setScore] = React.useState(0);
  const [correctCount, setCorrectCount] = React.useState(0);
  const [totalAsked, setTotalAsked] = React.useState(8);
  const [mistakes, setMistakes] = React.useState<string[]>([]);

  const poolRef = React.useRef<ArcadeChallenge[]>([]);
  const mistakeCardsRef = React.useRef<
    Array<{ word: string; translation: string; example: string }>
  >([]);

  // --- BLOCK BLAST 8x8 STATE ---
  const [board, setBoard] = React.useState<Array<Array<string | null>>>(() =>
    Array.from({ length: 8 }, () => Array(8).fill(null))
  );
  const [bbIdx, setBbIdx] = React.useState(0);
  const [unlockedShape, setUnlockedShape] = React.useState<(typeof POLYOMINO_SHAPES)[number] | null>(
    null
  );
  const [bbOptions, setBbOptions] = React.useState<string[]>([]);

  // --- WORD INVADERS & PAC-MAZE CANVAS REF ---
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const invaderRef = React.useRef({
    shipX: 280,
    left: false,
    right: false,
    bullets: [] as Array<{ x: number; y: number }>,
    enemies: [] as Array<{ x: number; y: number; w: number; text: string; isCorrect: boolean; alive: boolean }>,
    stars: Array.from({ length: 45 }, () => ({
      x: Math.random() * 600,
      y: Math.random() * 380,
      s: 1 + Math.random() * 2,
    })),
    waveIdx: 0,
    lives: 3,
  });

  const mazeRef = React.useRef({
    px: 300,
    py: 200,
    vx: 0,
    vy: 0,
    orbs: [] as Array<{ x: number; y: number; text: string; isCorrect: boolean }>,
    ghosts: [
      { x: 120, y: 90, vx: 1.7, vy: 1.3, color: "#ef4444" },
      { x: 480, y: 310, vx: -1.6, vy: -1.4, color: "#06b6d4" },
    ],
    waveIdx: 0,
    lives: 3,
  });

  const saveResult = React.useCallback(
    async (slug: string, title: string, right: number, total: number, errs: string[]) => {
      setFinished(true);
      playArcadeSfx("win");
      await fetch("/api/platform/games", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gameSlug: slug,
          gameTitle: title,
          topic: topic === "ALL" ? "Mixed Arcade" : topic,
          cefrLevel: cefr === "ALL" ? "B1" : cefr,
          score: right,
          totalQuestions: Math.max(1, total),
          durationSeconds: Math.max(1, elapsed),
          mistakes: errs,
          mistakeCards: mistakeCardsRef.current,
        }),
      }).catch(() => null);
      await refresh();
    },
    [topic, cefr, elapsed, refresh]
  );

  const setupInvaderWave = React.useCallback((item: ArcadeChallenge, idx: number) => {
    const opts = shuffleArray([item.correct, ...item.distractors]);
    invaderRef.current.waveIdx = idx;
    invaderRef.current.bullets = [];
    invaderRef.current.enemies = opts.map((text, i) => ({
      x: 24 + i * 142,
      y: 44,
      w: 126,
      text,
      isCorrect: text === item.correct,
      alive: true,
    }));
  }, []);

  const setupMazeWave = React.useCallback((item: ArcadeChallenge, idx: number) => {
    const opts = shuffleArray([item.correct, ...item.distractors]);
    const corners = [
      { x: 85, y: 70 },
      { x: 515, y: 70 },
      { x: 85, y: 325 },
      { x: 515, y: 325 },
    ];
    mazeRef.current.waveIdx = idx;
    mazeRef.current.px = 300;
    mazeRef.current.py = 195;
    mazeRef.current.vx = 0;
    mazeRef.current.vy = 0;
    mazeRef.current.orbs = opts.map((text, i) => ({
      x: corners[i].x,
      y: corners[i].y,
      text,
      isCorrect: text === item.correct,
    }));
  }, []);

  const initAll = React.useCallback(() => {
    const items = getFilteredChallenges(topic, cefr, 8);
    poolRef.current = items;
    mistakeCardsRef.current = [];
    setElapsed(0);
    setFinished(false);
    setScore(0);
    setCorrectCount(0);
    setTotalAsked(items.length);
    setMistakes([]);

    // Block Blast init
    setBoard(Array.from({ length: 8 }, () => Array(8).fill(null)));
    setBbIdx(0);
    setUnlockedShape(null);
    if (items[0]) {
      setBbOptions(shuffleArray([items[0].correct, ...items[0].distractors]));
      invaderRef.current.lives = 3;
      invaderRef.current.shipX = 280;
      setupInvaderWave(items[0], 0);
      mazeRef.current.lives = 3;
      setupMazeWave(items[0], 0);
    }
  }, [topic, cefr, setupInvaderWave, setupMazeWave]);

  React.useEffect(() => {
    if (game) initAll();
  }, [game, initAll]);

  React.useEffect(() => {
    if (!game || finished) return;
    const id = window.setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [game, finished]);

  // --- BLOCK BLAST HANDLERS ---
  const handleAnswerBlockBlast = (opt: string) => {
    const cur = poolRef.current[bbIdx];
    if (!cur) return;
    if (opt === cur.correct) {
      playArcadeSfx("coin");
      setCorrectCount((c) => c + 1);
      setScore((s) => s + 50);
      const shape = POLYOMINO_SHAPES[Math.floor(Math.random() * POLYOMINO_SHAPES.length)];
      setUnlockedShape(shape);
    } else {
      playArcadeSfx("wrong");
      mistakeCardsRef.current.push({
        word: cur.word,
        translation: cur.translation,
        example: cur.example,
      });
      const nextErr = mistakes.includes(cur.word) ? mistakes : [...mistakes, cur.word];
      setMistakes(nextErr);
      const nextIdx = bbIdx + 1;
      if (nextIdx >= poolRef.current.length) {
        void saveResult(
          "block-blast-edu",
          "Word Block Blast 2D",
          correctCount,
          poolRef.current.length,
          nextErr
        );
      } else {
        setBbIdx(nextIdx);
        setBbOptions(
          shuffleArray([poolRef.current[nextIdx].correct, ...poolRef.current[nextIdx].distractors])
        );
      }
    }
  };

  const handlePlaceShape = (r: number, c: number) => {
    if (!unlockedShape) return;
    // Validate placement
    for (const [dr, dc] of unlockedShape.cells) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nr >= 8 || nc < 0 || nc >= 8 || board[nr][nc] !== null) {
        playArcadeSfx("wrong");
        return;
      }
    }

    const next = board.map((row) => [...row]);
    for (const [dr, dc] of unlockedShape.cells) {
      next[r + dr][c + dc] = unlockedShape.color;
    }

    // Clear completed rows & columns!
    const fullRows: number[] = [];
    const fullCols: number[] = [];
    for (let i = 0; i < 8; i += 1) {
      if (next[i].every((cell) => cell !== null)) fullRows.push(i);
      if (next.every((row) => row[i] !== null)) fullCols.push(i);
    }
    for (const ri of fullRows) {
      for (let j = 0; j < 8; j += 1) next[ri][j] = null;
    }
    for (const ci of fullCols) {
      for (let i = 0; i < 8; i += 1) next[i][ci] = null;
    }

    const clearedLines = fullRows.length + fullCols.length;
    if (clearedLines > 0) {
      playArcadeSfx("clear");
      setScore((s) => s + clearedLines * 150);
    } else {
      playArcadeSfx("jump");
      setScore((s) => s + 25);
    }

    setBoard(next);
    setUnlockedShape(null);

    const nextIdx = bbIdx + 1;
    if (nextIdx >= poolRef.current.length) {
      void saveResult(
        "block-blast-edu",
        "Word Block Blast 2D",
        correctCount,
        poolRef.current.length,
        mistakes
      );
    } else {
      setBbIdx(nextIdx);
      setBbOptions(
        shuffleArray([poolRef.current[nextIdx].correct, ...poolRef.current[nextIdx].distractors])
      );
    }
  };

  // --- WORD INVADERS & PAC-WORD MAZE 60FPS LOOPS ---
  const fireLaser = React.useCallback(() => {
    playArcadeSfx("laser");
    invaderRef.current.bullets.push({
      x: invaderRef.current.shipX + 20,
      y: 332,
    });
  }, []);

  React.useEffect(() => {
    if ((game !== "word-invaders" && game !== "pac-word-maze") || finished) return;
    const onDown = (e: KeyboardEvent) => {
      if (game === "word-invaders") {
        if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") invaderRef.current.left = true;
        if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") invaderRef.current.right = true;
        if (e.key === " ") {
          e.preventDefault();
          fireLaser();
        }
      } else {
        if (e.key === "ArrowLeft" || e.key === "a") {
          mazeRef.current.vx = -3.2;
          mazeRef.current.vy = 0;
        } else if (e.key === "ArrowRight" || e.key === "d") {
          mazeRef.current.vx = 3.2;
          mazeRef.current.vy = 0;
        } else if (e.key === "ArrowUp" || e.key === "w") {
          mazeRef.current.vx = 0;
          mazeRef.current.vy = -3.2;
        } else if (e.key === "ArrowDown" || e.key === "s") {
          mazeRef.current.vx = 0;
          mazeRef.current.vy = 3.2;
        }
      }
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") invaderRef.current.left = false;
      if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") invaderRef.current.right = false;
    };
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    return () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
    };
  }, [game, finished, fireLaser]);

  React.useEffect(() => {
    if ((game !== "word-invaders" && game !== "pac-word-maze") || finished) return;
    let raf = 0;

    const tick = () => {
      const canvas = canvasRef.current;
      if (!canvas) {
        raf = requestAnimationFrame(tick);
        return;
      }
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      if (game === "word-invaders") {
        const iv = invaderRef.current;
        if (iv.left) iv.shipX = Math.max(12, iv.shipX - 5);
        if (iv.right) iv.shipX = Math.min(548, iv.shipX + 5);

        iv.bullets = iv.bullets
          .map((b) => ({ ...b, y: b.y - 7.5 }))
          .filter((b) => b.y > 0);

        // Gently descend UFOs
        let breached = false;
        for (const en of iv.enemies) {
          if (!en.alive) continue;
          en.y += 0.28 + iv.waveIdx * 0.04;
          if (en.y > 320) breached = true;
        }

        if (breached) {
          playArcadeSfx("wrong");
          iv.lives -= 1;
          const nextWave = iv.waveIdx + 1;
          if (iv.lives <= 0 || nextWave >= poolRef.current.length) {
            void saveResult(
              "word-invaders",
              "Galactic Word Invaders 2D",
              correctCount,
              poolRef.current.length,
              mistakes
            );
            return;
          }
          setupInvaderWave(poolRef.current[nextWave], nextWave);
        }

        // Bullet-Enemy collision
        for (const b of iv.bullets) {
          for (const en of iv.enemies) {
            if (!en.alive) continue;
            if (b.x >= en.x && b.x <= en.x + en.w && b.y >= en.y && b.y <= en.y + 38) {
              b.y = -50;
              en.alive = false;
              const cur = poolRef.current[iv.waveIdx];

              if (en.isCorrect) {
                playArcadeSfx("clear");
                const nextRight = correctCount + 1;
                setCorrectCount(nextRight);
                setScore((s) => s + 120);
                const nextWave = iv.waveIdx + 1;
                if (nextWave >= poolRef.current.length) {
                  void saveResult(
                    "word-invaders",
                    "Galactic Word Invaders 2D",
                    nextRight,
                    poolRef.current.length,
                    mistakes
                  );
                  return;
                }
                setupInvaderWave(poolRef.current[nextWave], nextWave);
              } else {
                playArcadeSfx("wrong");
                iv.lives -= 1;
                let nextErr = mistakes;
                if (cur) {
                  mistakeCardsRef.current.push({
                    word: cur.word,
                    translation: cur.translation,
                    example: cur.example,
                  });
                  if (!mistakes.includes(cur.word)) {
                    nextErr = [...mistakes, cur.word];
                    setMistakes(nextErr);
                  }
                }
                if (iv.lives <= 0) {
                  void saveResult(
                    "word-invaders",
                    "Galactic Word Invaders 2D",
                    correctCount,
                    poolRef.current.length,
                    nextErr
                  );
                  return;
                }
              }
            }
          }
        }

        // Draw Space Scene
        ctx.fillStyle = "#020617";
        ctx.fillRect(0, 0, 600, 380);
        ctx.fillStyle = "#e2e8f0";
        for (const st of iv.stars) {
          st.y = (st.y + st.s * 0.4) % 380;
          ctx.fillRect(st.x, st.y, st.s, st.s);
        }

        // Enemies (Neon UFOs)
        for (const en of iv.enemies) {
          if (!en.alive) continue;
          ctx.fillStyle = "#1e1b4b";
          ctx.beginPath();
          ctx.roundRect(en.x, en.y, en.w, 38, 12);
          ctx.fill();
          ctx.strokeStyle = "#38bdf8";
          ctx.lineWidth = 2;
          ctx.stroke();

          ctx.fillStyle = "#f8fafc";
          ctx.font = "bold 12px system-ui, sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(en.text, en.x + en.w / 2, en.y + 19);
        }

        // Lasers
        ctx.fillStyle = "#22d3ee";
        for (const b of iv.bullets) {
          ctx.fillRect(b.x - 2, b.y, 4, 14);
        }

        // Starfighter Ship
        ctx.fillStyle = "#10b981";
        ctx.beginPath();
        ctx.moveTo(iv.shipX + 20, 330);
        ctx.lineTo(iv.shipX + 40, 366);
        ctx.lineTo(iv.shipX + 20, 358);
        ctx.lineTo(iv.shipX, 366);
        ctx.closePath();
        ctx.fill();
      } else if (game === "pac-word-maze") {
        const mz = mazeRef.current;
        const walls = [
          { x: 180, y: 115, w: 240, h: 16 },
          { x: 180, y: 255, w: 240, h: 16 },
        ];

        const nextX = Math.max(22, Math.min(578, mz.px + mz.vx));
        const nextY = Math.max(22, Math.min(358, mz.py + mz.vy));
        const hitsWall = walls.some(
          (wl) =>
            nextX + 14 > wl.x &&
            nextX - 14 < wl.x + wl.w &&
            nextY + 14 > wl.y &&
            nextY - 14 < wl.y + wl.h
        );
        if (!hitsWall) {
          mz.px = nextX;
          mz.py = nextY;
        }

        // Ghosts
        for (const g of mz.ghosts) {
          g.x += g.vx;
          g.y += g.vy;
          if (g.x < 30 || g.x > 570) g.vx *= -1;
          if (g.y < 30 || g.y > 350) g.vy *= -1;
          const dist2 = (g.x - mz.px) ** 2 + (g.y - mz.py) ** 2;
          if (dist2 < 26 * 26) {
            playArcadeSfx("wrong");
            mz.lives -= 1;
            mz.px = 300;
            mz.py = 195;
            if (mz.lives <= 0) {
              void saveResult(
                "pac-word-maze",
                "Neon Pac-Word Maze 2D",
                correctCount,
                poolRef.current.length,
                mistakes
              );
              return;
            }
          }
        }

        // Orbs
        for (const orb of mz.orbs) {
          const d2 = (orb.x - mz.px) ** 2 + (orb.y - mz.py) ** 2;
          if (d2 < 34 * 34) {
            const cur = poolRef.current[mz.waveIdx];
            const nextWave = mz.waveIdx + 1;
            if (orb.isCorrect) {
              playArcadeSfx("coin");
              const nextRight = correctCount + 1;
              setCorrectCount(nextRight);
              setScore((s) => s + 100);
              if (nextWave >= poolRef.current.length) {
                void saveResult(
                  "pac-word-maze",
                  "Neon Pac-Word Maze 2D",
                  nextRight,
                  poolRef.current.length,
                  mistakes
                );
                return;
              }
              setupMazeWave(poolRef.current[nextWave], nextWave);
            } else {
              playArcadeSfx("wrong");
              let nextErr = mistakes;
              if (cur && !mistakes.includes(cur.word)) {
                mistakeCardsRef.current.push({
                  word: cur.word,
                  translation: cur.translation,
                  example: cur.example,
                });
                nextErr = [...mistakes, cur.word];
                setMistakes(nextErr);
              }
              if (nextWave >= poolRef.current.length) {
                void saveResult(
                  "pac-word-maze",
                  "Neon Pac-Word Maze 2D",
                  correctCount,
                  poolRef.current.length,
                  nextErr
                );
                return;
              }
              setupMazeWave(poolRef.current[nextWave], nextWave);
            }
            break;
          }
        }

        // Draw Neon Maze
        ctx.fillStyle = "#090d16";
        ctx.fillRect(0, 0, 600, 380);
        ctx.strokeStyle = "#2563eb";
        ctx.lineWidth = 4;
        ctx.strokeRect(8, 8, 584, 364);

        ctx.fillStyle = "#1d4ed8";
        for (const wl of walls) {
          ctx.beginPath();
          ctx.roundRect(wl.x, wl.y, wl.w, wl.h, 8);
          ctx.fill();
        }

        // Word Orbs
        for (const orb of mz.orbs) {
          ctx.fillStyle = "#1e293b";
          ctx.beginPath();
          ctx.roundRect(orb.x - 58, orb.y - 18, 116, 36, 18);
          ctx.fill();
          ctx.strokeStyle = "#facc15";
          ctx.lineWidth = 2;
          ctx.stroke();

          ctx.fillStyle = "#fef08a";
          ctx.font = "bold 12px system-ui, sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(orb.text, orb.x, orb.y);
        }

        // Ghosts
        for (const g of mz.ghosts) {
          ctx.fillStyle = g.color;
          ctx.beginPath();
          ctx.arc(g.x, g.y, 14, Math.PI, 0);
          ctx.lineTo(g.x + 14, g.y + 14);
          ctx.lineTo(g.x - 14, g.y + 14);
          ctx.closePath();
          ctx.fill();
        }

        // Pac-Hero
        ctx.fillStyle = "#facc15";
        ctx.beginPath();
        ctx.arc(mz.px, mz.py, 15, 0.2 * Math.PI, 1.8 * Math.PI);
        ctx.lineTo(mz.px, mz.py);
        ctx.closePath();
        ctx.fill();
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [game, finished, correctCount, mistakes, saveResult, setupInvaderWave, setupMazeWave]);

  if (!game) return null;

  const titles: Record<Exclude<ExtraArcadeSlug, null>, string> = {
    "block-blast-edu": "Word Block Blast 2D — 8x8 Blok Bulmacası",
    "word-invaders": "Galactic Word Invaders 2D — Uzay Kelime Avcısı",
    "pac-word-maze": "Neon Pac-Word Maze 2D — Labirent Macerası",
  };

  const currentIdx =
    game === "block-blast-edu"
      ? bbIdx
      : game === "word-invaders"
        ? invaderRef.current.waveIdx
        : mazeRef.current.waveIdx;
  const activeChallenge = poolRef.current[currentIdx];

  return (
    <Modal isOpen={Boolean(game)} onClose={onClose} title={titles[game]}>
      {finished ? (
        <div className="space-y-4 py-3 text-center">
          <Trophy className="mx-auto h-14 w-14 text-amber-500" />
          <h3 className="text-xl font-black text-slate-900 dark:text-white">
            Oyun Tamamlandı! Doğru: {correctCount} / {totalAsked}
          </h3>
          <p className="text-xs text-slate-500">
            Toplam Skor: <strong>{score}</strong> · Süre: <strong>{elapsed} sn</strong>
          </p>
          {mistakes.length > 0 ? (
            <div className="flex flex-wrap justify-center gap-1.5">
              {mistakes.map((m) => (
                <Badge key={m} variant="danger">
                  {m}
                </Badge>
              ))}
            </div>
          ) : null}
          <div className="flex gap-2">
            <Button variant="outline" className="flex-1 gap-1.5" onClick={initAll}>
              <RotateCcw className="h-4 w-4" /> Tekrar Oyna
            </Button>
            <Button className="flex-1" onClick={onClose}>
              Game Space&apos;e Dön
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white">
            <span>
              TUR {currentIdx + 1}/{totalAsked} · PUAN: {score}
            </span>
            <span className="font-mono text-emerald-400">
              DOĞRU: {correctCount} · {elapsed}s
            </span>
          </div>

          {activeChallenge ? (
            <div className="rounded-2xl border border-primary-200 bg-primary-50/80 px-3.5 py-2 dark:border-primary-900 dark:bg-primary-950/40">
              <p className="text-[10px] font-bold uppercase text-primary-600">
                {activeChallenge.topic} · {activeChallenge.cefr}
              </p>
              <p className="text-xs font-black text-slate-900 dark:text-white">
                {activeChallenge.prompt}
              </p>
            </div>
          ) : null}

          {/* 1. WORD BLOCK BLAST 8x8 */}
          {game === "block-blast-edu" ? (
            <div className="space-y-3">
              {!unlockedShape ? (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-slate-500">
                    1. Adım: Doğru İngilizce cevabı seçerek yeni 2D blok parçası kazan:
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {bbOptions.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => handleAnswerBlockBlast(opt)}
                        className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-bold hover:border-primary-500 hover:bg-primary-50 dark:border-slate-700 dark:bg-slate-900"
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between rounded-xl bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                  <span>
                    2. Adım: Kazandığın <strong>{unlockedShape.name}</strong> bloğunu aşağıdaki 8x8 tahtaya yerleştir!
                  </span>
                </div>
              )}

              {/* 8x8 Glossy Block Board */}
              <div className="mx-auto grid aspect-square max-w-[330px] grid-cols-8 gap-1 rounded-2xl bg-slate-900 p-2.5 shadow-inner">
                {board.map((row, rIdx) =>
                  row.map((cell, cIdx) => (
                    <button
                      key={`${rIdx}-${cIdx}`}
                      type="button"
                      onClick={() => handlePlaceShape(rIdx, cIdx)}
                      style={cell ? { backgroundColor: cell } : undefined}
                      className={`rounded-md border transition ${
                        cell
                          ? "border-white/30 shadow-inner"
                          : unlockedShape
                            ? "border-slate-700 bg-slate-800 hover:border-emerald-400 hover:bg-slate-700"
                            : "border-slate-800 bg-slate-800/70"
                      }`}
                    />
                  ))
                )}
              </div>
            </div>
          ) : (
            /* 2 & 3: WORD INVADERS & PAC-WORD MAZE CANVAS */
            <>
              <div className="overflow-hidden rounded-2xl border-2 border-slate-800 bg-slate-950">
                <canvas
                  ref={canvasRef}
                  width={600}
                  height={380}
                  className="block h-auto w-full touch-none select-none"
                />
              </div>

              {game === "word-invaders" ? (
                <div className="grid grid-cols-3 gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onPointerDown={() => {
                      invaderRef.current.left = true;
                    }}
                    onPointerUp={() => {
                      invaderRef.current.left = false;
                    }}
                  >
                    ◀ Sol
                  </Button>
                  <Button type="button" variant="accent" onClick={fireLaser}>
                    🔥 ATEŞ ET (SPACE)
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onPointerDown={() => {
                      invaderRef.current.right = true;
                    }}
                    onPointerUp={() => {
                      invaderRef.current.right = false;
                    }}
                  >
                    Sağ ▶
                  </Button>
                </div>
              ) : (
                <div className="grid grid-cols-4 gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      mazeRef.current.vx = -3.2;
                      mazeRef.current.vy = 0;
                    }}
                  >
                    ◀ Sol
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      mazeRef.current.vx = 0;
                      mazeRef.current.vy = -3.2;
                    }}
                  >
                    ▲ Yukarı
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      mazeRef.current.vx = 0;
                      mazeRef.current.vy = 3.2;
                    }}
                  >
                    ▼ Aşağı
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      mazeRef.current.vx = 3.2;
                      mazeRef.current.vy = 0;
                    }}
                  >
                    Sağ ▶
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </Modal>
  );
}
