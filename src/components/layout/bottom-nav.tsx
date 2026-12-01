"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Calendar,
  Gamepad2,
  GraduationCap,
  Home,
  LogOut,
  MessageCircle,
  Mic,
  ShieldCheck,
  User,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n";
import { usePlatform } from "@/lib/platform/platform-context";
import { Avatar } from "@/components/ui";

export interface NavItem {
  key: string;
  href: string;
  labelKey: string;
  fallbackLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}

const CORE_NAV: NavItem[] = [
  { key: "home", href: "/", labelKey: "nav.home", fallbackLabel: "Ana Sayfa", icon: Home },
  { key: "events", href: "/events", labelKey: "nav.events", fallbackLabel: "Etkinlikler", icon: Calendar },
  { key: "games", href: "/games", labelKey: "nav.gameSpace", fallbackLabel: "Game Space", icon: Gamepad2 },
  { key: "contact", href: "/contact", labelKey: "nav.contact", fallbackLabel: "Sohbet", icon: MessageCircle },
  { key: "profile", href: "/profile", labelKey: "nav.profile", fallbackLabel: "Profil", icon: User },
];

const AUTH_PREFIXES = ["/login", "/register", "/auth"];

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function BottomNav() {
  const pathname = usePathname();
  const { t } = useI18n();
  const { isSuperAdmin } = usePlatform();

  if (AUTH_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    return null;
  }

  const mobileItems: NavItem[] = isSuperAdmin
    ? [
        ...CORE_NAV,
        {
          key: "admin",
          href: "/admin/dashboard",
          labelKey: "nav.admin",
          fallbackLabel: "Admin",
          icon: ShieldCheck,
        },
      ]
    : CORE_NAV;

  return (
    <nav
      aria-label={t("nav.ariaLabel")}
      className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200/80 bg-white/95 px-1 py-1.5 pb-[calc(0.45rem+env(safe-area-inset-bottom,0px))] shadow-lg backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-900/95 md:hidden"
    >
      <div className="flex items-center justify-around">
        {mobileItems.map((item) => {
          const Icon = item.icon;
          const active = isActive(pathname, item.href);
          return (
            <Link
              key={item.key}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex min-w-[48px] flex-1 flex-col items-center justify-center rounded-xl py-1 transition-all active:scale-95",
                active
                  ? item.key === "admin"
                    ? "font-semibold text-indigo-600 dark:text-indigo-400"
                    : "font-semibold text-primary-600 dark:text-primary-400"
                  : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
              )}
            >
              <Icon className={cn("h-5 w-5 transition-transform", active && "scale-110")} />
              <span className="mt-0.5 max-w-[60px] truncate text-[10px] leading-none tracking-tight">
                {t(item.labelKey)}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

export function DesktopSidebar() {
  const pathname = usePathname();
  const { t } = useI18n();
  const { data, isStaff, isSuperAdmin, setSpeakingSheetOpen, logout } = usePlatform();

  if (AUTH_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    return null;
  }

  return (
    <aside className="hidden md:flex md:w-64 md:shrink-0 md:flex-col border-r border-slate-200/80 bg-white dark:border-slate-800/80 dark:bg-slate-900 sticky top-0 h-screen">
      {/* Brand */}
      <div className="flex items-center gap-3 px-5 py-4 border-b border-slate-100 dark:border-slate-800">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-tr from-primary-600 to-indigo-500 text-base font-black text-white shadow-md">
          LR
        </div>
        <div>
          <p className="text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
            {t("common.appName")}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">English Academy</p>
        </div>
      </div>

      {/* Navigation */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        <div className="space-y-1">
          <p className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Platform
          </p>
          {CORE_NAV.map((item) => {
            const Icon = item.icon;
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.key}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors",
                  active
                    ? "bg-primary-50 text-primary-700 dark:bg-primary-950/60 dark:text-primary-300"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{t(item.labelKey)}</span>
              </Link>
            );
          })}

          <button
            type="button"
            onClick={() => setSpeakingSheetOpen(true)}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-emerald-700 transition-colors hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-emerald-950/40"
          >
            <Mic className="h-4 w-4 shrink-0" />
            <span>Speaking Club</span>
            <span className="ml-auto rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
              CANLI
            </span>
          </button>
        </div>

        {isStaff ? (
          <div className="space-y-1">
            <p className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Eğitmen Yönetimi
            </p>
            <Link
              href="/teacher/classes"
              className={cn(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors",
                isActive(pathname, "/teacher/classes")
                  ? "bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300"
                  : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              )}
            >
              <GraduationCap className="h-4 w-4 shrink-0" />
              <span>Sınıflar & Gruplar</span>
            </Link>
          </div>
        ) : null}

        {isSuperAdmin ? (
          <div className="space-y-1">
            <p className="px-3 text-[10px] font-bold uppercase tracking-wider text-indigo-400">
              SuperAdmin
            </p>
            <Link
              href="/admin/dashboard"
              className={cn(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors",
                isActive(pathname, "/admin/dashboard")
                  ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
                  : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              )}
            >
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>Analitik & Loglar</span>
            </Link>
          </div>
        ) : null}
      </div>

      {/* Bottom User Profile */}
      {data?.user ? (
        <div className="border-t border-slate-100 p-3 dark:border-slate-800">
          <div className="flex items-center gap-2.5 rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800/60">
            <Avatar src={data.user.avatarUrl || undefined} fallback={data.user.name} size="sm" isOnline />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                {data.user.name}
              </p>
              <p className="truncate text-[10px] text-slate-500">{data.user.email}</p>
            </div>
            <button
              type="button"
              onClick={() => void logout()}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
              title="Çıkış Yap"
              aria-label="Çıkış Yap"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      ) : null}
    </aside>
  );
}
