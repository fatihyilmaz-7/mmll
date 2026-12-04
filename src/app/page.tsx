"use client";

import * as React from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Calendar,
  Flame,
  Gamepad2,
  MessageCircle,
  Mic,
  Radio,
  Sparkles,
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
      <div className="animate-pulse space-y-5">
        <div className="h-52 rounded-[26px] bg-slate-200/60 dark:bg-white/[0.05]" />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="h-44 rounded-[22px] bg-slate-200/60 dark:bg-white/[0.05] md:col-span-2" />
          <div className="h-44 rounded-[22px] bg-slate-200/60 dark:bg-white/[0.05]" />
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-[20px] bg-slate-200/60 dark:bg-white/[0.05]" />
          ))}
        </div>
      </div>
    );
  }

  const { user, speakingRooms, events, myGameResults, recentLogs, vocabulary, completedLessons } =
    data;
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
    <div className="space-y-6">
      {/* 1. COASTAL SPEAKING CLUB STAGE — PRIMARY HERO */}
      <section className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h2 className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-[#086288] dark:text-[#97D7FF]">
            <Mic className="h-4 w-4 text-[#086288] dark:text-[#97D7FF]" />
            {t("home.speakingClubsTitle")}
            <Badge variant="live">{t("home.speakingClubsLive")}</Badge>
          </h2>
          <button
            type="button"
            onClick={() => setSpeakingSheetOpen(true)}
            className="inline-flex items-center gap-1 text-xs font-bold text-[#086288] transition hover:text-[#4D8DBA] dark:text-[#97D7FF]"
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
          className="studio-card studio-card-hover group relative cursor-pointer overflow-hidden border-[#4D8DBA]/35 bg-gradient-to-br from-white via-[#F4FAFE] to-[#FFEFC4]/35 p-5 dark:border-[#97D7FF]/25 dark:from-[#083B54] dark:via-[#052333] dark:to-[#041824]"
        >
          {/* Ambient radial glow inside hero */}
          <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-[#97D7FF]/30 blur-3xl transition group-hover:bg-[#97D7FF]/45 dark:bg-[#4D8DBA]/25" />

          <div className="relative flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#086288] to-[#4D8DBA] text-[#FFEFC4] shadow-glow ring-1 ring-[#97D7FF]/40">
                <Radio className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2.5">
                  <p className="text-base font-black tracking-tight text-slate-900 dark:text-white">
                    En Aktif 3 Speaking Club Odası
                  </p>
                  {/* Animated Audio Equalizer Bars */}
                  <span className="flex h-4 items-end gap-0.5" aria-hidden="true">
                    <span className="h-3.5 w-1 origin-bottom animate-eq-bar rounded-full bg-[#086288] dark:bg-[#97D7FF]" />
                    <span
                      className="h-4 w-1 origin-bottom animate-eq-bar rounded-full bg-[#4D8DBA]"
                      style={{ animationDelay: "0.2s" }}
                    />
                    <span
                      className="h-2.5 w-1 origin-bottom animate-eq-bar rounded-full bg-[#086288] dark:bg-[#FFEFC4]"
                      style={{ animationDelay: "0.45s" }}
                    />
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-[#97D7FF]/85">
                  Meet / Zoom bağlantısı, oda şifresi ve ses lobisi için dokun
                </p>
              </div>
            </div>

            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#086288] px-4 py-2 text-xs font-extrabold text-[#FFEFC4] shadow-glow ring-1 ring-inset ring-[#97D7FF]/30 transition group-hover:scale-[1.03] dark:bg-[#4D8DBA] dark:text-white">
              Lobiye Gir
              <ArrowUpRight className="h-3.5 w-3.5" />
            </span>
          </div>

          {top3Rooms.length === 0 ? (
            <div className="mt-4 rounded-2xl border border-dashed border-[#4D8DBA]/35 bg-[#97D7FF]/10 p-4 text-center text-xs text-slate-600 dark:text-[#B9DCF2]">
              Henüz açık sesli oda yok — lobiye girip ilk konuşma odasını açabilirsiniz.
            </div>
          ) : (
            <div className="relative mt-4 grid grid-cols-1 gap-2.5 md:grid-cols-3">
              {top3Rooms.map((room, index) => (
                <div
                  key={room.id}
                  className="flex items-center justify-between gap-2.5 rounded-2xl border border-[#4D8DBA]/25 bg-white/85 p-3.5 backdrop-blur-md transition group-hover:border-[#086288]/40 dark:border-[#97D7FF]/15 dark:bg-[#03141E]/65"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="tabular-nums flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#FFEFC4] text-xs font-black text-[#086288] ring-1 ring-inset ring-[#E0AE42]/30 dark:bg-[#086288] dark:text-[#FFEFC4] dark:ring-[#97D7FF]/25">
                      #{index + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                        {room.title}
                      </p>
                      <p className="truncate text-[11px] text-slate-500 dark:text-[#97D7FF]/80">
                        {room.teachers[0]?.name || "Eğitmen bekleniyor"} · {room.topic}
                      </p>
                    </div>
                  </div>
                  <span className="tabular-nums flex shrink-0 items-center gap-1 rounded-xl bg-[#97D7FF]/30 px-2 py-1 text-xs font-bold text-[#086288] dark:bg-[#086288]/60 dark:text-[#97D7FF]">
                    <Users className="h-3.5 w-3.5" />
                    {room.activeCount}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 2. ASYMMETRIC BENTO SPOTLIGHT: LEARNER PROFILE & 2D ARCADE SHOWCASE */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="relative overflow-hidden p-5 lg:col-span-2">
          <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-primary-500/15 blur-3xl" />
          <div className="relative flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-extrabold uppercase tracking-widest text-primary-600 dark:text-primary-400">
                {t("home.greeting")}
              </p>
              <h2 className="mt-1 truncate text-2xl font-black tracking-tight text-slate-900 dark:text-white">
                {user.name}
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Hedef Dil:{" "}
                <strong className="text-slate-800 dark:text-slate-200">{user.targetLanguage}</strong>{" "}
                · Seviye Yolculuğu:{" "}
                <strong className="text-primary-600 dark:text-primary-300">
                  {user.currentLevel} → {user.targetLevel}
                </strong>
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="default" className="tabular-nums px-3 py-1 text-xs">
                <Sparkles className="h-3.5 w-3.5" />
                {user.xpPoints} XP
              </Badge>
              <Badge variant="success" className="tabular-nums px-3 py-1 text-xs">
                <Flame className="h-3.5 w-3.5" />
                {user.streakDays} Günlük Seri
              </Badge>
            </div>
          </div>

          <div className="relative mt-4 rounded-2xl border border-[#E0AE42]/30 bg-[#FFEFC4]/60 px-4 py-3 dark:border-[#FFEFC4]/25 dark:bg-[#FFEFC4]/10">
            <p className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-[#086288] dark:text-[#FFEFC4]">
              <Target className="h-3.5 w-3.5" />
              İlk 3 Aylık Hedefin
            </p>
            <p className="mt-1 text-xs font-medium text-slate-800 dark:text-[#F1F8FC]">
              {user.threeMonthGoal || "Profilinden ilk 3 aylık öğrenme hedefini belirleyebilirsin."}
            </p>
          </div>
        </Card>

        {/* Featured 2D Game Arcade Tile */}
        <Link href="/games" className="block">
          <div className="bento-card flex h-full flex-col justify-between overflow-hidden border-[#97D7FF]/30 bg-gradient-to-br from-[#086288] via-[#2677A0] to-[#4D8DBA] p-5 text-white shadow-glow">
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-[#FFEFC4] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#086288]">
                60 FPS 2D Arcade
              </span>
              <Gamepad2 className="h-6 w-6 text-[#FFEFC4]" />
            </div>
            <div className="my-3">
              <h3 className="text-lg font-black tracking-tight">Super Word Quest & Bloklar</h3>
              <p className="mt-1 text-xs text-[#97D7FF]">
                10 interaktif oyun: 2D Mario Platformer, Tetris Blokları, 8×8 Block Blast ve dahası.
              </p>
            </div>
            <div className="flex items-center justify-between border-t border-white/20 pt-3 text-xs font-bold text-[#FFEFC4]">
              <span className="tabular-nums">
                {totalAttempts > 0 ? `%${avgAccuracy} doğruluk · ${totalMinutes} dk` : "Hemen Oyna"}
              </span>
              <span className="inline-flex items-center gap-1">
                Aç <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </div>
          </div>
        </Link>
      </div>

      {/* 3. BENTO NAVIGATION TILES */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Link href="/learn">
          <div className="bento-card flex h-full flex-col justify-between p-4">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#086288] to-[#4D8DBA] text-[#FFEFC4] shadow-sm">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-extrabold text-slate-900 dark:text-white">Akademi & SRS</p>
              <p className="tabular-nums mt-0.5 text-[11px] text-slate-500 dark:text-[#97D7FF]/80">
                {completedLessons.length} modül · {vocabulary.length} kelime
              </p>
            </div>
          </div>
        </Link>

        <Link href="/events">
          <div className="bento-card flex h-full flex-col justify-between p-4">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFEFC4] text-[#086288] ring-1 ring-inset ring-[#E0AE42]/35 dark:bg-[#FFEFC4]/15 dark:text-[#FFEFC4]">
              <Calendar className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-extrabold text-slate-900 dark:text-white">{t("nav.events")}</p>
              <p className="tabular-nums mt-0.5 text-[11px] text-slate-500 dark:text-[#97D7FF]/80">
                {events.length} aktif etkinlik
              </p>
            </div>
          </div>
        </Link>

        <Link href="/contact">
          <div className="bento-card flex h-full flex-col justify-between p-4">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-[#97D7FF]/35 text-[#086288] ring-1 ring-inset ring-[#4D8DBA]/30 dark:bg-[#4D8DBA]/25 dark:text-[#97D7FF]">
              <MessageCircle className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-extrabold text-slate-900 dark:text-white">{t("nav.contact")}</p>
              <p className="tabular-nums mt-0.5 text-[11px] text-slate-500 dark:text-[#97D7FF]/80">
                {data.teachers.length} eğitmen · {data.classes.length + data.groups.length} grup
              </p>
            </div>
          </div>
        </Link>

        <Link href="/profile">
          <div className="bento-card flex h-full flex-col justify-between p-4">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-[#4D8DBA]/20 text-[#086288] ring-1 ring-inset ring-[#4D8DBA]/30 dark:bg-[#086288]/70 dark:text-[#FFEFC4]">
              <Trophy className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-extrabold text-slate-900 dark:text-white">{t("nav.profile")}</p>
              <p className="tabular-nums mt-0.5 text-[11px] text-slate-500 dark:text-[#97D7FF]/80">
                {user.streakDays} gün seri · {totalMinutes} dk
              </p>
            </div>
          </div>
        </Link>
      </div>

      {/* 4. UPCOMING EVENT + SUPABASE LIVE TELEMETRY STREAM */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {nextEvent ? (
          <section className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Sıradaki Etkinliğin
              </h3>
              <Link href="/events" className="text-xs font-bold text-primary-600 hover:underline dark:text-primary-400">
                Tümünü Gör →
              </Link>
            </div>
            <Link href="/events">
              <Card className="studio-card-hover overflow-hidden p-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={nextEvent.coverImageUrl || TOPIC_DEFAULT_SVG[nextEvent.topic]}
                  alt={nextEvent.title}
                  className="h-36 w-full object-cover"
                />
                <div className="space-y-1.5 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="default">{nextEvent.topic}</Badge>
                    <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      {new Date(nextEvent.startsAt).toLocaleString("tr-TR")}
                    </span>
                  </div>
                  <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                    {nextEvent.title}
                  </p>
                  <p className="line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
                    {nextEvent.description}
                  </p>
                </div>
              </Card>
            </Link>
          </section>
        ) : (
          <section className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                CEFR Akademi & Seviye Testi
              </h3>
              <Link href="/learn" className="text-xs font-bold text-primary-600 hover:underline dark:text-primary-400">
                Akademiye Git →
              </Link>
            </div>
            <Link href="/learn">
              <Card className="studio-card-hover flex flex-col justify-between gap-3 p-5">
                <div>
                  <Badge variant="default">A1 → C2 MÜFREDAT</Badge>
                  <h4 className="mt-2.5 text-base font-extrabold text-slate-900 dark:text-white">
                    Seviyeni Belirle & Akıllı Kelime Kartlarıyla Çalış
                  </h4>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                    İnteraktif dilbilgisi dersleri, telaffuz örnekleri, seviye tespit sınavı ve oyun hatalarından beslenen SRS kelime defteri.
                  </p>
                </div>
                <span className="text-xs font-bold text-primary-500 dark:text-primary-400">
                  Hemen Başla →
                </span>
              </Card>
            </Link>
          </section>
        )}

        <section className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
              <Activity className="h-4 w-4 text-[#4D8DBA] dark:text-[#97D7FF]" />
              Canlı Hareket Kayıtların
            </h3>
            <Badge variant="success">Supabase Live</Badge>
          </div>
          <Card className="divide-y divide-slate-200/70 p-0 dark:divide-white/[0.06]">
            {recentLogs.length === 0 ? (
              <p className="p-7 text-center text-xs text-slate-500 dark:text-slate-400">
                Henüz kayıtlı hareket yok. Bir ders veya 2D oyun başlatarak ilk kaydını oluştur!
              </p>
            ) : (
              recentLogs.slice(0, 5).map((log) => (
                <div key={log.id} className="flex items-start justify-between gap-2 px-4 py-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                      {log.details}
                    </p>
                    <p className="font-mono text-[10px] text-slate-400">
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
          variant="outline"
          size="sm"
          onClick={() => setSpeakingSheetOpen(true)}
          className="gap-1.5"
        >
          <Mic className="h-4 w-4" />
          Speaking Club Lobisini Aç
        </Button>
      </div>
    </div>
  );
}
