"use client";

import * as React from "react";
import Link from "next/link";
import { Globe, Moon, Sun, LogOut, Radio } from "lucide-react";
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
    <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-slate-200/80 bg-white/90 px-4 py-2.5 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-900/90">
      {/* Mobile Brand / Desktop Page Context */}
      <Link href="/" className="flex items-center gap-2.5 min-w-0 md:hidden">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-tr from-primary-600 to-indigo-500 text-sm font-black text-white shadow-sm">
          LR
        </div>
        <div className="min-w-0">
          <h1 className="truncate text-sm font-bold leading-tight text-slate-900 dark:text-white">
            {t("common.appName")}
          </h1>
          <p className="truncate text-[10px] leading-none text-slate-500 dark:text-slate-400">
            {t("common.appTagline")}
          </p>
        </div>
      </Link>

      {/* Desktop Live Status Pill */}
      <div className="hidden md:flex items-center gap-2.5">
        <button
          type="button"
          onClick={() => setSpeakingSheetOpen(true)}
          className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50/80 px-3 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300"
        >
          <Radio className="h-3.5 w-3.5 animate-pulse" />
          Speaking Club Canlı ({activeRoomsCount} oda)
        </button>
        {user ? (
          <Badge variant={isSuperAdmin ? "default" : isTeacher ? "warning" : "success"}>
            {isSuperAdmin && isTeacher
              ? "SuperAdmin · Öğretmen"
              : isSuperAdmin
                ? "SuperAdmin"
                : isTeacher
                  ? "Öğretmen"
                  : `Öğrenci · ${user.targetLevel}`}
          </Badge>
        ) : null}
      </div>

      {/* Right Action Cluster */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={toggleLocale}
          className="flex h-8 items-center gap-1 rounded-lg px-2 text-[11px] font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          title={t("header.changeLanguage")}
        >
          <Globe className="h-3.5 w-3.5" />
          <span>{locale.toUpperCase()}</span>
        </button>

        <button
          type="button"
          onClick={toggleTheme}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          title={t("header.changeTheme")}
        >
          {resolvedTheme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>

        <NotificationBell />

        {user ? (
          <>
            <Link
              href="/profile"
              className="flex items-center gap-2 rounded-xl pl-1 pr-2 py-1 transition hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label={t("profile.title")}
            >
              <Avatar src={user.avatarUrl || undefined} fallback={user.name} size="sm" isOnline />
              <span className="hidden lg:inline max-w-[140px] truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
                {user.name}
              </span>
            </Link>
            <button
              type="button"
              onClick={() => void logout()}
              className="hidden md:flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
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
