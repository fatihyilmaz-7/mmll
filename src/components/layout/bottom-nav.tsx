"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  BookOpen,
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
  labelKey?: string;
  fallbackLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}

const DESKTOP_CORE_NAV: NavItem[] = [
  { key: "home", href: "/", labelKey: "nav.home", fallbackLabel: "Ana Sayfa", icon: Home },
  { key: "learn", href: "/learn", fallbackLabel: "Akademi & Kelime", icon: BookOpen },
  { key: "events", href: "/events", labelKey: "nav.events", fallbackLabel: "Etkinlikler", icon: Calendar },
  { key: "games", href: "/games", labelKey: "nav.gameSpace", fallbackLabel: "Game Space", icon: Gamepad2 },
  { key: "contact", href: "/contact", labelKey: "nav.contact", fallbackLabel: "Sohbet", icon: MessageCircle },
  { key: "profile", href: "/profile", labelKey: "nav.profile", fallbackLabel: "Profil", icon: User },
];

const MOBILE_CORE_NAV: NavItem[] = [
  { key: "home", href: "/", labelKey: "nav.home", fallbackLabel: "Ana Sayfa", icon: Home },
  { key: "learn", href: "/learn", fallbackLabel: "Akademi", icon: BookOpen },
  { key: "events", href: "/events", labelKey: "nav.events", fallbackLabel: "Etkinlik", icon: Calendar },
  { key: "games", href: "/games", labelKey: "nav.gameSpace", fallbackLabel: "Oyunlar", icon: Gamepad2 },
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
        ...MOBILE_CORE_NAV.slice(0, 5),
        {
          key: "admin",
          href: "/admin/dashboard",
          labelKey: "nav.admin",
          fallbackLabel: "Admin",
          icon: ShieldCheck,
        },
      ]
    : MOBILE_CORE_NAV;

  return (
    <nav
      aria-label={t("nav.ariaLabel")}
      className="glass-panel fixed bottom-2.5 left-2.5 right-2.5 z-40 rounded-2xl border px-1.5 py-1.5 pb-[calc(0.45rem+env(safe-area-inset-bottom,0px))] shadow-glass md:hidden"
    >
      <div className="flex items-center justify-around gap-0.5">
        {mobileItems.map((item) => {
          const Icon = item.icon;
          const active = isActive(pathname, item.href);
          const label = item.labelKey ? t(item.labelKey) : item.fallbackLabel;
          return (
            <Link
              key={item.key}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex min-w-[44px] flex-1 flex-col items-center justify-center rounded-xl py-1.5 transition-all active:scale-95",
                active
                  ? item.key === "admin"
                    ? "bg-[#FFEFC4] font-bold text-[#086288] dark:bg-[#086288]/70 dark:text-[#FFEFC4]"
                    : "bg-[#97D7FF]/35 font-bold text-[#086288] dark:bg-[#086288]/65 dark:text-[#97D7FF]"
                  : "text-slate-600 hover:text-[#086288] dark:text-[#B9DCF2]/75 dark:hover:text-white"
              )}
            >
              <Icon className={cn("h-4 w-4 transition-transform", active && "scale-110")} />
              <span className="mt-0.5 max-w-[56px] truncate text-[10px] leading-none tracking-tight">
                {label}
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
    <aside className="glass-panel sticky top-3 hidden h-[calc(100vh-1.5rem)] rounded-[26px] border shadow-glass md:flex md:w-64 md:shrink-0 md:flex-col">
      {/* Brand */}
      <div className="flex items-center gap-3 border-b border-[#4D8DBA]/20 px-5 py-4 dark:border-[#97D7FF]/12">
        <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-tr from-[#086288] via-[#4D8DBA] to-[#97D7FF] text-base font-black text-[#FFEFC4] shadow-glow">
          LR
        </div>
        <div>
          <p className="text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
            {t("common.appName")}
          </p>
          <p className="text-[11px] font-medium text-[#086288] dark:text-[#97D7FF]">
            Ocean Academy
          </p>
        </div>
      </div>

      {/* Navigation */}
      <div className="flex-1 space-y-6 overflow-y-auto px-3 py-4">
        <div className="space-y-1">
          <p className="px-3 text-[10px] font-bold uppercase tracking-widest text-slate-400">
            Platform
          </p>
          {DESKTOP_CORE_NAV.map((item) => {
            const Icon = item.icon;
            const active = isActive(pathname, item.href);
            const label = item.labelKey ? t(item.labelKey) : item.fallbackLabel;
            return (
              <Link
                key={item.key}
                href={item.href}
                className={cn(
                  "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-all",
                  active
                    ? "bg-gradient-to-r from-[#086288]/18 via-[#97D7FF]/22 to-transparent text-[#086288] ring-1 ring-inset ring-[#4D8DBA]/35 shadow-sm dark:from-[#086288]/70 dark:via-[#4D8DBA]/25 dark:text-[#FFEFC4] dark:ring-[#97D7FF]/30"
                    : "text-slate-600 hover:bg-[#97D7FF]/15 hover:text-[#086288] dark:text-[#B9DCF2]/80 dark:hover:bg-[#086288]/30 dark:hover:text-white"
                )}
              >
                <Icon
                  className={cn(
                    "h-4 w-4 shrink-0 transition-transform group-hover:scale-105",
                    active && "text-primary-500 dark:text-primary-400"
                  )}
                />
                <span>{label}</span>
              </Link>
            );
          })}

          <button
            type="button"
            onClick={() => setSpeakingSheetOpen(true)}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-[#086288] transition-colors hover:bg-[#97D7FF]/25 dark:text-[#97D7FF] dark:hover:bg-[#086288]/40"
          >
            <Mic className="h-4 w-4 shrink-0" />
            <span>Speaking Club</span>
            <span className="ml-auto rounded-full bg-[#FFEFC4] px-2 py-0.5 text-[10px] font-extrabold text-[#086288] ring-1 ring-inset ring-[#4D8DBA]/30 dark:bg-[#086288] dark:text-[#FFEFC4] dark:ring-[#97D7FF]/30">
              CANLI
            </span>
          </button>
        </div>

        {isStaff ? (
          <div className="space-y-1">
            <p className="px-3 text-[10px] font-bold uppercase tracking-widest text-slate-400">
              Eğitmen Yönetimi
            </p>
            <Link
              href="/teacher/dashboard"
              className={cn(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors",
                isActive(pathname, "/teacher/dashboard")
                  ? "bg-amber-500/15 text-amber-700 ring-1 ring-inset ring-amber-500/30 dark:text-amber-300"
                  : "text-slate-600 hover:bg-slate-200/50 dark:text-slate-400 dark:hover:bg-white/[0.05] dark:hover:text-white"
              )}
            >
              <BarChart3 className="h-4 w-4 shrink-0" />
              <span>Öğretmen Paneli</span>
            </Link>
            <Link
              href="/teacher/classes"
              className={cn(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors",
                isActive(pathname, "/teacher/classes")
                  ? "bg-amber-500/15 text-amber-700 ring-1 ring-inset ring-amber-500/30 dark:text-amber-300"
                  : "text-slate-600 hover:bg-slate-200/50 dark:text-slate-400 dark:hover:bg-white/[0.05] dark:hover:text-white"
              )}
            >
              <GraduationCap className="h-4 w-4 shrink-0" />
              <span>Sınıflar & Gruplar</span>
            </Link>
          </div>
        ) : null}

        {isSuperAdmin ? (
          <div className="space-y-1">
            <p className="px-3 text-[10px] font-bold uppercase tracking-widest text-[#4D8DBA] dark:text-[#97D7FF]">
              SuperAdmin
            </p>
            <Link
              href="/admin/dashboard"
              className={cn(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors",
                isActive(pathname, "/admin/dashboard")
                  ? "bg-[#FFEFC4] text-[#086288] ring-1 ring-inset ring-[#4D8DBA]/35 dark:bg-[#086288]/65 dark:text-[#FFEFC4] dark:ring-[#97D7FF]/35"
                  : "text-slate-600 hover:bg-[#97D7FF]/15 dark:text-[#B9DCF2]/80 dark:hover:bg-[#086288]/30 dark:hover:text-white"
              )}
            >
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>Kontrol Merkezi</span>
            </Link>
          </div>
        ) : null}
      </div>

      {/* Bottom User Profile */}
      {data?.user ? (
        <div className="border-t border-slate-200/70 p-3 dark:border-white/[0.06]">
          <div className="flex items-center gap-2.5 rounded-2xl border border-slate-200/70 bg-white/60 p-2.5 shadow-sm dark:border-white/[0.08] dark:bg-white/[0.04]">
            <Avatar src={data.user.avatarUrl || undefined} fallback={data.user.name} size="sm" isOnline />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                {data.user.name}
              </p>
              <p className="truncate text-[10px] text-slate-500 dark:text-slate-400">
                {data.user.email}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void logout()}
              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-500/15 hover:text-rose-500"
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
