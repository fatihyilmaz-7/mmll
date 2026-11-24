"use client";

import * as React from "react";
import { Bell, Moon, Sun, Globe } from "lucide-react";
import { useTheme } from "./theme-provider";
import { Avatar } from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import { Locale } from "@/i18n/config";

export function AppHeader({
  user = { displayName: "Fatih Yılmaz", avatarUrl: null },
  onLocaleChange,
  currentLocale = "tr",
}: {
  user?: { displayName: string; avatarUrl: string | null };
  onLocaleChange?: (locale: Locale) => void;
  currentLocale?: Locale;
}) {
  const { resolvedTheme, toggleTheme } = useTheme();
  const { t } = useI18n(currentLocale);

  return (
    <header className="sticky top-0 z-30 flex items-center justify-between px-4 py-3 bg-white/90 dark:bg-slate-900/90 backdrop-blur border-b border-slate-200/80 dark:border-slate-800/80">
      <div className="flex items-center gap-2">
        <div className="h-9 w-9 rounded-xl bg-gradient-to-tr from-primary-600 to-indigo-500 flex items-center justify-center text-white font-black text-sm shadow-sm">
          LR
        </div>
        <div>
          <h1 className="text-base font-bold text-slate-900 dark:text-white leading-tight">
            {t("common.appName")}
          </h1>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-none">
            {t("common.appTagline")}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1.5">
        {/* Language Switcher */}
        <button
          onClick={() => onLocaleChange && onLocaleChange(currentLocale === "tr" ? "en" : "tr")}
          className="h-9 px-2 rounded-xl flex items-center gap-1 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          title="Dili Değiştir"
        >
          <Globe className="h-4 w-4" />
          <span>{currentLocale.toUpperCase()}</span>
        </button>

        {/* Theme Toggle */}
        <button
          onClick={toggleTheme}
          className="h-9 w-9 rounded-xl flex items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          title="Temayı Değiştir"
        >
          {resolvedTheme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>

        {/* Notification Bell */}
        <button
          className="relative h-9 w-9 rounded-xl flex items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          title="Bildirimler"
        >
          <Bell className="h-4 w-4" />
          <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-danger-500 ring-2 ring-white dark:ring-slate-900" />
        </button>

        {/* User Profile Avatar */}
        <Avatar
          src={user.avatarUrl}
          fallback={user.displayName}
          size="sm"
          isOnline={true}
          className="cursor-pointer ml-1"
        />
      </div>
    </header>
  );
}
