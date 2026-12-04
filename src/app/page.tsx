"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  ArrowRight,
  BookOpen,
  Calendar,
  ExternalLink,
  FileText,
  Flame,
  Gamepad2,
  MessageCircle,
  Mic,
  Plus,
  Radio,
  Sparkles,
  Target,
  Users,
  Video,
} from "lucide-react";
import {
  Avatar,
  Badge,
  Button,
  Card,
  PasscodeCopyBox,
  detectMeetingProvider,
} from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import { usePlatform, type EventDTO } from "@/lib/platform/platform-context";
import { formatXp, isExemptFromStudentRank } from "@/lib/ranks";
import { HomeLeaderboardCard, HomeXpProgressCard } from "@/components/profile/rank-system";

const TOPIC_DEFAULT_SVG: Record<string, string> = {
  GAME: "/assets/event-defaults/game.svg",
  FILM: "/assets/event-defaults/film.svg",
  SPEAKING_CLUB: "/assets/event-defaults/speaking.svg",
  LESSON: "/assets/event-defaults/lesson.svg",
};

export default function HomePage() {
  const router = useRouter();
  const { t } = useI18n();
  const {
    data,
    loading,
    isStaff,
    setSpeakingSheetOpen,
    preJoinMicMuted,
    refresh,
  } = usePlatform();

  if (loading || !data) {
    return (
      <div className="mx-auto max-w-[980px] animate-pulse space-y-5">
        <div className="flex gap-4 overflow-hidden py-2">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-16 w-16 shrink-0 rounded-full bg-[#4D8DBA]/20" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,620px)_310px]">
          <div className="space-y-4">
            <div className="h-80 rounded-[22px] bg-[#4D8DBA]/15" />
            <div className="h-48 rounded-[22px] bg-[#4D8DBA]/15" />
          </div>
          <div className="hidden h-72 rounded-[22px] bg-[#4D8DBA]/15 lg:block" />
        </div>
      </div>
    );
  }

  const { user, speakingRooms, events, myGameResults, recentLogs, vocabulary, completedLessons } =
    data;
  const isStaffMember = isExemptFromStudentRank(user.roles);

  const totalAttempts = myGameResults.length;
  const totalMinutes = Math.round(
    myGameResults.reduce((s, r) => s + r.durationSeconds, 0) / 60
  );
  const avgAccuracy =
    totalAttempts > 0
      ? Math.round(myGameResults.reduce((s, r) => s + r.accuracyPct, 0) / totalAttempts)
      : 0;

  const handleJoinEventFromFeed = (event: EventDTO) => {
    if (event.delivery === "GOOGLE_MEET") {
      window.open(event.targetLink, "_blank", "noopener,noreferrer");
    }

    void (async () => {
      await fetch("/api/platform/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "join", eventId: event.id }),
      }).catch(() => null);

      if (event.delivery === "SPEAKING_ROOM") {
        const roomId = event.targetLink.startsWith("room:")
          ? event.targetLink.replace("room:", "")
          : event.targetLink;
        if (roomId) {
          await fetch("/api/platform/speaking", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "join", roomId, isMuted: preJoinMicMuted }),
          }).catch(() => null);
        }
        await refresh();
        setSpeakingSheetOpen(true);
      } else if (event.delivery !== "GOOGLE_MEET") {
        router.push(`/games?play=${encodeURIComponent(event.targetLink)}`);
      } else {
        void refresh();
      }
    })();
  };

  return (
    <div className="mx-auto grid max-w-[980px] grid-cols-1 justify-center gap-8 lg:grid-cols-[minmax(0,620px)_310px]">
      {/* CENTERED INSTAGRAM FEED COLUMN */}
      <div className="min-w-0 space-y-5">
        {/* 1. STORIES TRAY — SPEAKING CLUB LIVE ROOMS */}
        <section aria-label={t("home.speakingClubsTitle")}>
          <div className="studio-card flex items-center gap-4 overflow-x-auto px-4 py-3.5">
            {isStaff ? (
              <button
                type="button"
                onClick={() => setSpeakingSheetOpen(true)}
                className="flex w-16 shrink-0 flex-col items-center gap-1.5 text-center group"
              >
                <span className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-dashed border-[#086288] bg-[#97D7FF]/20 text-[#086288] transition group-hover:scale-105 dark:border-[#97D7FF] dark:bg-[#086288]/40 dark:text-[#FFEFC4]">
                  <Plus className="h-6 w-6" />
                </span>
                <span className="w-full truncate text-[11px] font-semibold text-slate-700 dark:text-[#B9DCF2]">
                  Oda Aç
                </span>
              </button>
            ) : null}

            {speakingRooms.map((room) => (
              <button
                key={room.id}
                type="button"
                onClick={() => setSpeakingSheetOpen(true)}
                className="group relative flex w-16 shrink-0 flex-col items-center gap-1.5 text-center"
              >
                <span className="relative flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-tr from-[#086288] via-[#4D8DBA] to-[#FFEFC4] p-[2.5px] transition group-hover:scale-105">
                  <span className="flex h-full w-full items-center justify-center rounded-full bg-white text-[#086288] dark:bg-[#051F2E] dark:text-[#97D7FF]">
                    {room.meetingUrl ? (
                      <Video className="h-5 w-5" />
                    ) : (
                      <Radio className="h-5 w-5 animate-pulse" />
                    )}
                  </span>
                  <span className="tabular-nums absolute -bottom-1 rounded-full bg-[#086288] px-1.5 py-0.5 text-[9px] font-extrabold text-[#FFEFC4] ring-2 ring-white dark:ring-[#051F2E]">
                    {room.activeCount} kişi
                  </span>
                </span>
                <span className="w-full truncate text-[11px] font-semibold text-slate-800 dark:text-slate-100">
                  {room.title}
                </span>
              </button>
            ))}

            {/* Quick Story Shortcuts */}
            <Link
              href="/games"
              className="group flex w-16 shrink-0 flex-col items-center gap-1.5 text-center"
            >
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-tr from-[#4D8DBA] to-[#97D7FF] p-[2.5px] transition group-hover:scale-105">
                <span className="flex h-full w-full items-center justify-center rounded-full bg-white text-[#086288] dark:bg-[#051F2E] dark:text-[#FFEFC4]">
                  <Gamepad2 className="h-5 w-5" />
                </span>
              </span>
              <span className="w-full truncate text-[11px] font-semibold text-slate-700 dark:text-[#B9DCF2]">
                2D Arcade
              </span>
            </Link>

            <Link
              href="/learn"
              className="group flex w-16 shrink-0 flex-col items-center gap-1.5 text-center"
            >
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-tr from-[#086288] to-[#FFEFC4] p-[2.5px] transition group-hover:scale-105">
                <span className="flex h-full w-full items-center justify-center rounded-full bg-white text-[#086288] dark:bg-[#051F2E] dark:text-[#97D7FF]">
                  <BookOpen className="h-5 w-5" />
                </span>
              </span>
              <span className="w-full truncate text-[11px] font-semibold text-slate-700 dark:text-[#B9DCF2]">
                Akademi
              </span>
            </Link>
          </div>
        </section>

        {/* 2. STUDENT XP BAR & LEADERBOARD (Home Screen only, hidden for Teachers/SuperAdmins) */}
        {!isStaffMember ? (
          <div className="space-y-4">
            <HomeXpProgressCard xpPoints={user.xpPoints} />
            <HomeLeaderboardCard
              students={data.studentLeaderboard || []}
              currentUserId={user.id}
            />
          </div>
        ) : null}

        {/* 3. SPEAKING CLUB LOBBY SUMMARY POST */}
        <Card className="overflow-hidden p-0">
          <div className="flex items-center justify-between px-4 py-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-tr from-[#086288] via-[#4D8DBA] to-[#97D7FF] text-[#FFEFC4]">
                <Mic className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs font-extrabold text-slate-900 dark:text-white">
                  Speaking Club Canlı Odaları
                </p>
                <p className="text-[11px] text-[#4D8DBA] dark:text-[#97D7FF]">
                  Meet / Zoom linki, oda şifresi ve konuşma kartları
                </p>
              </div>
            </div>
            <Badge variant="live">{speakingRooms.length} ODA</Badge>
          </div>

          <div className="border-y border-[#4D8DBA]/15 bg-[#F4F9FD]/60 px-4 py-3 dark:border-[#97D7FF]/10 dark:bg-[#03141E]/55">
            {speakingRooms.length === 0 ? (
              <p className="py-3 text-center text-xs text-slate-500 dark:text-[#B9DCF2]">
                Henüz açık Speaking Club odası yok — lobiye girerek hemen başlatabilirsin.
              </p>
            ) : (
              <div className="space-y-2">
                {speakingRooms.slice(0, 3).map((room) => (
                  <div
                    key={room.id}
                    onClick={() => setSpeakingSheetOpen(true)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") setSpeakingSheetOpen(true);
                    }}
                    className="flex cursor-pointer items-center justify-between gap-2.5 rounded-2xl border border-[#4D8DBA]/25 bg-white px-3.5 py-2.5 transition hover:border-[#086288] dark:border-[#97D7FF]/15 dark:bg-[#072B40]"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-xs font-bold text-slate-900 dark:text-white">
                          {room.title}
                        </span>
                        <span className="rounded-full bg-[#FFEFC4] px-2 py-0.5 text-[10px] font-bold text-[#086288]">
                          {room.level}
                        </span>
                      </div>
                      <p className="truncate text-[11px] text-slate-500 dark:text-[#B9DCF2]">
                        {room.topic}
                      </p>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-[#086288] dark:text-[#97D7FF]">
                      <Users className="h-3.5 w-3.5" />
                      {room.activeCount}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between px-4 py-3">
            <button
              type="button"
              onClick={() => setSpeakingSheetOpen(true)}
              className="text-xs font-extrabold text-[#086288] hover:underline dark:text-[#97D7FF]"
            >
              Tüm Odaları Gör & Bağlan →
            </button>
            <Button size="sm" onClick={() => setSpeakingSheetOpen(true)}>
              Lobiye Gir
            </Button>
          </div>
        </Card>

        {/* 3. INSTAGRAM FEED POSTS — EVENTS & LIVE LESSONS */}
        {events.length === 0 ? (
          <Card className="p-6 text-center">
            <Calendar className="mx-auto h-8 w-8 text-[#4D8DBA]" />
            <p className="mt-2 text-sm font-bold text-slate-900 dark:text-white">
              Planlanmış Etkinlik Bulunmuyor
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-[#B9DCF2]">
              Akademi ve 2D Oyun Alanı üzerinden pratik yapmaya devam edebilirsin.
            </p>
            <div className="mt-4 flex justify-center gap-2">
              <Link href="/learn">
                <Button size="sm">Akademiye Git</Button>
              </Link>
              <Link href="/events">
                <Button size="sm" variant="outline">
                  Etkinlikler
                </Button>
              </Link>
            </div>
          </Card>
        ) : (
          events.slice(0, 6).map((evt) => (
            <Card key={evt.id} className="overflow-hidden p-0">
              {/* Post Header */}
              <div className="flex items-center justify-between gap-2 px-4 py-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <Avatar fallback={evt.creatorName} size="sm" isOnline />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-extrabold text-slate-900 dark:text-white">
                      {evt.creatorName}
                    </p>
                    <p className="truncate text-[10px] text-slate-500 dark:text-[#97D7FF]/80">
                      {new Date(evt.startsAt).toLocaleString("tr-TR")}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <Badge variant={evt.status === "live" ? "live" : "default"}>
                    {evt.status === "live" ? "CANLI" : evt.topic}
                  </Badge>
                </div>
              </div>

              {/* Post Media */}
              <div className="relative bg-[#041D2B]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={evt.coverImageUrl || TOPIC_DEFAULT_SVG[evt.topic]}
                  alt={evt.title}
                  className="aspect-[16/9] w-full object-cover"
                />
                <span className="absolute bottom-3 left-3 rounded-full bg-[#FFEFC4] px-3 py-1 text-[10px] font-extrabold text-[#086288] shadow">
                  {evt.delivery === "GOOGLE_MEET"
                    ? detectMeetingProvider(evt.targetLink)
                    : evt.delivery === "SPEAKING_ROOM"
                      ? "Speaking Club"
                      : "2D Arcade"}
                </span>
              </div>

              {/* Post Actions & Optional Copyable Passcode */}
              <div className="space-y-3 p-4">
                <div className="flex items-center justify-between gap-2">
                  <Button
                    size="sm"
                    onClick={() => handleJoinEventFromFeed(evt)}
                    className="gap-1.5"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    {evt.delivery === "GOOGLE_MEET"
                      ? `${detectMeetingProvider(evt.targetLink)} ile Katıl`
                      : "Etkinliğe Gir"}
                  </Button>
                  <span className="text-xs font-semibold text-slate-500 dark:text-[#97D7FF]">
                    {evt.participantCount} katılımcı
                  </span>
                </div>

                {evt.delivery === "GOOGLE_MEET" && evt.meetingPasscode ? (
                  <PasscodeCopyBox
                    passcode={evt.meetingPasscode}
                    label="Ders şifresi / katılım kodu"
                  />
                ) : null}

                <div>
                  <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                    {evt.title}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-[#B9DCF2]">
                    {evt.description}
                  </p>
                </div>

                {evt.homework ? (
                  <Link
                    href="/events"
                    className="flex items-center justify-between rounded-xl border border-[#4D8DBA]/25 bg-[#FFEFC4]/55 px-3 py-2 text-xs font-semibold text-[#086288] dark:border-[#FFEFC4]/20 dark:bg-[#FFEFC4]/12 dark:text-[#FFEFC4]"
                  >
                    <span className="inline-flex items-center gap-1.5 truncate">
                      <FileText className="h-3.5 w-3.5 shrink-0" />
                      Ödev: {evt.homework.title}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                  </Link>
                ) : null}
              </div>
            </Card>
          ))
        )}

        {/* 4. ARCADE SPOTLIGHT CARD */}
        <Link href="/games" className="block">
          <div className="bento-card flex items-center justify-between gap-4 bg-gradient-to-r from-[#086288] via-[#2677A0] to-[#4D8DBA] p-5 text-white shadow-glow">
            <div>
              <span className="rounded-full bg-[#FFEFC4] px-2.5 py-0.5 text-[10px] font-extrabold text-[#086288]">
                16 İnteraktif & 2D Oyun · Zeka & Arcade
              </span>
              <h3 className="mt-2 text-lg font-black tracking-tight">
                Game Space — 2D Arcade & Bloklar
              </h3>
              <p className="mt-0.5 text-xs text-[#97D7FF]">
                {totalAttempts > 0
                  ? `%${avgAccuracy} doğruluk · ${totalMinutes} dk pratik süresi`
                  : "Super Word Quest, Tetris ve Block Blast ile hatalarını sıfırla."}
              </p>
            </div>
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#FFEFC4] text-[#086288]">
              <Gamepad2 className="h-6 w-6" />
            </div>
          </div>
        </Link>
      </div>

      {/* RIGHT INSTAGRAM ACCOUNT & CONTEXT SIDEBAR (DESKTOP) */}
      <aside className="hidden space-y-5 lg:block">
        {/* Account Switcher Summary Card */}
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <Avatar src={user.avatarUrl || undefined} fallback={user.name} size="md" isOnline />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-extrabold text-slate-900 dark:text-white">
                {user.name}
              </p>
              <p className="truncate text-xs text-[#4D8DBA] dark:text-[#97D7FF]">
                {isStaffMember
                  ? `${user.roles.includes("SUPER_ADMIN") ? "SuperAdmin" : "Öğretmen"} · ${user.targetLanguage}`
                  : `${user.currentLevel} → ${user.targetLevel} · ${user.targetLanguage}`}
              </p>
            </div>
            <Link
              href="/profile"
              className="text-xs font-extrabold text-[#086288] hover:underline dark:text-[#97D7FF]"
            >
              Profil
            </Link>
          </div>

          {!isStaffMember ? (
            <div className="mt-3 grid grid-cols-2 gap-2">
              <div className="rounded-xl bg-[#FFEFC4]/70 px-3 py-2 dark:bg-[#FFEFC4]/15">
                <p className="text-[10px] font-bold uppercase text-[#086288] dark:text-[#FFEFC4]">
                  XP Puanı
                </p>
                <p className="tabular-nums flex items-center gap-1 text-base font-black text-[#086288] dark:text-[#FFEFC4]">
                  <Sparkles className="h-4 w-4" />
                  {formatXp(user.xpPoints)}
                </p>
              </div>
              <div className="rounded-xl bg-[#97D7FF]/25 px-3 py-2 dark:bg-[#086288]/55">
                <p className="text-[10px] font-bold uppercase text-[#086288] dark:text-[#97D7FF]">
                  Seri
                </p>
                <p className="tabular-nums flex items-center gap-1 text-base font-black text-[#086288] dark:text-white">
                  <Flame className="h-4 w-4 text-amber-500" />
                  {user.streakDays} gün
                </p>
              </div>
            </div>
          ) : (
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Link
                href={user.roles.includes("SUPER_ADMIN") ? "/admin/dashboard" : "/teacher/dashboard"}
                className="rounded-xl bg-[#086288] px-3 py-2 text-white transition hover:bg-[#064D6B]"
              >
                <p className="text-[10px] font-bold uppercase text-[#97D7FF]">Kadro Paneli</p>
                <p className="mt-0.5 text-xs font-extrabold text-[#FFEFC4]">
                  {user.roles.includes("SUPER_ADMIN") ? "Yönetim & Rol →" : "Öğrenci XP Ver →"}
                </p>
              </Link>
              <div className="rounded-xl bg-[#97D7FF]/25 px-3 py-2 dark:bg-[#086288]/55">
                <p className="text-[10px] font-bold uppercase text-[#086288] dark:text-[#97D7FF]">
                  Öğrenci
                </p>
                <p className="tabular-nums flex items-center gap-1 text-base font-black text-[#086288] dark:text-white">
                  <Users className="h-4 w-4 text-[#086288] dark:text-[#97D7FF]" />
                  {data.visibleStudents.length} kişi
                </p>
              </div>
            </div>
          )}

          <div className="mt-3 rounded-xl border border-[#4D8DBA]/20 bg-[#F4F9FD] p-3 text-xs dark:border-[#97D7FF]/12 dark:bg-[#03141E]">
            <p className="flex items-center gap-1 text-[10px] font-bold uppercase text-[#086288] dark:text-[#FFEFC4]">
              <Target className="h-3.5 w-3.5" /> 3 Aylık Hedef
            </p>
            <p className="mt-1 line-clamp-2 text-slate-700 dark:text-[#B9DCF2]">
              {user.threeMonthGoal || "Profilinden 3 aylık hedefini belirleyebilirsin."}
            </p>
          </div>
        </Card>

        {/* Suggested Quick Navigation */}
        <Card className="p-4">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-xs font-bold text-slate-500 dark:text-[#97D7FF]">Hızlı Erişim</p>
            <Link
              href="/learn"
              className="text-[11px] font-bold text-[#086288] hover:underline dark:text-[#FFEFC4]"
            >
              Akademi ({completedLessons.length})
            </Link>
          </div>
          <div className="space-y-2.5 text-xs">
            <Link
              href="/contact"
              className="flex items-center justify-between rounded-xl px-2 py-1.5 hover:bg-[#97D7FF]/20 dark:hover:bg-[#086288]/40"
            >
              <span className="inline-flex items-center gap-2 font-semibold text-slate-800 dark:text-white">
                <MessageCircle className="h-4 w-4 text-[#086288] dark:text-[#97D7FF]" />
                Doğrudan Mesajlar
              </span>
              <span className="text-[11px] font-bold text-[#4D8DBA]">Aç →</span>
            </Link>
            <Link
              href="/events"
              className="flex items-center justify-between rounded-xl px-2 py-1.5 hover:bg-[#97D7FF]/20 dark:hover:bg-[#086288]/40"
            >
              <span className="inline-flex items-center gap-2 font-semibold text-slate-800 dark:text-white">
                <Calendar className="h-4 w-4 text-[#4D8DBA]" />
                Tüm Etkinlikler
              </span>
              <span className="text-[11px] font-bold text-[#4D8DBA]">{events.length}</span>
            </Link>
            <Link
              href="/learn"
              className="flex items-center justify-between rounded-xl px-2 py-1.5 hover:bg-[#97D7FF]/20 dark:hover:bg-[#086288]/40"
            >
              <span className="inline-flex items-center gap-2 font-semibold text-slate-800 dark:text-white">
                <BookOpen className="h-4 w-4 text-[#086288] dark:text-[#FFEFC4]" />
                SRS Kelime Kartları
              </span>
              <span className="text-[11px] font-bold text-[#4D8DBA]">{vocabulary.length}</span>
            </Link>
          </div>
        </Card>

        {/* Live Telemetry Summary */}
        <Card className="p-4">
          <div className="mb-2.5 flex items-center justify-between">
            <p className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-white">
              <Activity className="h-3.5 w-3.5 text-[#4D8DBA] dark:text-[#97D7FF]" />
              Son Hareketler
            </p>
            <Badge variant="success">Live</Badge>
          </div>
          {recentLogs.length === 0 ? (
            <p className="text-[11px] text-slate-400">Henüz kayıtlı hareket yok.</p>
          ) : (
            <div className="space-y-2">
              {recentLogs.slice(0, 4).map((log) => (
                <div key={log.id} className="border-b border-[#4D8DBA]/12 pb-2 last:border-none last:pb-0 dark:border-[#97D7FF]/10">
                  <p className="line-clamp-1 text-[11px] font-semibold text-slate-800 dark:text-slate-100">
                    {log.details}
                  </p>
                  <p className="font-mono text-[9px] text-slate-400">
                    {new Date(log.created_at).toLocaleTimeString("tr-TR", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </aside>
    </div>
  );
}
