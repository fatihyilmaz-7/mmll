"use client";

import * as React from "react";
import { Heart, RotateCcw, Trophy, Volume2, VolumeX } from "lucide-react";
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

const LOGICAL_W = 720;
const LOGICAL_H = 400;
const GROUND_Y = 342;
const GRAVITY = 0.58;
const JUMP_VY = -12.4;
const MOVE_SPEED = 4.5;

interface AnswerBlock {
  x: number;
  y: number;
  w: number;
  h: number;
  text: string;
  isCorrect: boolean;
  hitAnim: number;
  used: boolean;
}

interface CoinSprite {
  x: number;
  y: number;
  collected: boolean;
}

interface SlimeEnemy {
  x: number;
  y: number;
  vx: number;
  minX: number;
  maxX: number;
  alive: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  life: number;
}

export function SuperWordQuestModal({ open, onClose, topic, cefr }: Props) {
  const { refresh } = usePlatform();
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);

  const [muted, setMuted] = React.useState(false);
  const [stageIdx, setStageIdx] = React.useState(0);
  const [score, setScore] = React.useState(0);
  const [coinsCount, setCoinsCount] = React.useState(0);
  const [hearts, setHearts] = React.useState(3);
  const [elapsed, setElapsed] = React.useState(0);
  const [finished, setFinished] = React.useState(false);
  const [mistakes, setMistakes] = React.useState<string[]>([]);
  const [feedbackBanner, setFeedbackBanner] = React.useState<string | null>(null);

  const challengesRef = React.useRef<ArcadeChallenge[]>([]);
  const mistakesCardRef = React.useRef<
    Array<{ word: string; translation: string; example: string }>
  >([]);
  const keysRef = React.useRef<{ left: boolean; right: boolean; jump: boolean }>({
    left: false,
    right: false,
    jump: false,
  });

  // Mutable 60fps world state
  const worldRef = React.useRef({
    heroX: 70,
    heroY: GROUND_Y - 38,
    heroVx: 0,
    heroVy: 0,
    facing: 1,
    onGround: true,
    invulnFrames: 0,
    runTick: 0,
    blocks: [] as AnswerBlock[],
    ledges: [
      { x: 40, y: 265, w: 120, h: 16 },
      { x: 560, y: 265, w: 120, h: 16 },
    ],
    coins: [] as CoinSprite[],
    slimes: [] as SlimeEnemy[],
    particles: [] as Particle[],
    stageLocked: false,
  });

  const buildStage = React.useCallback((challenge: ArcadeChallenge, stageNumber: number) => {
    const options = shuffleArray([challenge.correct, ...challenge.distractors]);
    const blockW = 138;
    const gap = 26;
    const startX = (LOGICAL_W - (blockW * 4 + gap * 3)) / 2;

    const blocks: AnswerBlock[] = options.map((opt, i) => ({
      x: startX + i * (blockW + gap),
      y: 192,
      w: blockW,
      h: 44,
      text: opt,
      isCorrect: opt === challenge.correct,
      hitAnim: 0,
      used: false,
    }));

    const coins: CoinSprite[] = [
      { x: 95, y: 230, collected: false },
      { x: 250, y: 305, collected: false },
      { x: 460, y: 305, collected: false },
      { x: 615, y: 230, collected: false },
    ];

    const speed = 1.3 + Math.min(1.6, stageNumber * 0.2);
    const slimes: SlimeEnemy[] = [
      {
        x: 340,
        y: GROUND_Y - 26,
        vx: speed,
        minX: 160,
        maxX: 560,
        alive: true,
      },
    ];

    worldRef.current = {
      ...worldRef.current,
      heroX: 60,
      heroY: GROUND_Y - 38,
      heroVx: 0,
      heroVy: 0,
      onGround: true,
      blocks,
      coins,
      slimes,
      stageLocked: false,
    };
  }, []);

  const initGame = React.useCallback(() => {
    const list = getFilteredChallenges(topic, cefr, 8);
    challengesRef.current = list;
    mistakesCardRef.current = [];
    setStageIdx(0);
    setScore(0);
    setCoinsCount(0);
    setHearts(3);
    setElapsed(0);
    setMistakes([]);
    setFinished(false);
    setFeedbackBanner(null);
    if (list[0]) buildStage(list[0], 0);
  }, [topic, cefr, buildStage]);

  React.useEffect(() => {
    if (open) initGame();
  }, [open, initGame]);

  const finishAndSave = React.useCallback(
    async (finalCorrect: number, totalStages: number, mistakeList: string[]) => {
      setFinished(true);
      playArcadeSfx("win", muted);
      await fetch("/api/platform/games", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gameSlug: "super-word-quest",
          gameTitle: "Super Word Quest 2D",
          topic: topic === "ALL" ? "Mixed Arcade" : topic,
          cefrLevel: cefr === "ALL" ? "B1" : cefr,
          score: finalCorrect,
          totalQuestions: totalStages,
          durationSeconds: Math.max(1, elapsed),
          mistakes: mistakeList,
          mistakeCards: mistakesCardRef.current,
        }),
      }).catch(() => null);
      await refresh();
    },
    [topic, cefr, elapsed, muted, refresh]
  );

  // Elapsed timer
  React.useEffect(() => {
    if (!open || finished) return;
    const id = window.setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [open, finished]);

  // Keyboard controls
  React.useEffect(() => {
    if (!open) return;
    const onDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") keysRef.current.left = true;
      if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") keysRef.current.right = true;
      if (e.key === "ArrowUp" || e.key === "w" || e.key === "W" || e.key === " ") {
        e.preventDefault();
        keysRef.current.jump = true;
      }
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") keysRef.current.left = false;
      if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") keysRef.current.right = false;
      if (e.key === "ArrowUp" || e.key === "w" || e.key === "W" || e.key === " ") {
        keysRef.current.jump = false;
      }
    };
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    return () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
    };
  }, [open]);

  // 60fps Canvas Game Loop
  React.useEffect(() => {
    if (!open || finished) return;
    let rafId = 0;

    const spawnParticles = (x: number, y: number, color: string, count = 14) => {
      for (let i = 0; i < count; i += 1) {
        const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
        const speed = 1.8 + Math.random() * 3.5;
        worldRef.current.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 1.5,
          color,
          life: 32,
        });
      }
    };

    const tick = () => {
      const canvas = canvasRef.current;
      if (!canvas) {
        rafId = requestAnimationFrame(tick);
        return;
      }
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const w = worldRef.current;
      const keys = keysRef.current;
      const heroW = 30;
      const heroH = 38;

      // 1. Physics Update
      if (keys.left) {
        w.heroVx = -MOVE_SPEED;
        w.facing = -1;
        w.runTick += 0.25;
      } else if (keys.right) {
        w.heroVx = MOVE_SPEED;
        w.facing = 1;
        w.runTick += 0.25;
      } else {
        w.heroVx *= 0.72;
      }

      if (keys.jump && w.onGround) {
        w.heroVy = JUMP_VY;
        w.onGround = false;
        keys.jump = false;
        playArcadeSfx("jump", muted);
        spawnParticles(w.heroX + heroW / 2, w.heroY + heroH, "#e2e8f0", 6);
      }

      w.heroX = Math.max(8, Math.min(LOGICAL_W - heroW - 8, w.heroX + w.heroVx));
      const prevY = w.heroY;
      w.heroVy += GRAVITY;
      w.heroY += w.heroVy;
      w.onGround = false;

      // Ground collision
      if (w.heroY + heroH >= GROUND_Y) {
        w.heroY = GROUND_Y - heroH;
        w.heroVy = 0;
        w.onGround = true;
      }

      // Ledge landing
      for (const ledge of w.ledges) {
        const overlapX = w.heroX + heroW > ledge.x && w.heroX < ledge.x + ledge.w;
        if (overlapX && prevY + heroH <= ledge.y && w.heroY + heroH >= ledge.y && w.heroVy >= 0) {
          w.heroY = ledge.y - heroH;
          w.heroVy = 0;
          w.onGround = true;
        }
      }

      // [?] Mystery Answer Block Collision (Head-bump from below OR landing on top)
      for (const blk of w.blocks) {
        if (blk.hitAnim > 0) blk.hitAnim -= 1;
        const overlapX = w.heroX + heroW - 4 > blk.x && w.heroX + 4 < blk.x + blk.w;

        // Landing on top of block
        if (overlapX && prevY + heroH <= blk.y && w.heroY + heroH >= blk.y && w.heroVy >= 0) {
          w.heroY = blk.y - heroH;
          w.heroVy = 0;
          w.onGround = true;
        }

        // Hitting block from underneath (Mario style!)
        if (
          overlapX &&
          prevY >= blk.y + blk.h - 4 &&
          w.heroY <= blk.y + blk.h &&
          w.heroVy < 0
        ) {
          w.heroY = blk.y + blk.h;
          w.heroVy = 2.5;
          blk.hitAnim = 10;

          if (!blk.used && !w.stageLocked) {
            blk.used = true;
            const currentChallenge = challengesRef.current[stageIdx];

            if (blk.isCorrect) {
              w.stageLocked = true;
              playArcadeSfx("coin", muted);
              spawnParticles(blk.x + blk.w / 2, blk.y, "#facc15", 22);
              setCoinsCount((c) => c + 3);
              setFeedbackBanner(`HARİKA! "${blk.text}" doğru cevap! +1 Puan`);

              setScore((prevScore) => {
                const nextScore = prevScore + 1;
                window.setTimeout(() => {
                  setFeedbackBanner(null);
                  const total = challengesRef.current.length;
                  if (stageIdx + 1 >= total) {
                    void finishAndSave(nextScore, total, mistakes);
                  } else {
                    const nextIdx = stageIdx + 1;
                    setStageIdx(nextIdx);
                    buildStage(challengesRef.current[nextIdx], nextIdx);
                  }
                }, 700);
                return nextScore;
              });
            } else {
              playArcadeSfx("wrong", muted);
              spawnParticles(blk.x + blk.w / 2, blk.y + blk.h, "#ef4444", 16);
              if (currentChallenge) {
                setFeedbackBanner(
                  `Yanlış blok! İpucu: ${currentChallenge.shortClue}`
                );
                mistakesCardRef.current.push({
                  word: currentChallenge.word,
                  translation: currentChallenge.translation,
                  example: currentChallenge.example,
                });
                setMistakes((prev) => {
                  const next = prev.includes(currentChallenge.word)
                    ? prev
                    : [...prev, currentChallenge.word];
                  setHearts((h) => {
                    const nextH = h - 1;
                    if (nextH <= 0) {
                      void finishAndSave(score, challengesRef.current.length, next);
                    }
                    return nextH;
                  });
                  return next;
                });
              }
            }
          }
        }
      }

      // Coins pickup
      for (const c of w.coins) {
        if (!c.collected) {
          const dx = w.heroX + heroW / 2 - c.x;
          const dy = w.heroY + heroH / 2 - c.y;
          if (dx * dx + dy * dy < 24 * 24) {
            c.collected = true;
            setCoinsCount((n) => n + 1);
            playArcadeSfx("coin", muted);
            spawnParticles(c.x, c.y, "#fde047", 10);
          }
        }
      }

      // Slime enemies patrol + Mario stomp
      if (w.invulnFrames > 0) w.invulnFrames -= 1;
      for (const sl of w.slimes) {
        if (!sl.alive) continue;
        sl.x += sl.vx;
        if (sl.x <= sl.minX || sl.x >= sl.maxX) sl.vx *= -1;

        const overlapX = w.heroX + heroW - 4 > sl.x && w.heroX + 4 < sl.x + 32;
        const overlapY = w.heroY + heroH > sl.y && w.heroY < sl.y + 26;
        if (overlapX && overlapY) {
          if (w.heroVy > 0 && prevY + heroH <= sl.y + 12) {
            // Stomp!
            sl.alive = false;
            w.heroVy = -9.2;
            setCoinsCount((n) => n + 2);
            playArcadeSfx("stomp", muted);
            spawnParticles(sl.x + 16, sl.y + 12, "#a855f7", 16);
          } else if (w.invulnFrames === 0) {
            w.invulnFrames = 65;
            w.heroVy = -6;
            playArcadeSfx("wrong", muted);
            setHearts((h) => {
              const nextH = h - 1;
              if (nextH <= 0) {
                void finishAndSave(score, challengesRef.current.length, mistakes);
              }
              return nextH;
            });
          }
        }
      }

      // Particles update
      w.particles = w.particles
        .map((p) => ({
          ...p,
          x: p.x + p.vx,
          y: p.y + p.vy,
          vy: p.vy + 0.15,
          life: p.life - 1,
        }))
        .filter((p) => p.life > 0);

      // 2. Render 2D World
      const sky = ctx.createLinearGradient(0, 0, 0, LOGICAL_H);
      sky.addColorStop(0, "#38bdf8");
      sky.addColorStop(0.75, "#bae6fd");
      sky.addColorStop(1, "#e0f2fe");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

      // Clouds
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      for (const cx of [110, 360, 590]) {
        ctx.beginPath();
        ctx.arc(cx, 62, 22, 0, Math.PI * 2);
        ctx.arc(cx + 22, 56, 28, 0, Math.PI * 2);
        ctx.arc(cx + 46, 62, 20, 0, Math.PI * 2);
        ctx.fill();
      }

      // Parallax Hills
      ctx.fillStyle = "#86efac";
      ctx.beginPath();
      ctx.arc(140, GROUND_Y, 110, Math.PI, 0);
      ctx.arc(520, GROUND_Y, 145, Math.PI, 0);
      ctx.fill();

      // Ground grass & brick soil
      ctx.fillStyle = "#16a34a";
      ctx.fillRect(0, GROUND_Y, LOGICAL_W, 12);
      ctx.fillStyle = "#92400e";
      ctx.fillRect(0, GROUND_Y + 12, LOGICAL_W, LOGICAL_H - GROUND_Y - 12);
      ctx.strokeStyle = "#78350f";
      ctx.lineWidth = 2;
      for (let gx = 0; gx < LOGICAL_W; gx += 36) {
        ctx.strokeRect(gx, GROUND_Y + 12, 36, 22);
        ctx.strokeRect(gx - 18, GROUND_Y + 34, 36, 24);
      }

      // Brick Ledges
      for (const ledge of w.ledges) {
        ctx.fillStyle = "#b45309";
        ctx.fillRect(ledge.x, ledge.y, ledge.w, ledge.h);
        ctx.strokeStyle = "#78350f";
        ctx.strokeRect(ledge.x, ledge.y, ledge.w, ledge.h);
      }

      // Answer [?] Blocks
      for (const blk of w.blocks) {
        const dy = blk.hitAnim > 0 ? -Math.sin((blk.hitAnim / 10) * Math.PI) * 9 : 0;
        const by = blk.y + dy;

        if (blk.used) {
          ctx.fillStyle = blk.isCorrect ? "#22c55e" : "#64748b";
        } else {
          const grad = ctx.createLinearGradient(blk.x, by, blk.x, by + blk.h);
          grad.addColorStop(0, "#fde047");
          grad.addColorStop(1, "#f59e0b");
          ctx.fillStyle = grad;
        }

        ctx.beginPath();
        ctx.roundRect(blk.x, by, blk.w, blk.h, 8);
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = blk.used ? "#334155" : "#b45309";
        ctx.stroke();

        // Corner rivets
        ctx.fillStyle = "#78350f";
        ctx.fillRect(blk.x + 5, by + 5, 3, 3);
        ctx.fillRect(blk.x + blk.w - 8, by + 5, 3, 3);

        // Option text inside block
        ctx.fillStyle = blk.used ? "#ffffff" : "#1e293b";
        ctx.font = "bold 13px system-ui, -apple-system, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const label = blk.text.length > 16 ? `${blk.text.slice(0, 15)}…` : blk.text;
        ctx.fillText(label, blk.x + blk.w / 2, by + blk.h / 2 + 1);
      }

      // Coins
      for (const c of w.coins) {
        if (c.collected) continue;
        ctx.fillStyle = "#facc15";
        ctx.beginPath();
        ctx.arc(c.x, c.y, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#ca8a04";
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // Slime Enemies
      for (const sl of w.slimes) {
        if (!sl.alive) continue;
        ctx.fillStyle = "#9333ea";
        ctx.beginPath();
        ctx.arc(sl.x + 16, sl.y + 18, 16, Math.PI, 0);
        ctx.lineTo(sl.x + 32, sl.y + 26);
        ctx.lineTo(sl.x, sl.y + 26);
        ctx.closePath();
        ctx.fill();

        // Slime eyes
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(sl.x + 8, sl.y + 10, 5, 6);
        ctx.fillRect(sl.x + 19, sl.y + 10, 5, 6);
        ctx.fillStyle = "#0f172a";
        ctx.fillRect(sl.x + 10, sl.y + 12, 2, 3);
        ctx.fillRect(sl.x + 21, sl.y + 12, 2, 3);
      }

      // Hero Character (Mario-inspired explorer!)
      if (w.invulnFrames % 6 < 4) {
        const hx = w.heroX;
        const hy = w.heroY;
        const legSwing = Math.abs(w.heroVx) > 0.4 ? Math.sin(w.runTick * 2) * 5 : 0;

        // Legs/Boots
        ctx.fillStyle = "#1e3a8a";
        ctx.fillRect(hx + 5 + legSwing, hy + 28, 8, 10);
        ctx.fillRect(hx + 17 - legSwing, hy + 28, 8, 10);

        // Torso
        ctx.fillStyle = "#ef4444";
        ctx.beginPath();
        ctx.roundRect(hx + 4, hy + 14, 22, 16, 4);
        ctx.fill();

        // Overalls strap
        ctx.fillStyle = "#2563eb";
        ctx.fillRect(hx + 7, hy + 20, 16, 10);

        // Head
        ctx.fillStyle = "#fed7aa";
        ctx.beginPath();
        ctx.arc(hx + 15, hy + 10, 9, 0, Math.PI * 2);
        ctx.fill();

        // Cap
        ctx.fillStyle = "#dc2626";
        ctx.fillRect(hx + 5, hy + 1, 20, 6);
        ctx.fillRect(w.facing === 1 ? hx + 12 : hx + 1, hy + 4, 15, 3);

        // Eye
        ctx.fillStyle = "#0f172a";
        ctx.fillRect(w.facing === 1 ? hx + 18 : hx + 9, hy + 8, 3, 4);
      }

      // Particles
      for (const p of w.particles) {
        ctx.fillStyle = p.color;
        ctx.globalAlpha = Math.max(0, p.life / 32);
        ctx.fillRect(p.x, p.y, 5, 5);
      }
      ctx.globalAlpha = 1;

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [open, finished, stageIdx, muted, score, mistakes, buildStage, finishAndSave]);

  const currentChallenge = challengesRef.current[stageIdx];

  return (
    <Modal isOpen={open} onClose={onClose} title="Super Word Quest 2D — Platform Macerası">
      {finished ? (
        <div className="space-y-4 py-3 text-center">
          <Trophy className="mx-auto h-14 w-14 text-amber-500" />
          <h3 className="text-xl font-black text-slate-900 dark:text-white">
            Dünya Tamamlandı! Skor: {score} / {challengesRef.current.length}
          </h3>
          <p className="text-xs text-slate-500">
            Toplanan Altın: <strong>{coinsCount}</strong> · Süre: <strong>{elapsed} sn</strong> ·
            Hatalar otomatik olarak Kelime Defteri (SRS) destenize eklendi!
          </p>
          {mistakes.length > 0 ? (
            <div className="rounded-xl bg-rose-50 p-3 text-left dark:bg-rose-950/40">
              <p className="mb-1 text-[11px] font-bold text-rose-700 dark:text-rose-300">
                Tekrar Edilecek Kalıplar:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {mistakes.map((m) => (
                  <Badge key={m} variant="danger">
                    {m}
                  </Badge>
                ))}
              </div>
            </div>
          ) : null}
          <div className="flex gap-2">
            <Button variant="outline" className="flex-1 gap-1.5" onClick={initGame}>
              <RotateCcw className="h-4 w-4" /> Yeniden Oyna
            </Button>
            <Button className="flex-1" onClick={onClose}>
              Game Space&apos;e Dön
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {/* HUD Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white">
            <div className="flex items-center gap-3">
              <span className="text-amber-400">
                WORLD 1-{stageIdx + 1}/{challengesRef.current.length || 8}
              </span>
              <span className="text-emerald-400">SKOR: {score}</span>
              <span className="text-yellow-300">ALTIN: {coinsCount}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-0.5 text-rose-400">
                {Array.from({ length: Math.max(0, hearts) }).map((_, i) => (
                  <Heart key={i} className="h-3.5 w-3.5 fill-rose-500" />
                ))}
              </span>
              <span className="font-mono text-slate-300">{elapsed}s</span>
              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                className="rounded p-1 hover:bg-white/10"
                aria-label="Sesi Aç/Kapat"
              >
                {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {/* English Question Prompt */}
          {currentChallenge ? (
            <div className="rounded-2xl border border-primary-200 bg-primary-50/80 px-3.5 py-2.5 dark:border-primary-900 dark:bg-primary-950/40">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-extrabold uppercase text-primary-600 dark:text-primary-400">
                  {currentChallenge.topic} · {currentChallenge.cefr} — Doğru bloğun altına zıpla ve vur!
                </span>
              </div>
              <p className="mt-0.5 text-sm font-black text-slate-900 dark:text-white">
                {currentChallenge.prompt}
              </p>
              {feedbackBanner ? (
                <p className="mt-1 text-xs font-bold text-amber-700 dark:text-amber-300">
                  {feedbackBanner}
                </p>
              ) : null}
            </div>
          ) : null}

          {/* 2D Platformer Canvas */}
          <div className="overflow-hidden rounded-2xl border-2 border-slate-800 bg-sky-200 shadow-inner">
            <canvas
              ref={canvasRef}
              width={LOGICAL_W}
              height={LOGICAL_H}
              className="block h-auto w-full touch-none select-none"
            />
          </div>

          {/* Mobile Touch Gamepad + Keyboard Hint */}
          <div className="flex items-center justify-between gap-3 pt-1">
            <div className="flex gap-2">
              <button
                type="button"
                onPointerDown={() => {
                  keysRef.current.left = true;
                }}
                onPointerUp={() => {
                  keysRef.current.left = false;
                }}
                onPointerLeave={() => {
                  keysRef.current.left = false;
                }}
                className="flex h-12 w-14 select-none items-center justify-center rounded-2xl bg-slate-800 text-base font-black text-white shadow active:scale-95"
              >
                ◀
              </button>
              <button
                type="button"
                onPointerDown={() => {
                  keysRef.current.right = true;
                }}
                onPointerUp={() => {
                  keysRef.current.right = false;
                }}
                onPointerLeave={() => {
                  keysRef.current.right = false;
                }}
                className="flex h-12 w-14 select-none items-center justify-center rounded-2xl bg-slate-800 text-base font-black text-white shadow active:scale-95"
              >
                ▶
              </button>
            </div>

            <span className="hidden text-[11px] text-slate-400 sm:inline">
              Klavye: <strong>A / D</strong> veya <strong>◀ / ▶</strong> Hareket ·{" "}
              <strong>Space / ▲</strong> Zıpla
            </span>

            <button
              type="button"
              onPointerDown={() => {
                keysRef.current.jump = true;
              }}
              onPointerUp={() => {
                keysRef.current.jump = false;
              }}
              className="flex h-12 select-none items-center justify-center rounded-2xl bg-emerald-600 px-6 text-xs font-black uppercase tracking-wider text-white shadow-lg shadow-emerald-600/30 active:scale-95"
            >
              ZIPLA (JUMP) ▲
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}
