"use client";

import * as React from "react";
import { Check, Lock, Sparkles, Trophy } from "lucide-react";
import {
  RANK_TIERS,
  formatXp,
  getRankProgress,
  isExemptFromStudentRank,
  type RankTier,
} from "@/lib/ranks";
import type { LeaderboardStudentDTO } from "@/lib/platform/platform-context";
import { cn } from "@/lib/utils";

/**
 * Custom SVG emblems for all 10 rank tiers (Shields, Crowns, Wings, Gems, Waves, Flames, Stars & Holo Crown).
 */
export function RankCrestSvg({
  rank,
  size = 28,
  className,
}: {
  rank: RankTier;
  size?: number;
  className?: string;
}) {
  const gradId = `rank-grad-${rank.level}`;
  const fillColor = rank.isGradient ? `url(#${gradId})` : rank.hex;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      className={cn("shrink-0", className)}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFD700" />
          <stop offset="50%" stopColor="#FF2E93" />
          <stop offset="100%" stopColor="#00E5FF" />
        </linearGradient>
      </defs>

      {rank.level === 1 && (
        <>
          <path
            d="M24 4L40 10V23C40 33.5 32.8 41.2 24 44C15.2 41.2 8 33.5 8 23V10L24 4Z"
            fill={fillColor}
            fillOpacity="0.28"
            stroke={fillColor}
            strokeWidth="2.5"
          />
          <path d="M24 12L31 18L24 34L17 18L24 12Z" fill={fillColor} />
        </>
      )}

      {rank.level === 2 && (
        <>
          <path
            d="M24 4L40 10V23C40 33.5 32.8 41.2 24 44C15.2 41.2 8 33.5 8 23V10L24 4Z"
            fill={fillColor}
            fillOpacity="0.26"
            stroke={fillColor}
            strokeWidth="2.5"
          />
          <path
            d="M24 12L26.9 18.6L34 19.4L28.7 24.2L30.2 31.2L24 27.6L17.8 31.2L19.3 24.2L14 19.4L21.1 18.6L24 12Z"
            fill={fillColor}
          />
        </>
      )}

      {rank.level === 3 && (
        <>
          <path
            d="M7 33L11 15L19 23L24 11L29 23L37 15L41 33H7Z"
            fill={fillColor}
            fillOpacity="0.32"
            stroke={fillColor}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <rect x="9" y="36" width="30" height="4" rx="2" fill={fillColor} />
          <circle cx="24" cy="11" r="2.5" fill="#FFF7C2" />
        </>
      )}

      {rank.level === 4 && (
        <>
          <path
            d="M6 16L17 19L24 10L31 19L42 16L36 27L24 38L12 27L6 16Z"
            fill={fillColor}
            fillOpacity="0.25"
            stroke={fillColor}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <polygon points="24,13 30,23 24,33 18,23" fill={fillColor} />
        </>
      )}

      {rank.level === 5 && (
        <>
          <polygon
            points="24,5 38,14 38,32 24,43 10,32 10,14"
            fill={fillColor}
            fillOpacity="0.24"
            stroke={fillColor}
            strokeWidth="2.5"
          />
          <path
            d="M24 13C29 17 31 24 24 33C17 24 19 17 24 13Z"
            fill={fillColor}
          />
          <path d="M24 16V32" stroke="#E6FFF0" strokeWidth="1.6" strokeLinecap="round" />
        </>
      )}

      {rank.level === 6 && (
        <>
          <circle
            cx="24"
            cy="24"
            r="17"
            fill={fillColor}
            fillOpacity="0.28"
            stroke={fillColor}
            strokeWidth="2.5"
          />
          <path
            d="M11 26C14 22 18 22 21 25C24 28 28 28 31 24C33 21.5 35.5 21 37 22"
            stroke="#97D7FF"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <polygon points="24,11 30,20 24,25 18,20" fill="#60A5FA" />
        </>
      )}

      {rank.level === 7 && (
        <>
          <polygon
            points="24,5 40,22 24,43 8,22"
            fill={fillColor}
            fillOpacity="0.28"
            stroke={fillColor}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path
            d="M24 12C28 18 32 22 29 29C27.5 32.5 21 33 19 28.5C17 24 21 20 24 12Z"
            fill={fillColor}
          />
        </>
      )}

      {rank.level === 8 && (
        <>
          <polygon
            points="15,8 33,8 42,20 24,42 6,20"
            fill={fillColor}
            fillOpacity="0.25"
            stroke={fillColor}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path d="M6 20H42M15 8L19 20L24 42L29 20L33 8" stroke="#FFFFFF" strokeWidth="1.6" />
        </>
      )}

      {rank.level === 9 && (
        <>
          <circle
            cx="24"
            cy="24"
            r="18"
            fill={fillColor}
            fillOpacity="0.24"
            stroke={fillColor}
            strokeWidth="2.4"
          />
          <path
            d="M24 9L27.5 19.5L38 23L27.5 26.5L24 37L20.5 26.5L10 23L20.5 19.5L24 9Z"
            fill={fillColor}
          />
          <circle cx="34" cy="14" r="2" fill="#E9D5FF" />
          <circle cx="14" cy="33" r="1.8" fill="#E9D5FF" />
        </>
      )}

      {rank.level === 10 && (
        <>
          <circle
            cx="24"
            cy="24"
            r="20"
            stroke={`url(#${gradId})`}
            strokeWidth="2.2"
            strokeDasharray="4 3"
          />
          <path
            d="M9 32L13 15L20 22L24 10L28 22L35 15L39 32H9Z"
            fill={`url(#${gradId})`}
            stroke="#FFFFFF"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <rect x="11" y="34.5" width="26" height="3.5" rx="1.75" fill="#FFD700" />
        </>
      )}
    </svg>
  );
}

/**
 * Thematic SVG pattern overlay rendered behind the profile photo banner for each of the 10 rank levels.
 */
function RankBannerPattern({ rank }: { rank: RankTier }) {
  if (rank.level === 1) {
    return (
      <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-25" aria-hidden="true">
        <defs>
          <pattern id="pat-bronze" width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M20 2L38 11V25L20 38L2 25V11Z" fill="none" stroke="#FFE8CF" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#pat-bronze)" />
      </svg>
    );
  }
  if (rank.level === 2) {
    return (
      <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-30" aria-hidden="true">
        <circle cx="72%" cy="28%" r="2" fill="#FFFFFF" />
        <circle cx="80%" cy="62%" r="2.5" fill="#FFFFFF" />
        <circle cx="62%" cy="74%" r="1.5" fill="#FFFFFF" />
        <circle cx="91%" cy="35%" r="1.8" fill="#FFFFFF" />
        <path d="M84% 18%L85% 24%L91% 25%L85% 26%L84% 32%L83% 26%L77% 25%L83% 24Z" fill="#FFFFFF" />
      </svg>
    );
  }
  if (rank.level === 3) {
    return (
      <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-25" aria-hidden="true">
        <defs>
          <pattern id="pat-gold" width="48" height="48" patternUnits="userSpaceOnUse">
            <path d="M8 34L12 18L19 24L24 14L29 24L36 18L40 34H8Z" fill="none" stroke="#FFF9D6" strokeWidth="1.2" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#pat-gold)" />
      </svg>
    );
  }
  if (rank.level === 4) {
    return (
      <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-25" aria-hidden="true">
        <defs>
          <pattern id="pat-plat" width="56" height="48" patternUnits="userSpaceOnUse">
            <polygon points="28,4 52,24 28,44 4,24" fill="none" stroke="#E6FFFC" strokeWidth="1.2" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#pat-plat)" />
      </svg>
    );
  }
  if (rank.level === 5) {
    return (
      <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-25" aria-hidden="true">
        <defs>
          <pattern id="pat-emerald" width="50" height="50" patternUnits="userSpaceOnUse">
            <path d="M25 6C34 14 36 28 25 42C14 28 16 14 25 6Z" fill="none" stroke="#E6FFF0" strokeWidth="1.2" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#pat-emerald)" />
      </svg>
    );
  }
  if (rank.level === 6) {
    return (
      <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-30" viewBox="0 0 800 180" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 110 C 160 60, 320 150, 480 100 C 620 55, 720 120, 800 95 L 800 180 L 0 180 Z" fill="#97D7FF" fillOpacity="0.25" />
        <path d="M0 135 C 200 95, 380 165, 560 120 C 680 90, 750 135, 800 125 L 800 180 L 0 180 Z" fill="#FFFFFF" fillOpacity="0.16" />
      </svg>
    );
  }
  if (rank.level === 7) {
    return (
      <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-25" aria-hidden="true">
        <defs>
          <pattern id="pat-ruby" width="44" height="44" patternUnits="userSpaceOnUse">
            <path d="M22 6C28 14 32 21 28 31C24 37 16 35 15 27C14 20 18 14 22 6Z" fill="none" stroke="#FFE4EE" strokeWidth="1.2" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#pat-ruby)" />
      </svg>
    );
  }
  if (rank.level === 8) {
    return (
      <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-35" aria-hidden="true">
        <defs>
          <pattern id="pat-diamond" width="52" height="52" patternUnits="userSpaceOnUse">
            <polygon points="26,4 44,26 26,48 8,26" fill="none" stroke="#FFFFFF" strokeWidth="1.2" />
            <line x1="26" y1="4" x2="26" y2="48" stroke="#FFFFFF" strokeOpacity="0.6" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#pat-diamond)" />
      </svg>
    );
  }
  if (rank.level === 9) {
    return (
      <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-40" aria-hidden="true">
        <circle cx="58%" cy="30%" r="2.2" fill="#FFFFFF" />
        <circle cx="67%" cy="62%" r="1.5" fill="#E9D5FF" />
        <circle cx="76%" cy="24%" r="2.6" fill="#FFFFFF" />
        <circle cx="84%" cy="54%" r="1.8" fill="#E9D5FF" />
        <circle cx="92%" cy="32%" r="2.2" fill="#FFFFFF" />
        <circle cx="48%" cy="58%" r="1.4" fill="#FFFFFF" />
      </svg>
    );
  }
  return (
    <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-35" aria-hidden="true">
      <defs>
        <pattern id="pat-legend" width="60" height="60" patternUnits="userSpaceOnUse">
          <path d="M30 8L34 24L50 28L34 32L30 48L26 32L10 28L26 24Z" fill="none" stroke="#FFFFFF" strokeWidth="1.2" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#pat-legend)" />
    </svg>
  );
}

/**
 * Pure themed visual banner displayed behind the profile avatar:
 * Zero rank pills or text stamped over the banner surface; pure gradient, texture & rank animation only.
 */
export function RankBanner({
  xpPoints,
  roles,
}: {
  xpPoints: number;
  roles?: readonly string[];
}) {
  const isStaffMember = isExemptFromStudentRank(roles);

  if (isStaffMember) {
    return (
      <div
        style={{
          background: "linear-gradient(135deg, #041E2B 0%, #086288 55%, #4D8DBA 100%)",
        }}
        className="relative h-28 overflow-hidden sm:h-36"
        aria-hidden="true"
      >
        <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-25" viewBox="0 0 800 160" preserveAspectRatio="none">
          <path d="M0 95 C 180 50, 340 135, 520 85 C 650 50, 740 110, 800 80 L 800 160 L 0 160 Z" fill="#97D7FF" fillOpacity="0.35" />
          <path d="M0 125 C 210 85, 400 150, 600 105 C 710 80, 765 115, 800 110 L 800 160 L 0 160 Z" fill="#FFEFC4" fillOpacity="0.18" />
        </svg>
      </div>
    );
  }

  const real = getRankProgress(xpPoints);
  const displayRank = real.current;

  const tierAnimationClass =
    displayRank.level === 10
      ? "rank-holo-bg rank-shimmer"
      : displayRank.animationTier !== "static"
        ? "rank-shimmer"
        : "";

  return (
    <div
      style={{
        background: displayRank.bannerGradient,
        boxShadow:
          displayRank.level === 3
            ? "inset 0 0 28px rgba(255, 215, 0, 0.55)"
            : displayRank.level === 10
              ? "inset 0 0 36px rgba(255, 255, 255, 0.35)"
              : undefined,
      }}
      className={cn("relative h-28 overflow-hidden transition-all sm:h-36", tierAnimationClass)}
      aria-label={`Rütbe Rengi: Seviye ${displayRank.level} ${displayRank.name}`}
    >
      <RankBannerPattern rank={displayRank} />
    </div>
  );
}

/**
 * Framed Avatar ring styled according to the user's automatic rank tier (or crisp ocean ring for staff).
 */
export function RankAvatarFrame({
  rank,
  isStaffMember,
  children,
}: {
  rank: RankTier;
  isStaffMember?: boolean;
  children: React.ReactNode;
}) {
  if (isStaffMember) {
    return (
      <div
        style={{ background: "linear-gradient(135deg, #086288, #4D8DBA, #97D7FF)" }}
        className="relative rounded-full p-[3px] shadow-lg"
      >
        {children}
      </div>
    );
  }

  return (
    <div
      style={{ background: rank.ringStyle }}
      className={cn(
        "relative rounded-full p-[3.5px] shadow-lg transition-all",
        rank.level === 10 && "rank-aura-ring",
        rank.level >= 8 && rank.level < 10 && "rank-diamond-sparkle"
      )}
    >
      {children}
    </div>
  );
}

/**
 * Prominent XP Progress Bar card for the Home Screen (students only).
 */
export function HomeXpProgressCard({ xpPoints }: { xpPoints: number }) {
  const rank = getRankProgress(xpPoints);

  return (
    <div className="studio-card overflow-hidden p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            style={{ background: rank.current.bannerGradient }}
            className={cn(
              "flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl shadow-md",
              rank.current.animationTier !== "static" && "rank-shimmer"
            )}
          >
            <RankCrestSvg rank={rank.current} size={30} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-black text-slate-900 dark:text-white">
                Seviye {rank.current.level} · {rank.current.name}
              </span>
              <span className="rounded-full bg-[#97D7FF]/35 px-2 py-0.5 text-[10px] font-bold text-[#086288] dark:bg-[#086288] dark:text-[#FFEFC4]">
                %{rank.progressPct}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-[#97D7FF]">
              {rank.next
                ? `Sonraki rütbe ${rank.next.name} için ${formatXp(rank.xpToNext)} XP kaldı`
                : "Maksimum rütbeye ulaştın: Şeref Duvarı · Efsane!"}
            </p>
          </div>
        </div>

        <div className="inline-flex items-center gap-1.5 rounded-2xl bg-[#FFEFC4] px-3.5 py-2 text-sm font-black text-[#086288] ring-1 ring-inset ring-[#E0AE42]/40 dark:bg-[#FFEFC4]/15 dark:text-[#FFEFC4] dark:ring-[#FFEFC4]/30">
          <Sparkles className="h-4 w-4" />
          <span className="tabular-nums">{formatXp(xpPoints)} XP</span>
        </div>
      </div>

      {/* XP Bar */}
      <div className="mt-3.5">
        <div className="h-3 w-full overflow-hidden rounded-full bg-slate-200/80 p-0.5 dark:bg-[#03141E]">
          <div
            className={cn(
              "h-full rounded-full transition-all duration-700",
              rank.current.level === 10 && "rank-holo-bg"
            )}
            style={{
              width: `${Math.max(4, rank.progressPct)}%`,
              background: rank.current.isGradient
                ? "linear-gradient(90deg, #FFD700, #FF2E93, #00E5FF)"
                : rank.current.bannerGradient,
            }}
          />
        </div>
        <div className="mt-1.5 flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-[#97D7FF]/80">
          <span className="tabular-nums">{formatXp(rank.current.minXp)} XP</span>
          <span className="truncate px-2 text-center text-[#086288] dark:text-[#FFEFC4]">
            {rank.current.perk}
          </span>
          <span className="tabular-nums">
            {rank.next ? `${formatXp(rank.next.minXp)} XP` : `${formatXp(xpPoints)} XP`}
          </span>
        </div>
      </div>
    </div>
  );
}

/**
 * Student Puan Sıralaması (Academy Leaderboard) shown cleanly on the Home Screen.
 */
export function HomeLeaderboardCard({
  students,
  currentUserId,
}: {
  students: LeaderboardStudentDTO[];
  currentUserId: string;
}) {
  if (!students || students.length === 0) return null;

  return (
    <div className="studio-card p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Trophy className="h-4 w-4 text-[#086288] dark:text-[#FFEFC4]" />
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
            Akademi Puan Sıralaması
          </h3>
        </div>
        <span className="rounded-full bg-[#FFEFC4] px-2.5 py-0.5 text-[10px] font-extrabold text-[#086288]">
          İlk {Math.min(5, students.length)} Öğrenci
        </span>
      </div>

      <div className="space-y-2">
        {students.slice(0, 5).map((st, idx) => {
          const r = getRankProgress(st.xpPoints).current;
          const isMe = st.id === currentUserId;
          return (
            <div
              key={st.id}
              className={cn(
                "flex items-center justify-between gap-2 rounded-2xl border px-3 py-2",
                isMe
                  ? "border-[#086288] bg-[#FFEFC4]/45 dark:border-[#FFEFC4]/45 dark:bg-[#086288]/55"
                  : "border-[#4D8DBA]/15 bg-[#F4F9FD]/75 dark:border-[#97D7FF]/10 dark:bg-[#03141E]/75"
              )}
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#086288] text-[11px] font-black text-[#FFEFC4]">
                  {idx + 1}
                </span>
                <RankCrestSvg rank={r} size={20} />
                <div className="min-w-0">
                  <p className="truncate text-xs font-extrabold text-slate-900 dark:text-white">
                    {st.name} {isMe ? "(Sen)" : ""}
                  </p>
                  <p className="text-[10px] font-semibold text-[#4D8DBA] dark:text-[#97D7FF]">
                    {r.level}. {r.shortName} · CEFR {st.currentLevel}
                  </p>
                </div>
              </div>
              <span className="tabular-nums shrink-0 text-xs font-black text-[#086288] dark:text-[#FFEFC4]">
                {formatXp(st.xpPoints)} XP
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Automatic 10-Level Rank Roadmap (read-only showcase placed cleanly below profile cards).
 */
export function RankShowcaseGrid({ xpPoints }: { xpPoints: number }) {
  const { current } = getRankProgress(xpPoints);

  return (
    <div className="space-y-4">
      <div>
        <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900 dark:text-white">
          <Trophy className="h-4 w-4 text-[#086288] dark:text-[#FFEFC4]" />
          10 Seviyeli Rütbe Sistemi
        </h2>
        <p className="text-xs text-slate-500 dark:text-[#97D7FF]/80">
          Oyun, Akademi etkinlikleri ve eğitmeninizin verdiği ek puanlarla XP kazandıkça rütbeniz otomatik olarak yükselir.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {RANK_TIERS.map((tier) => {
          const unlocked = xpPoints >= tier.minXp;
          const isCurrent = current.level === tier.level;

          return (
            <div
              key={tier.level}
              className={cn(
                "relative flex flex-col justify-between rounded-2xl border p-3.5 transition",
                isCurrent
                  ? "border-[#086288] bg-[#FFEFC4]/45 ring-2 ring-[#FFEFC4] dark:border-[#FFEFC4]/50 dark:bg-[#086288]/45"
                  : "border-[#4D8DBA]/20 bg-white/80 dark:border-[#97D7FF]/12 dark:bg-[#051F2E]/80",
                !unlocked && "opacity-80"
              )}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <RankCrestSvg
                    rank={tier}
                    size={34}
                    className={tier.animationTier === "animated" ? "rank-diamond-sparkle" : undefined}
                  />
                  {isCurrent ? (
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-[#086288] px-2 py-0.5 text-[10px] font-bold text-[#FFEFC4]">
                      <Check className="h-3 w-3" /> Mevcut
                    </span>
                  ) : unlocked ? (
                    <span className="rounded-full bg-[#97D7FF]/30 px-2 py-0.5 text-[10px] font-bold text-[#086288] dark:text-[#97D7FF]">
                      Açıldı
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-slate-200/70 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      <Lock className="h-2.5 w-2.5" /> {formatXp(tier.minXp)} XP
                    </span>
                  )}
                </div>

                <div className="mt-2.5">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{
                        background: tier.isGradient
                          ? "linear-gradient(125deg, #FFD700, #FF2E93, #00E5FF)"
                          : tier.hex,
                      }}
                    />
                    <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                      {tier.level}. {tier.name}
                    </p>
                  </div>
                  <p className="mt-0.5 text-[10px] font-semibold text-[#4D8DBA] dark:text-[#97D7FF]">
                    {tier.themeLabel}
                  </p>
                  <p className="mt-1.5 text-[11px] leading-snug text-slate-600 dark:text-slate-300">
                    {tier.perk}
                  </p>
                </div>
              </div>

              <div className="mt-3 border-t border-[#4D8DBA]/15 pt-2 dark:border-[#97D7FF]/12">
                <span className="font-mono text-[10px] font-semibold text-slate-500 dark:text-[#97D7FF]/70">
                  {formatXp(tier.minXp)}+ XP · {tier.animationLabel}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
