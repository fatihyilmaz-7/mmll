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
import { TopicCover, TopicPill } from "@/components/events/topic-cover";
import { useI18n } from "@/lib/i18n";
import { usePlatformStore } from "@/stores/platform-store";
import { gameStatsFor, isEventVisibleTo, topSpeakingRooms } from "@/lib/platform/selectors";

export default function HomePage() {
  const { t } = useI18n();
  const currentUser = usePlatformStore((state) => state.currentUser);
  const users = usePlatformStore((state) => state.users);
  const rooms = usePlatformStore((state) => state.speakingRooms);
  const events = usePlatformStore((state) => state.events);
  const results = usePlatformStore((state) => state.gameResults);
  const logs = usePlatformStore((state) => state.activityLogs);
  const openLobby = usePlatformStore((state) => state.setSpeakingSheetOpen);

  const topRooms = topSpeakingRooms(rooms);
  const visibleEvents = events.filter((event) => isEventVisibleTo(currentUser, event));
  const nextEvent = visibleEvents[0];
  const stats = gameStatsFor(results, currentUser.id);
  const myLogs = logs.filter((log) => log.userId === currentUser.id).slice(0, 3);

  return (
    <div className="space-y-4 animate-in fade-in-50 duration-300">
      {/* Greeting + goal */}
      <Card className="relative overflow-hidden border-primary-100 bg-gradient-to-br from-primary-50 via-white to-indigo-50 dark:border-primary-900 dark:from-slate-900 dark:via-slate-900 dark:to-indigo-950 p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-primary-600 dark:text-primary-300">
              {t("home.greeting")} 👋
            </p>
            <h2 className="truncate text-lg font-bold text-slate-900 dark:text-white">{currentUser.name}</h2>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              {t("home.targetLevel")}: <span className="font-semibold text-slate-700 dark:text-slate-200">{currentUser.targetLevel}</span>
            </p>
          </div>
          <Badge variant="success" className="shrink-0">
            <Flame className="h-3 w-3" />
            {t("home.streakDays", { days: 5 })}
          </Badge>
        </div>

        <div className="mt-3 rounded-xl border border-amber-100 bg-white/80 px-3 py-2 dark:border-amber-900 dark:bg-slate-900/70">
          <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-amber-600 dark:text-amber-400">
            <Target className="h-3 w-3" />
            {t("profile.threeMonthGoal")}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-300">{currentUser.threeMonthGoal}</p>
        </div>
      </Card>

      {/* Speaking Club widget — first thing on Home, top 3 rooms */}
      <section className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
            <Mic className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            {t("home.speakingClubsTitle")}
            <Badge variant="live">{t("home.speakingClubsLive")}</Badge>
          </h3>
          <button
            type="button"
            onClick={() => openLobby(true)}
            className="flex items-center gap-0.5 text-[11px] font-semibold text-primary-600 dark:text-primary-400"
          >
            {t("home.seeAllClubs")}
            <ArrowRight className="h-3 w-3" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => openLobby(true)}
          className="w-full rounded-2xl border border-emerald-200 bg-gradient-to-r from-emerald-50 to-teal-50 p-3 text-left shadow-sm transition active:scale-[0.99] dark:border-emerald-900 dark:from-emerald-950/60 dark:to-slate-900"
        >
          <div className="mb-2 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500 text-white">
                <Radio className="h-4 w-4" />
              </span>
              <div>
                <p className="text-xs font-bold text-slate-900 dark:text-white">{t("home.topRooms")}</p>
                <p className="text-[10px] text-slate-500 dark:text-slate-400">{t("home.tapToLobby")}</p>
              </div>
            </div>
            <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">
              {t("home.enterLobby")}
            </span>
          </div>

          <div className="space-y-1.5">
            {topRooms.map((room, index) => {
              const teacher = users.find((user) => user.id === room.teacherIds[0]);
              return (
                <div
                  key={room.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-white/70 bg-white/90 px-2.5 py-2 dark:border-slate-800 dark:bg-slate-900/90"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                      {index + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[11px] font-bold text-slate-800 dark:text-slate-100">{room.title}</p>
                      <p className="truncate text-[10px] text-slate-500 dark:text-slate-400">
                        {teacher ? teacher.name : t("speaking.noTeacher")} · {room.topic}
                      </p>
                    </div>
                  </div>
                  <span className="flex shrink-0 items-center gap-1 rounded-lg bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                    <Users className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                    {room.activeUsersCount}
                  </span>
                </div>
              );
            })}
          </div>
        </button>
      </section>

      {/* Quick actions */}
      <div className="grid grid-cols-2 gap-2.5">
        <Link href="/events" className="group">
          <Card className="h-full p-3.5 transition active:scale-[0.99]">
            <div className="mb-2 flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950 dark:text-amber-400">
              <Calendar className="h-4 w-4" />
            </div>
            <p className="text-xs font-bold text-slate-900 dark:text-white">{t("nav.events")}</p>
            <p className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">{t("home.eventsHint")}</p>
            <p className="mt-1.5 text-[10px] font-semibold text-amber-600 dark:text-amber-400">
              {t("home.eventCount", { count: visibleEvents.length })} →
            </p>
          </Card>
        </Link>

        <Link href="/games" className="group">
          <Card className="h-full p-3.5 transition active:scale-[0.99]">
            <div className="mb-2 flex h-8 w-8 items-center justify-center rounded-xl bg-primary-50 text-primary-600 dark:bg-primary-950 dark:text-primary-300">
              <Gamepad2 className="h-4 w-4" />
            </div>
            <p className="text-xs font-bold text-slate-900 dark:text-white">{t("nav.gameSpace")}</p>
            <p className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">{t("home.gamesHint")}</p>
            <p className="mt-1.5 text-[10px] font-semibold text-primary-600 dark:text-primary-400">
              {stats.attempts > 0 ? t("home.accuracy", { value: stats.accuracy }) : t("home.startNow")} →
            </p>
          </Card>
        </Link>

        <Link href="/contact" className="group">
          <Card className="h-full p-3.5 transition active:scale-[0.99]">
            <div className="mb-2 flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-950 dark:text-sky-400">
              <MessageCircle className="h-4 w-4" />
            </div>
            <p className="text-xs font-bold text-slate-900 dark:text-white">{t("nav.contact")}</p>
            <p className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">{t("home.contactHint")}</p>
            <p className="mt-1.5 text-[10px] font-semibold text-sky-600 dark:text-sky-400">
              {t("home.messageTeachers")} →
            </p>
          </Card>
        </Link>

        <Link href="/profile" className="group">
          <Card className="h-full p-3.5 transition active:scale-[0.99]">
            <div className="mb-2 flex h-8 w-8 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-950 dark:text-rose-400">
              <Trophy className="h-4 w-4" />
            </div>
            <p className="text-xs font-bold text-slate-900 dark:text-white">{t("nav.profile")}</p>
            <p className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">{t("home.profileHint")}</p>
            <p className="mt-1.5 text-[10px] font-semibold text-rose-600 dark:text-rose-400">
              {t("home.viewProgress")} →
            </p>
          </Card>
        </Link>
      </div>

      {/* Next event */}
      {nextEvent ? (
        <section className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">{t("home.upcomingEvent")}</h3>
            <Link href="/events" className="text-[11px] font-semibold text-primary-600 dark:text-primary-400">
              {t("common.open")} →
            </Link>
          </div>
          <Link href="/events">
            <Card className="overflow-hidden p-0">
              <div className="relative h-24 w-full">
                {nextEvent.coverImage ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={nextEvent.coverImage} alt={nextEvent.title} className="h-full w-full object-cover" />
                ) : (
                  <TopicCover topic={nextEvent.topic} className="h-full w-full" />
                )}
                <span className="absolute right-2 top-2 rounded-full bg-slate-900/80 px-2 py-0.5 text-[10px] font-semibold text-white">
                  {nextEvent.startTime}
                </span>
              </div>
              <div className="p-3">
                <div className="flex items-center gap-1.5">
                  <TopicPill topic={nextEvent.topic} />
                  <span className="text-[10px] text-slate-500 dark:text-slate-400">
                    {t("home.byTeacher", {
                      name: users.find((user) => user.id === nextEvent.createdBy)?.name ?? "—",
                    })}
                  </span>
                </div>
                <p className="mt-1 truncate text-xs font-bold text-slate-900 dark:text-white">{nextEvent.title}</p>
                <p className="truncate text-[10px] text-slate-500 dark:text-slate-400">{nextEvent.description}</p>
              </div>
            </Card>
          </Link>
        </section>
      ) : null}

      {/* Daily goal + recent activity */}
      <Card className="p-3.5">
        <div className="mb-1.5 flex items-center justify-between">
          <p className="flex items-center gap-1 text-[11px] font-bold text-slate-700 dark:text-slate-200">
            <Target className="h-3.5 w-3.5 text-primary-600 dark:text-primary-400" />
            {t("home.dailyGoal")}
          </p>
          <span className="text-[11px] font-bold text-primary-600 dark:text-primary-400">60%</span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
          <div className="h-full w-[60%] rounded-full bg-primary-600" />
        </div>
        <p className="mt-1.5 text-[10px] text-slate-500 dark:text-slate-400">
          {t("home.dailyGoalHint", { minutes: stats.totalMinutes })}
        </p>
      </Card>

      <section className="space-y-1.5">
        <h3 className="px-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          {t("home.recentActivity")}
        </h3>
        {myLogs.length > 0 ? (
          myLogs.map((log) => (
            <div
              key={log.id}
              className="flex items-start justify-between gap-2 rounded-xl border border-slate-200/70 bg-white px-2.5 py-2 dark:border-slate-800 dark:bg-slate-900"
            >
              <p className="line-clamp-2 text-[11px] text-slate-600 dark:text-slate-300">{log.details}</p>
              <span className="shrink-0 font-mono text-[9px] text-emerald-600 dark:text-emerald-400">
                {t("home.recorded")}
              </span>
            </div>
          ))
        ) : (
          <p className="rounded-xl border border-dashed border-slate-200 px-3 py-4 text-center text-[11px] text-slate-400 dark:border-slate-800">
            {t("home.noActivity")}
          </p>
        )}
      </section>

      <div className="flex justify-center pt-1">
        <Button variant="ghost" size="sm" onClick={() => openLobby(true)} className="gap-1 text-emerald-700 dark:text-emerald-400">
          <Mic className="h-3.5 w-3.5" />
          {t("home.joinSpeakingNow")}
        </Button>
      </div>
    </div>
  );
}
