"use client";

import * as React from "react";
import Link from "next/link";
import { Globe, Moon, Sun, LogOut, Radio, Sparkles } from "lucide-react";
import { useTheme } from "./theme-provider";
import { Avatar, Badge } from "@/components/ui";
import { NotificationBell } from "@/components/notifications/notification-bell";
import { useI18n } from "@/lib/i18n";
import { useLocale } from "@/lib/locale-context";
import { usePlatform } from "@/lib/platform/platform-context";

export function AppHeader() {
  const { resolvedTheme, toggleTheme } = useTheme();
  const { t } = useI18n();
  const { locale, toggleLocale } = useLocale();
  const { data, isSuperAdmin, isTeacher, logout, setSpeakingSheetOpen } = usePlatform();

  const user = data?.user;
  const activeRoomsCount = data?.speakingRooms.length ?? 0;

  return (
    <header className="glass-panel sticky top-0 z-30 flex items-center justify-between gap-3 border-b px-4 py-2.5 md:top-3 md:mx-4 md:rounded-2xl md:border md:shadow-glass">
      {/* Mobile Brand */}
      <Link href="/" className="flex min-w-0 items-center gap-2.5 md:hidden">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-tr from-primary-600 via-brand-500 to-violet-500 text-sm font-black text-white shadow-glow">
          LR
        </div>
        <div className="min-w-0">
          <h1 className="truncate text-sm font-extrabold leading-tight text-slate-900 dark:text-white">
            {t("common.appName")}
          </h1>
          <p className="truncate text-[10px] leading-none text-slate-500 dark:text-slate-400">
            Studio Academy
          </p>
        </div>
      </Link>

      {/* Desktop Live Status Pill & Role Context */}
      <div className="hidden items-center gap-2.5 md:flex">
        <button
          type="button"
          onClick={() => setSpeakingSheetOpen(true)}
          className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1.5 text-xs font-bold text-emerald-700 transition hover:bg-emerald-500/20 dark:text-emerald-300"
        >
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
          </span>
          <Radio className="h-3.5 w-3.5" />
          <span>Speaking Club ({activeRoomsCount} oda)</span>
        </button>

        {user ? (
          <>
            <Badge variant={isSuperAdmin ? "default" : isTeacher ? "warning" : "success"}>
              {isSuperAdmin && isTeacher
                ? "SuperAdmin · Öğretmen"
                : isSuperAdmin
                  ? "SuperAdmin"
                  : isTeacher
                    ? "Öğretmen"
                    : `Öğrenci · ${user.currentLevel} → ${user.targetLevel}`}
            </Badge>
            <span className="tabular-nums inline-flex items-center gap-1 rounded-full bg-amber-500/12 px-2.5 py-1 text-[11px] font-bold text-amber-700 ring-1 ring-inset ring-amber-500/25 dark:text-amber-300">
              <Sparkles className="h-3 w-3" />
              {user.xpPoints} XP
            </span>
          </>
        ) : null}
      </div>

      {/* Right Action Cluster */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={toggleLocale}
          className="flex h-8 items-center gap-1 rounded-xl px-2.5 text-[11px] font-bold text-slate-700 transition-colors hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-white/[0.08]"
          title={t("header.changeLanguage")}
        >
          <Globe className="h-3.5 w-3.5" />
          <span>{locale.toUpperCase()}</span>
        </button>

        <button
          type="button"
          onClick={toggleTheme}
          className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-700 transition-colors hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-white/[0.08]"
          title={t("header.changeTheme")}
        >
          {resolvedTheme === "dark" ? <Sun className="h-4 w-4 text-amber-300" /> : <Moon className="h-4 w-4" />}
        </button>

        <NotificationBell />

        {user ? (
          <>
            <Link
              href="/profile"
              className="flex items-center gap-2 rounded-xl py-1 pl-1 pr-2 transition hover:bg-slate-200/70 dark:hover:bg-white/[0.08]"
              aria-label={t("profile.title")}
            >
              <Avatar src={user.avatarUrl || undefined} fallback={user.name} size="sm" isOnline />
              <span className="hidden max-w-[140px] truncate text-xs font-bold text-slate-800 dark:text-slate-100 lg:inline">
                {user.name}
              </span>
            </Link>
            <button
              type="button"
              onClick={() => void logout()}
              className="hidden h-8 w-8 items-center justify-center rounded-xl text-slate-500 transition hover:bg-rose-500/15 hover:text-rose-500 md:flex"
              title="Çıkış Yap"
              aria-label="Çıkış Yap"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </>
        ) : null}
      </div>
    </header>
  );
}
