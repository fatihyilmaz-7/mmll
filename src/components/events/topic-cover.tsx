"use client";

import * as React from "react";
import type { EventTopic } from "@/types/platform";

interface TopicCoverProps {
  topic: EventTopic;
  className?: string;
}

/**
 * Default, topic-specific SVG covers for events.
 * Used when the teacher does not upload a custom photo (spec §6, E-SVG).
 */
export function TopicCover({ topic, className }: TopicCoverProps) {
  const reactId = React.useId();
  const uid = reactId.replace(/[^a-zA-Z0-9_-]/g, "");
  const gradientId = `topic-${topic}-${uid}`;

  const gradient = {
    GAME: ["#0F172A", "#0369A1"],
    FILM: ["#2E1065", "#3B0764"],
    SPEAKING_CLUB: ["#064E3B", "#022C22"],
    LESSON: ["#451A03", "#78350F"],
  }[topic];

  return (
    <svg
      viewBox="0 0 200 120"
      preserveAspectRatio="xMidYMid slice"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label={topic}
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="200" y2="120" gradientUnits="userSpaceOnUse">
          <stop stopColor={gradient[0]} />
          <stop offset="1" stopColor={gradient[1]} />
        </linearGradient>
      </defs>
      <rect width="200" height="120" rx="16" fill={`url(#${gradientId})`} />

      {topic === "GAME" && (
        <g>
          <path
            d="M60 45C55 45 42 55 40 75C38 90 48 95 58 90L72 78H128L142 90C152 95 162 90 160 75C158 55 145 45 140 45H60Z"
            fill="#1E293B"
            stroke="#38BDF8"
            strokeWidth="3"
          />
          <rect x="58" y="58" width="6" height="18" rx="2" fill="#38BDF8" />
          <rect x="52" y="64" width="18" height="6" rx="2" fill="#38BDF8" />
          <circle cx="132" cy="62" r="3.5" fill="#F43F5E" />
          <circle cx="142" cy="70" r="3.5" fill="#EAB308" />
          <circle cx="124" cy="72" r="3.5" fill="#10B981" />
          <circle cx="134" cy="80" r="3.5" fill="#6366F1" />
          <rect x="75" y="18" width="50" height="14" rx="7" fill="#0284C7" />
          <text x="100" y="28" fill="#FFFFFF" fontSize="8" fontWeight="700" textAnchor="middle">
            GAME ARENA
          </text>
        </g>
      )}

      {topic === "FILM" && (
        <g>
          <rect x="50" y="35" width="100" height="65" rx="8" fill="#18181B" stroke="#A855F7" strokeWidth="2.5" />
          <path d="M50 35H150V52H50V35Z" fill="#27272A" />
          <path d="M62 35L52 52H64L74 35H62Z" fill="#F4F4F5" />
          <path d="M84 35L74 52H86L96 35H84Z" fill="#F4F4F5" />
          <path d="M106 35L96 52H108L118 35H106Z" fill="#F4F4F5" />
          <path d="M128 35L118 52H130L140 35H128Z" fill="#F4F4F5" />
          <polygon points="94,62 94,86 114,74" fill="#C084FC" />
          <rect x="75" y="14" width="50" height="14" rx="7" fill="#7E22CE" />
          <text x="100" y="24" fill="#FFFFFF" fontSize="8" fontWeight="700" textAnchor="middle">
            CINEMA LAB
          </text>
        </g>
      )}

      {topic === "SPEAKING_CLUB" && (
        <g>
          <rect x="42" y="55" width="4" height="20" rx="2" fill="#34D399" />
          <rect x="52" y="45" width="4" height="40" rx="2" fill="#10B981" />
          <rect x="62" y="35" width="4" height="60" rx="2" fill="#059669" />
          <rect x="90" y="38" width="20" height="34" rx="10" fill="#F0FDF4" stroke="#059669" strokeWidth="2.5" />
          <path d="M82 54C82 66 90 76 100 76C110 76 118 66 118 54" stroke="#F0FDF4" strokeWidth="3" strokeLinecap="round" />
          <line x1="100" y1="76" x2="100" y2="88" stroke="#F0FDF4" strokeWidth="3" />
          <line x1="88" y1="88" x2="112" y2="88" stroke="#F0FDF4" strokeWidth="3" strokeLinecap="round" />
          <rect x="134" y="35" width="4" height="60" rx="2" fill="#059669" />
          <rect x="144" y="45" width="4" height="40" rx="2" fill="#10B981" />
          <rect x="154" y="55" width="4" height="20" rx="2" fill="#34D399" />
          <rect x="65" y="12" width="70" height="14" rx="7" fill="#047857" />
          <text x="100" y="22" fill="#FFFFFF" fontSize="7.5" fontWeight="700" textAnchor="middle">
            SPEAKING CLUB
          </text>
        </g>
      )}

      {topic === "LESSON" && (
        <g>
          <polygon points="100,30 145,43 100,56 55,43" fill="#F59E0B" />
          <rect x="80" y="51" width="40" height="14" rx="3" fill="#D97706" />
          <line x1="135" y1="44" x2="140" y2="63" stroke="#FDE68A" strokeWidth="2" />
          <circle cx="140" cy="65" r="2.5" fill="#FDE68A" />
          <path
            d="M55 76C75 70 95 72 100 78C105 72 125 70 145 76V100C125 94 105 96 100 102C95 96 75 94 55 100V76Z"
            fill="#FEF3C7"
            stroke="#B45309"
            strokeWidth="2"
          />
          <line x1="100" y1="78" x2="100" y2="102" stroke="#B45309" strokeWidth="2" />
          <rect x="75" y="10" width="50" height="14" rx="7" fill="#B45309" />
          <text x="100" y="20" fill="#FFFFFF" fontSize="8" fontWeight="700" textAnchor="middle">
            LIVE CLASS
          </text>
        </g>
      )}
    </svg>
  );
}

export function TopicPill({ topic }: { topic: EventTopic }) {
  const map: Record<EventTopic, { label: string; className: string }> = {
    GAME: { label: "Oyun", className: "bg-sky-50 text-sky-700 dark:bg-sky-950 dark:text-sky-300" },
    FILM: { label: "Film", className: "bg-fuchsia-50 text-fuchsia-700 dark:bg-fuchsia-950 dark:text-fuchsia-300" },
    SPEAKING_CLUB: {
      label: "Speaking Club",
      className: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
    },
    LESSON: { label: "Ders", className: "bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300" },
  };
  const item = map[topic];

  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${item.className}`}>
      {item.label}
    </span>
  );
}
