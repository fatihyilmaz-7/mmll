"use client";

import * as React from "react";
import Link from "next/link";
import {
  BadgeCheck,
  Camera,
  ChevronRight,
  Flame,
  Gamepad2,
  LogOut,
  Settings,
  ShieldCheck,
  Sparkles,
  Target,
  Trophy,
  Users,
} from "lucide-react";
import { Avatar, Badge, Button, Card, useToast } from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import { usePlatformStore } from "@/stores/platform-store";
import { gameStatsFor, isEventVisibleTo } from "@/lib/platform/selectors";
import type { CefrLevel } from "@/types/platform";

const LEVELS: CefrLevel[] = ["A1", "A2", "B1", "B2", "C1", "C2"];

export default function ProfilePage() {
  const { t } = useI18n();
  const { addToast } = useToast();

  const currentUser = usePlatformStore((state) => state.currentUser);
  const events = usePlatformStore((state) => state.events);
  const results = usePlatformStore((state) => state.gameResults);
  const updateProfile = usePlatformStore((state) => state.updateProfile);
  const fileRef = React.useRef<HTMLInputElement | null>(null);

  const [level, setLevel] = React.useState<CefrLevel>(currentUser.targetLevel);
  const [language, setLanguage] = React.useState(currentUser.targetLanguage);
  const [goal, setGoal] = React.useState(currentUser.threeMonthGoal);

  React.useEffect(() => {
    setLevel(currentUser.targetLevel);
    setLanguage(currentUser.targetLanguage);
    setGoal(currentUser.threeMonthGoal);
  }, [currentUser]);

  const stats = gameStatsFor(results, currentUser.id);
  const attendedEvents = events.filter((event) => isEventVisibleTo(currentUser, event));
  const isStaff = currentUser.role === "TEACHER" || currentUser.role === "SUPER_ADMIN";

  const save = () => {
    updateProfile({ targetLevel: level, targetLanguage: language, threeMonthGoal: goal.trim() });
    addToast(t("profile.savedToast"), "success", t("profile.title"));
  };

  const pickAvatar = (file: File | null) => {
    if (!file) return;
    updateProfile({ avatarUrl: URL.createObjectURL(file) });
  };

  const badges = [
    { key: "firstSpeaking", icon: Users, earned: true, tone: "text-emerald-600 dark:text-emerald-400" },
    { key: "streak5", icon: Flame, earned: true, tone: "text-amber-600 dark:text-amber-400" },
    { key: "quizMaster", icon: Trophy, earned: stats.accuracy >= 70, tone: "text-primary-600 dark:text-primary-400" },
    { key: "goalSetter", icon: Target, earned: currentUser.threeMonthGoal.length > 0, tone: "text-indigo-600 dark:text-indigo-400" },
  ];

  return (
    <div className="space-y-4">
      {/* Identity card */}
      <Card className="relative overflow-hidden p-4">
        <div className="absolute inset-x-0 top-0 h-16 bg-gradient-to-r from-primary-600 via-indigo-500 to-emerald-500 opacity-90" />
        <div className="relative flex items-end gap-3 pt-10">
          <div className="relative">
            <Avatar src={currentUser.avatarUrl} fallback={currentUser.name} size="lg" isOnline />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full bg-white text-slate-600 shadow ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-700"
              aria-label={t("profile.changePhoto")}
            >
              <Camera className="h-3 w-3" />
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(event) => pickAvatar(event.target.files?.[0] ?? null)}
            />
          </div>
          <div className="min-w-0 flex-1 pb-0.5">
            <h1 className="truncate text-base font-bold text-slate-900 dark:text-white">{currentUser.name}</h1>
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{currentUser.email}</p>
          </div>
          <Badge variant={currentUser.role === "SUPER_ADMIN" ? "default" : "success"} className="mb-0.5 shrink-0">
            {currentUser.role === "SUPER_ADMIN" ? "SuperAdmin" : currentUser.role === "TEACHER" ? "Öğretmen" : "Öğrenci"}
          </Badge>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2">
          <div className="rounded-xl bg-slate-50 p-2 text-center dark:bg-slate-800/70">
            <p className="text-[9px] uppercase tracking-wide text-slate-500 dark:text-slate-400">{t("profile.streak")}</p>
            <p className="text-sm font-black text-amber-600 dark:text-amber-400">5 🔥</p>
          </div>
          <div className="rounded-xl bg-slate-50 p-2 text-center dark:bg-slate-800/70">
            <p className="text-[9px] uppercase tracking-wide text-slate-500 dark:text-slate-400">{t("profile.accuracy")}</p>
            <p className="text-sm font-black text-primary-600 dark:text-primary-400">{stats.accuracy}%</p>
          </div>
          <div className="rounded-xl bg-slate-50 p-2 text-center dark:bg-slate-800/70">
            <p className="text-[9px] uppercase tracking-wide text-slate-500 dark:text-slate-400">{t("profile.events")}</p>
            <p className="text-sm font-black text-slate-900 dark:text-white">{attendedEvents.length}</p>
          </div>
        </div>
      </Card>

      {/* Goals */}
      <Card className="space-y-3 p-3.5">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
            <Target className="h-4 w-4 text-primary-600 dark:text-primary-400" />
            {t("profile.goals")}
          </h2>
          <Badge variant="outline">{t("profile.firstThreeMonths")}</Badge>
        </div>

        <div>
          <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            {t("profile.targetLanguage")}
          </label>
          <input
            value={language}
            onChange={(event) => setLanguage(event.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>

        <div>
          <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            {t("profile.targetLevel")}
          </label>
          <div className="flex gap-1.5">
            {LEVELS.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setLevel(item)}
                className={`flex-1 rounded-lg border py-1 text-[10px] font-bold transition ${
                  level === item
                    ? "border-primary-500 bg-primary-50 text-primary-700 dark:bg-primary-950 dark:text-primary-300"
                    : "border-slate-200 text-slate-500 dark:border-slate-700 dark:text-slate-400"
                }`}
              >
                {item}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            {t("profile.threeMonthGoal")}
          </label>
          <textarea
            rows={2}
            value={goal}
            onChange={(event) => setGoal(event.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>

        <Button className="w-full" onClick={save}>
          {t("common.save")}
        </Button>
      </Card>

      {/* Badges */}
      <section className="space-y-2">
        <h2 className="px-1 text-sm font-bold text-slate-900 dark:text-white">{t("profile.badges")}</h2>
        <div className="grid grid-cols-2 gap-2">
          {badges.map((badge) => {
            const Icon = badge.icon;
            return (
              <Card
                key={badge.key}
                className={`flex items-center gap-2 p-2.5 ${badge.earned ? "" : "opacity-40"}`}
              >
                <span className={`flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800 ${badge.tone}`}>
                  <Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[10px] font-bold text-slate-800 dark:text-slate-100">
                    {t(`profile.badge.${badge.key}`)}
                  </p>
                  <p className="text-[9px] text-slate-400">{badge.earned ? t("profile.earned") : t("profile.locked")}</p>
                </div>
                {badge.earned ? <BadgeCheck className="ml-auto h-3.5 w-3.5 shrink-0 text-emerald-500" /> : null}
              </Card>
            );
          })}
        </div>
      </section>

      {/* Attended events */}
      <section className="space-y-2">
        <h2 className="px-1 text-sm font-bold text-slate-900 dark:text-white">{t("profile.attendedEvents")}</h2>
        <Card className="divide-y divide-slate-100 p-0 dark:divide-slate-800">
          {attendedEvents.slice(0, 4).map((event) => (
            <div key={event.id} className="flex items-center justify-between gap-2 px-3 py-2">
              <div className="min-w-0">
                <p className="truncate text-[11px] font-semibold text-slate-800 dark:text-slate-100">{event.title}</p>
                <p className="text-[9px] text-slate-400">{event.startTime}</p>
              </div>
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-500" />
            </div>
          ))}
          {attendedEvents.length === 0 ? (
            <p className="px-3 py-4 text-center text-[11px] text-slate-400">{t("profile.noEvents")}</p>
          ) : null}
        </Card>
      </section>

      {/* Quick links */}
      <section className="space-y-1.5">
        <h2 className="px-1 text-sm font-bold text-slate-900 dark:text-white">{t("profile.settings")}</h2>

        <Link href="/settings/sessions" className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2.5 dark:border-slate-800 dark:bg-slate-900">
          <span className="flex items-center gap-2 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
            <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            {t("profile.security")}
          </span>
          <ChevronRight className="h-4 w-4 text-slate-400" />
        </Link>

        <Link href="/auth/mfa" className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2.5 dark:border-slate-800 dark:bg-slate-900">
          <span className="flex items-center gap-2 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
            <Settings className="h-4 w-4 text-slate-500" />
            {t("profile.mfa")}
          </span>
          <ChevronRight className="h-4 w-4 text-slate-400" />
        </Link>

        <Link href="/settings/privacy" className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2.5 dark:border-slate-800 dark:bg-slate-900">
          <span className="flex items-center gap-2 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
            <ShieldCheck className="h-4 w-4 text-indigo-500" />
            KVKK / GDPR Gizlilik & Veri İndirme
          </span>
          <ChevronRight className="h-4 w-4 text-slate-400" />
        </Link>

        <Link href="/feedback" className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2.5 dark:border-slate-800 dark:bg-slate-900">
          <span className="flex items-center gap-2 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
            <Sparkles className="h-4 w-4 text-amber-500" />
            Geri Bildirim Gönder
          </span>
          <ChevronRight className="h-4 w-4 text-slate-400" />
        </Link>

        {isStaff ? (
          <>
            <Link href="/teacher/classes" className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2.5 dark:border-slate-800 dark:bg-slate-900">
              <span className="flex items-center gap-2 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                <Users className="h-4 w-4 text-primary-600 dark:text-primary-400" />
                {t("profile.myClasses")}
              </span>
              <ChevronRight className="h-4 w-4 text-slate-400" />
            </Link>
            <Link href="/games" className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2.5 dark:border-slate-800 dark:bg-slate-900">
              <span className="flex items-center gap-2 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                <Gamepad2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                {t("profile.classMetrics")}
              </span>
              <ChevronRight className="h-4 w-4 text-slate-400" />
            </Link>
          </>
        ) : null}

        {currentUser.role === "SUPER_ADMIN" ? (
          <>
            <Link href="/admin/dashboard" className="flex items-center justify-between rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2.5 dark:border-indigo-900 dark:bg-indigo-950/50">
              <span className="flex items-center gap-2 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
                <ShieldCheck className="h-4 w-4" />
                {t("profile.adminDashboard")}
              </span>
              <ChevronRight className="h-4 w-4 text-indigo-400" />
            </Link>
            <Link href="/admin/users" className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2.5 dark:border-slate-800 dark:bg-slate-900">
              <span className="flex items-center gap-2 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                <Users className="h-4 w-4 text-slate-500" />
                {t("profile.userManagement")}
              </span>
              <ChevronRight className="h-4 w-4 text-slate-400" />
            </Link>
            <Link href="/admin/permissions" className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2.5 dark:border-slate-800 dark:bg-slate-900">
              <span className="flex items-center gap-2 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                <Settings className="h-4 w-4 text-slate-500" />
                {t("profile.permissions")}
              </span>
              <ChevronRight className="h-4 w-4 text-slate-400" />
            </Link>
          </>
        ) : null}

        <Link
          href="/login"
          className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 dark:border-rose-900 dark:bg-rose-950/40"
        >
          <span className="flex items-center gap-2 text-[11px] font-semibold text-rose-700 dark:text-rose-300">
            <LogOut className="h-4 w-4" />
            {t("profile.logout")}
          </span>
          <ChevronRight className="h-4 w-4 text-rose-300" />
        </Link>
      </section>
    </div>
  );
}
