"use client";

import * as React from "react";
import Link from "next/link";
import { Moon, Sun, Globe, FlaskConical } from "lucide-react";
import { useTheme } from "./theme-provider";
import { Avatar } from "@/components/ui";
import { NotificationBell } from "@/components/notifications/notification-bell";
import { useI18n } from "@/lib/i18n";
import { useLocale } from "@/lib/locale-context";
import { usePlatformStore } from "@/stores/platform-store";
import type { UserRole } from "@/types/platform";

const ROLE_LABELS: Record<UserRole, string> = {
  STUDENT: "Öğrenci",
  TEACHER: "Öğretmen",
  SUPER_ADMIN: "SuperAdmin",
};

export function AppHeader() {
  const { resolvedTheme, toggleTheme } = useTheme();
  const { t } = useI18n();
  const { locale, toggleLocale } = useLocale();

  const currentUser = usePlatformStore((state) => state.currentUser);
  const users = usePlatformStore((state) => state.users);
  const setCurrentUser = usePlatformStore((state) => state.setCurrentUser);

  return (
    <header className="sticky top-0 z-30 flex items-center justify-between gap-2 px-3 py-2.5 bg-white/90 dark:bg-slate-900/90 backdrop-blur border-b border-slate-200/80 dark:border-slate-800/80">
      <Link href="/" className="flex items-center gap-2 min-w-0">
        <div className="h-9 w-9 rounded-xl bg-gradient-to-tr from-primary-600 to-indigo-500 flex items-center justify-center text-white font-black text-sm shadow-sm">
          LR
        </div>
        <div className="min-w-0">
          <h1 className="text-sm font-bold text-slate-900 dark:text-white leading-tight truncate flex items-center gap-1.5">
            {t("common.appName")}
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 dark:bg-amber-950 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-300">
              <FlaskConical className="h-2.5 w-2.5" />
              {t("common.demo")}
            </span>
          </h1>
          <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-none truncate">
            {t("common.appTagline")}
          </p>
        </div>
      </Link>

      <div className="flex items-center gap-1">
        {/* Demo role switcher — lets a reviewer preview student, teacher and admin. */}
        <label className="sr-only" htmlFor="demo-role">
          {t("header.previewRole")}
        </label>
        <select
          id="demo-role"
          value={currentUser.id}
          onChange={(event) => setCurrentUser(event.target.value)}
          className="h-8 max-w-[92px] rounded-lg border border-slate-200 bg-slate-50 px-1.5 text-[10px] font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          title={t("header.previewRole")}
        >
          {users.map((user) => (
            <option key={user.id} value={user.id}>
              {ROLE_LABELS[user.role]}
            </option>
          ))}
        </select>

        <button
          onClick={toggleLocale}
          className="h-8 px-1.5 rounded-lg flex items-center gap-0.5 text-[10px] font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          title={t("header.changeLanguage")}
        >
          <Globe className="h-3.5 w-3.5" />
          <span>{locale.toUpperCase()}</span>
        </button>

        <button
          onClick={toggleTheme}
          className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          title={t("header.changeTheme")}
        >
          {resolvedTheme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>

        <NotificationBell />

        <Link href="/profile" aria-label={t("profile.title")}>
          <Avatar src={currentUser.avatarUrl} fallback={currentUser.name} size="sm" isOnline />
        </Link>
      </div>
    </header>
  );
}
