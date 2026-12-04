"use client";

import * as React from "react";
import { RotateCcw, Trophy, Volume2, VolumeX } from "lucide-react";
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

interface Props {
  open: boolean;
  onClose: () => void;
  topic: GameTopicKey;
  cefr: CefrFilter;
}

const COLS = 4;
const W = 600;
const H = 430;
const COL_W = W / COLS;
const FLOOR_Y = 365;
const MAX_STACK = 5;

const BLOCK_COLORS = ["#6366f1", "#10b981", "#f59e0b", "#ec4899"];

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  life: number;
}

export function LexiBlocksModal({ open, onClose, topic, cefr }: Props) {
  const { refresh } = usePlatform();
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);

  const [muted, setMuted] = React.useState(false);
  const [score, setScore] = React.useState(0);
  const [cleared, setCleared] = React.useState(0);
  const [combo, setCombo] = React.useState(0);
  const [elapsed, setElapsed] = React.useState(0);
  const [finished, setFinished] = React.useState(false);
  const [mistakes, setMistakes] = React.useState<string[]>([]);

  const poolRef = React.useRef<ArcadeChallenge[]>([]);
  const mistakeCardsRef = React.useRef<
    Array<{ word: string; translation: string; example: string }>
  >([]);

  const stateRef = React.useRef({
    lanes: [] as Array<{ label: string; answer: string; challenge: ArcadeChallenge }>,
    activeCol: 1,
    activeY: 20,
    activeColor: BLOCK_COLORS[0],
    targetLaneIdx: 0,
    fallingText: "",
    stacks: [0, 0, 0, 0] as number[],
    roundCount: 0,
    maxRounds: 10,
    softDrop: false,
    particles: [] as Particle[],
  });

  const setupNextPiece = React.useCallback((allItems: ArcadeChallenge[], roundIdx: number) => {
    const four = shuffleArray(allItems).slice(0, 4);
    while (four.length < 4 && allItems[0]) {
      four.push(allItems[four.length % allItems.length]);
    }
    const targetIdx = Math.floor(Math.random() * 4);
    const chosen = four[targetIdx];

    stateRef.current.lanes = four.map((item) => ({
      label: item.shortClue,
      answer: item.correct,
      challenge: item,
    }));
    stateRef.current.targetLaneIdx = targetIdx;
    stateRef.current.fallingText = chosen.correct;
    stateRef.current.activeCol = Math.floor(Math.random() * COLS);
    stateRef.current.activeY = 16;
    stateRef.current.activeColor = BLOCK_COLORS[roundIdx % BLOCK_COLORS.length];
    stateRef.current.roundCount = roundIdx;
  }, []);

  const initGame = React.useCallback(() => {
    const items = getFilteredChallenges(topic, cefr, 12);
    poolRef.current = items;
    mistakeCardsRef.current = [];
    stateRef.current.stacks = [0, 0, 0, 0];
    stateRef.current.particles = [];
    stateRef.current.softDrop = false;
    setScore(0);
    setCleared(0);
    setCombo(0);
    setElapsed(0);
    setMistakes([]);
    setFinished(false);
    setupNextPiece(items, 0);
  }, [topic, cefr, setupNextPiece]);

  React.useEffect(() => {
    if (open) initGame();
  }, [open, initGame]);

  React.useEffect(() => {
    if (!open || finished) return;
    const t = window.setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [open, finished]);

  const finishGame = React.useCallback(
    async (finalCleared: number, totalRounds: number, finalMistakes: string[]) => {
      setFinished(true);
      playArcadeSfx("win", muted);
      await fetch("/api/platform/games", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gameSlug: "lexi-blocks",
          gameTitle: "LexiBlocks 2D (Tetris)",
          topic: topic === "ALL" ? "Mixed Vocabulary" : topic,
          cefrLevel: cefr === "ALL" ? "B1" : cefr,
          score: finalCleared,
          totalQuestions: Math.max(1, totalRounds),
          durationSeconds: Math.max(1, elapsed),
          mistakes: finalMistakes,
          mistakeCards: mistakeCardsRef.current,
        }),
      }).catch(() => null);
      await refresh();
    },
    [topic, cefr, elapsed, muted, refresh]
  );

  const moveCol = React.useCallback((delta: number) => {
    stateRef.current.activeCol = Math.max(
      0,
      Math.min(COLS - 1, stateRef.current.activeCol + delta)
    );
  }, []);

  const hardDrop = React.useCallback(() => {
    const st = stateRef.current;
    const stackHeightPx = st.stacks[st.activeCol] * 38;
    st.activeY = FLOOR_Y - 46 - stackHeightPx;
  }, []);

  React.useEffect(() => {
    if (!open || finished) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") moveCol(-1);
      else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") moveCol(1);
      else if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") {
        stateRef.current.softDrop = true;
      } else if (e.key === " ") {
        e.preventDefault();
        hardDrop();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") {
        stateRef.current.softDrop = false;
      }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [open, finished, moveCol, hardDrop]);

  // 60fps Tetris Falling Block Canvas Loop
  React.useEffect(() => {
    if (!open || finished) return;
    let raf = 0;

    const burst = (x: number, y: number, color: string) => {
      for (let i = 0; i < 18; i += 1) {
        const a = (Math.PI * 2 * i) / 18;
        const sp = 2 + Math.random() * 3.5;
        stateRef.current.particles.push({
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 1,
          color,
          life: 28,
        });
      }
    };

    const loop = () => {
      const canvas = canvasRef.current;
      if (!canvas) {
        raf = requestAnimationFrame(loop);
        return;
      }
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const st = stateRef.current;
      const baseSpeed = 1.25 + st.roundCount * 0.14;
      const vy = st.softDrop ? baseSpeed * 3.2 : baseSpeed;
      st.activeY += vy;

      const landingY = FLOOR_Y - 46 - st.stacks[st.activeCol] * 38;
      if (st.activeY >= landingY) {
        const isMatch = st.activeCol === st.targetLaneIdx;
        const expectedChallenge = st.lanes[st.targetLaneIdx]?.challenge;
        const centerX = st.activeCol * COL_W + COL_W / 2;

        if (isMatch) {
          playArcadeSfx("clear", muted);
          burst(centerX, landingY + 20, "#22c55e");
          // Reduce penalty stack if any existed in that lane!
          if (st.stacks[st.activeCol] > 0) st.stacks[st.activeCol] -= 1;

          const nextCleared = cleared + 1;
          const nextCombo = combo + 1;
          setCleared(nextCleared);
          setCombo(nextCombo);
          setScore((s) => s + 100 * nextCombo);

          const nextRound = st.roundCount + 1;
          if (nextRound >= st.maxRounds) {
            void finishGame(nextCleared, st.maxRounds, mistakes);
            return;
          }
          setupNextPiece(poolRef.current, nextRound);
        } else {
          playArcadeSfx("wrong", muted);
          burst(centerX, landingY + 20, "#ef4444");
          st.stacks[st.activeCol] += 1;
          setCombo(0);

          let nextMistakes = mistakes;
          if (expectedChallenge) {
            mistakeCardsRef.current.push({
              word: expectedChallenge.word,
              translation: expectedChallenge.translation,
              example: expectedChallenge.example,
            });
            if (!mistakes.includes(expectedChallenge.word)) {
              nextMistakes = [...mistakes, expectedChallenge.word];
              setMistakes(nextMistakes);
            }
          }

          const nextRound = st.roundCount + 1;
          if (st.stacks[st.activeCol] >= MAX_STACK || nextRound >= st.maxRounds) {
            void finishGame(cleared, st.maxRounds, nextMistakes);
            return;
          }
          setupNextPiece(poolRef.current, nextRound);
        }
      }

      st.particles = st.particles
        .map((p) => ({ ...p, x: p.x + p.vx, y: p.y + p.vy, life: p.life - 1 }))
        .filter((p) => p.life > 0);

      // Draw Dark Arcade Grid Board
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(0, 0, W, H);

      // Grid lines
      ctx.strokeStyle = "rgba(148,163,184,0.13)";
      ctx.lineWidth = 1;
      for (let c = 1; c < COLS; c += 1) {
        ctx.beginPath();
        ctx.moveTo(c * COL_W, 0);
        ctx.lineTo(c * COL_W, FLOOR_Y);
        ctx.stroke();
      }
      for (let ry = 40; ry < FLOOR_Y; ry += 38) {
        ctx.beginPath();
        ctx.moveTo(0, ry);
        ctx.lineTo(W, ry);
        ctx.stroke();
      }

      // Danger line
      ctx.strokeStyle = "rgba(239,68,68,0.45)";
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(0, FLOOR_Y - MAX_STACK * 38);
      ctx.lineTo(W, FLOOR_Y - MAX_STACK * 38);
      ctx.stroke();
      ctx.setLineDash([]);

      // Ghost drop preview
      const ghostY = FLOOR_Y - 46 - st.stacks[st.activeCol] * 38;
      ctx.strokeStyle = "rgba(99,102,241,0.5)";
      ctx.lineWidth = 2;
      ctx.strokeRect(st.activeCol * COL_W + 10, ghostY, COL_W - 20, 42);

      // Penalty stacked blocks
      for (let c = 0; c < COLS; c += 1) {
        for (let s = 0; s < st.stacks[c]; s += 1) {
          const sy = FLOOR_Y - (s + 1) * 38;
          ctx.fillStyle = "#475569";
          ctx.beginPath();
          ctx.roundRect(c * COL_W + 8, sy + 2, COL_W - 16, 34, 6);
          ctx.fill();
          ctx.strokeStyle = "#94a3b8";
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      }

      // Active Falling 2D Word Block (Glossy Tetris Bevel)
      const bx = st.activeCol * COL_W + 10;
      const by = st.activeY;
      ctx.fillStyle = st.activeColor;
      ctx.beginPath();
      ctx.roundRect(bx, by, COL_W - 20, 42, 9);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.22)";
      ctx.fillRect(bx + 4, by + 3, COL_W - 28, 9);

      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 14px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(st.fallingText, bx + (COL_W - 20) / 2, by + 22);

      // Bottom 4 Target Clue Buckets
      for (let c = 0; c < COLS; c += 1) {
        const lane = st.lanes[c];
        const lx = c * COL_W;
        const isCurrentCol = c === st.activeCol;
        ctx.fillStyle = isCurrentCol ? "#1e293b" : "#020617";
        ctx.fillRect(lx, FLOOR_Y, COL_W, H - FLOOR_Y);
        ctx.strokeStyle = isCurrentCol ? "#38bdf8" : "#334155";
        ctx.lineWidth = 2;
        ctx.strokeRect(lx + 2, FLOOR_Y + 2, COL_W - 4, H - FLOOR_Y - 4);

        if (lane) {
          ctx.fillStyle = "#e2e8f0";
          ctx.font = "bold 11px system-ui, -apple-system, sans-serif";
          const words = lane.label.split(" ");
          const line1 = words.slice(0, 3).join(" ");
          const line2 = words.slice(3, 6).join(" ");
          ctx.fillText(line1, lx + COL_W / 2, FLOOR_Y + (line2 ? 23 : 32));
          if (line2) {
            ctx.fillStyle = "#94a3b8";
            ctx.fillText(line2, lx + COL_W / 2, FLOOR_Y + 41);
          }
        }
      }

      // Particles
      for (const p of st.particles) {
        ctx.fillStyle = p.color;
        ctx.globalAlpha = Math.max(0, p.life / 28);
        ctx.fillRect(p.x, p.y, 5, 5);
      }
      ctx.globalAlpha = 1;

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [open, finished, cleared, combo, mistakes, muted, setupNextPiece, finishGame]);

  return (
    <Modal isOpen={open} onClose={onClose} title="LexiBlocks 2D — Tetris Kelime Blokları">
      {finished ? (
        <div className="space-y-4 py-3 text-center">
          <Trophy className="mx-auto h-14 w-14 text-emerald-500" />
          <h3 className="text-xl font-black text-slate-900 dark:text-white">
            Blok Turu Bitti! Eşleşen Blok: {cleared} / 10
          </h3>
          <p className="text-xs text-slate-500">
            Toplam Puan: <strong>{score}</strong> · Süre: <strong>{elapsed} sn</strong>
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
            <Button variant="outline" className="flex-1 gap-1.5" onClick={initGame}>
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
            <div className="flex items-center gap-3">
              <span className="text-indigo-400">PUAN: {score}</span>
              <span className="text-emerald-400">TEMİZLENEN: {cleared}/10</span>
              {combo > 1 ? <span className="text-amber-400">{combo}x COMBO!</span> : null}
            </div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-slate-300">{elapsed}s</span>
              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                className="rounded p-1 hover:bg-white/10"
              >
                {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <p className="text-center text-xs text-slate-500">
            Yukarıdan düşen İngilizce bloğu alttaki doğru Türkçe anlam / ipucu sütununa indir!
          </p>

          <div className="overflow-hidden rounded-2xl border-2 border-slate-800 bg-slate-950 shadow-lg">
            <canvas
              ref={canvasRef}
              width={W}
              height={H}
              className="block h-auto w-full touch-none select-none"
            />
          </div>

          <div className="grid grid-cols-4 gap-2">
            <Button type="button" variant="outline" onClick={() => moveCol(-1)}>
              ◀ Sol
            </Button>
            <Button
              type="button"
              variant="outline"
              onPointerDown={() => {
                stateRef.current.softDrop = true;
              }}
              onPointerUp={() => {
                stateRef.current.softDrop = false;
              }}
            >
              ▼ Hızlandır
            </Button>
            <Button type="button" variant="primary" onClick={hardDrop}>
              ⬇ İNDİR
            </Button>
            <Button type="button" variant="outline" onClick={() => moveCol(1)}>
              Sağ ▶
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
