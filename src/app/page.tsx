"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  Flame,
  Gamepad2,
  MessageCircle,
  Mic,
  Radio,
  Target,
  Trophy,
  Users,
} from "lucide-react";
import { Badge, Button, Card } from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import { usePlatform } from "@/lib/platform/platform-context";

const TOPIC_DEFAULT_SVG: Record<string, string> = {
  GAME: "/assets/event-defaults/game.svg",
  FILM: "/assets/event-defaults/film.svg",
  SPEAKING_CLUB: "/assets/event-defaults/speaking.svg",
  LESSON: "/assets/event-defaults/lesson.svg",
};

export default function HomePage() {
  const { t } = useI18n();
  const { data, loading, setSpeakingSheetOpen } = usePlatform();

  if (loading || !data) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-32 rounded-2xl bg-slate-200 dark:bg-slate-800" />
        <div className="h-56 rounded-2xl bg-slate-200 dark:bg-slate-800" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-slate-200 dark:bg-slate-800" />
          ))}
        </div>
      </div>
    );
  }

  const { user, speakingRooms, events, myGameResults, recentLogs } = data;
  const top3Rooms = speakingRooms.slice(0, 3);
  const nextEvent = events[0];

  const totalAttempts = myGameResults.length;
  const totalMinutes = Math.round(
    myGameResults.reduce((s, r) => s + r.durationSeconds, 0) / 60
  );
  const avgAccuracy =
    totalAttempts > 0
      ? Math.round(myGameResults.reduce((s, r) => s + r.accuracyPct, 0) / totalAttempts)
      : 0;

  return (
    <div className="space-y-5">
      {/* 1. SPEAKING CLUB WIDGET — FIRST THING ON HOME (TOP 3 MOST ACTIVE ROOMS) */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900 dark:text-white">
            <Mic className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            {t("home.speakingClubsTitle")}
            <Badge variant="live">{t("home.speakingClubsLive")}</Badge>
          </h2>
          <button
            type="button"
            onClick={() => setSpeakingSheetOpen(true)}
            className="inline-flex items-center gap-1 text-xs font-semibold text-primary-600 hover:underline dark:text-primary-400"
          >
            {t("home.seeAllClubs")} ({speakingRooms.length})
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div
          role="button"
          tabIndex={0}
          onClick={() => setSpeakingSheetOpen(true)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setSpeakingSheetOpen(true);
            }
          }}
          className="cursor-pointer rounded-3xl border border-emerald-200/90 bg-gradient-to-br from-emerald-50 via-teal-50/70 to-white p-4 shadow-sm transition hover:shadow-md active:scale-[0.995] dark:border-emerald-900/70 dark:from-emerald-950/60 dark:via-slate-900 dark:to-slate-900"
        >
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-sm">
                <Radio className="h-5 w-5 animate-pulse" />
              </span>
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  En Aktif 3 Speaking Club Odası
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Lobiye geçmek ve canlı konuşmaya katılmak için dokun
                </p>
              </div>
            </div>
            <span className="shrink-0 rounded-full bg-emerald-600 px-3 py-1 text-xs font-bold text-white shadow-sm">
              Lobiye Gir
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            {top3Rooms.map((room, index) => (
              <div
                key={room.id}
                className="flex items-center justify-between gap-2 rounded-2xl border border-white/80 bg-white/95 p-3 shadow-sm dark:border-slate-800 dark:bg-slate-900/90"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-xs font-black text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                    #{index + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                      {room.title}
                    </p>
                    <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                      {room.teachers[0]?.name || "Eğitmen bekleniyor"} · {room.topic}
                    </p>
                  </div>
                </div>
                <span className="flex shrink-0 items-center gap-1 rounded-xl bg-emerald-50 px-2 py-1 text-xs font-bold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                  <Users className="h-3.5 w-3.5" />
                  {room.activeCount}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 2. WELCOME BANNER & 3-MONTH GOAL */}
      <Card className="relative overflow-hidden border-primary-100 bg-gradient-to-br from-primary-50/80 via-white to-indigo-50/70 p-4 md:p-5 dark:border-primary-900/60 dark:from-slate-900 dark:via-slate-900 dark:to-indigo-950/60">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wide text-primary-600 dark:text-primary-400">
              {t("home.greeting")} 👋
            </p>
            <h2 className="truncate text-xl font-extrabold text-slate-900 dark:text-white">
              {user.name}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Hedef Dil: <strong className="text-slate-700 dark:text-slate-200">{user.targetLanguage}</strong> · Hedef Seviye:{" "}
              <strong className="text-primary-600 dark:text-primary-400">{user.targetLevel}</strong>
            </p>
          </div>
          <Badge variant="success" className="px-3 py-1 text-xs">
            <Flame className="h-3.5 w-3.5 mr-1" />
            {user.streakDays} Günlük Seri
          </Badge>
        </div>

        <div className="mt-3.5 rounded-2xl border border-amber-200/70 bg-white/85 px-3.5 py-2.5 dark:border-amber-900/60 dark:bg-slate-900/70">
          <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-amber-600 dark:text-amber-400">
            <Target className="h-3.5 w-3.5" />
            İlk 3 Aylık Hedefin
          </p>
          <p className="mt-0.5 text-xs font-medium text-slate-700 dark:text-slate-200">
            {user.threeMonthGoal}
          </p>
        </div>
      </Card>

      {/* 3. QUICK ACTION GRID */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Link href="/events">
          <Card className="h-full p-4 transition hover:border-amber-300 hover:shadow-md">
            <div className="mb-2.5 flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950 dark:text-amber-400">
              <Calendar className="h-5 w-5" />
            </div>
            <p className="text-sm font-bold text-slate-900 dark:text-white">{t("nav.events")}</p>
            <p className="mt-0.5 text-xs text-slate-500">{events.length} aktif etkinlik</p>
          </Card>
        </Link>

        <Link href="/games">
          <Card className="h-full p-4 transition hover:border-primary-300 hover:shadow-md">
            <div className="mb-2.5 flex h-10 w-10 items-center justify-center rounded-xl bg-primary-50 text-primary-600 dark:bg-primary-950 dark:text-primary-400">
              <Gamepad2 className="h-5 w-5" />
            </div>
            <p className="text-sm font-bold text-slate-900 dark:text-white">{t("nav.gameSpace")}</p>
            <p className="mt-0.5 text-xs text-slate-500">
              {totalAttempts > 0 ? `%${avgAccuracy} ort. doğruluk` : "5 interaktif oyun"}
            </p>
          </Card>
        </Link>

        <Link href="/contact">
          <Card className="h-full p-4 transition hover:border-sky-300 hover:shadow-md">
            <div className="mb-2.5 flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-950 dark:text-sky-400">
              <MessageCircle className="h-5 w-5" />
            </div>
            <p className="text-sm font-bold text-slate-900 dark:text-white">{t("nav.contact")}</p>
            <p className="mt-0.5 text-xs text-slate-500">
              {data.teachers.length} eğitmen · {data.classes.length + data.groups.length} grup
            </p>
          </Card>
        </Link>

        <Link href="/profile">
          <Card className="h-full p-4 transition hover:border-rose-300 hover:shadow-md">
            <div className="mb-2.5 flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-950 dark:text-rose-400">
              <Trophy className="h-5 w-5" />
            </div>
            <p className="text-sm font-bold text-slate-900 dark:text-white">{t("nav.profile")}</p>
            <p className="mt-0.5 text-xs text-slate-500">{totalMinutes} dk oyun pratiği</p>
          </Card>
        </Link>
      </div>

      {/* 4. UPCOMING EVENT + RECENT ACTIVITY */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {nextEvent ? (
          <section className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Sıradaki Etkinliğin</h3>
              <Link href="/events" className="text-xs font-semibold text-primary-600 hover:underline">
                Tümünü Gör →
              </Link>
            </div>
            <Link href="/events">
              <Card className="overflow-hidden p-0 transition hover:shadow-md">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={nextEvent.coverImageUrl || TOPIC_DEFAULT_SVG[nextEvent.topic]}
                  alt={nextEvent.title}
                  className="h-32 w-full object-cover"
                />
                <div className="p-3.5 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="outline">{nextEvent.topic}</Badge>
                    <span className="text-[11px] font-medium text-slate-500">
                      {new Date(nextEvent.startsAt).toLocaleString("tr-TR")}
                    </span>
                  </div>
                  <p className="text-sm font-bold text-slate-900 dark:text-white">{nextEvent.title}</p>
                  <p className="line-clamp-2 text-xs text-slate-500">{nextEvent.description}</p>
                </div>
              </Card>
            </Link>
          </section>
        ) : null}

        <section className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Son Hareketlerin</h3>
            <span className="text-[10px] font-semibold uppercase tracking-wide text-emerald-600">
              Veritabanına Kayıtlı
            </span>
          </div>
          <Card className="divide-y divide-slate-100 p-0 dark:divide-slate-800">
            {recentLogs.length === 0 ? (
              <p className="p-6 text-center text-xs text-slate-400">Henüz kayıtlı hareket yok.</p>
            ) : (
              recentLogs.slice(0, 5).map((log) => (
                <div key={log.id} className="flex items-start justify-between gap-2 px-3.5 py-2.5">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-slate-800 dark:text-slate-100">{log.details}</p>
                    <p className="text-[10px] text-slate-400">
                      {new Date(log.created_at).toLocaleString("tr-TR")}
                    </p>
                  </div>
                  <Badge variant="outline" className="shrink-0 text-[9px]">
                    {log.event_type}
                  </Badge>
                </div>
              ))
            )}
          </Card>
        </section>
      </div>

      <div className="flex justify-center pt-1">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setSpeakingSheetOpen(true)}
          className="gap-1.5 text-emerald-700 dark:text-emerald-400"
        >
          <Mic className="h-4 w-4" />
          Speaking Club Lobisini Aç
        </Button>
      </div>
    </div>
  );
}
