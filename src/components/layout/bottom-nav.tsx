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
import { getRankProgress, isExemptFromStudentRank } from "@/lib/ranks";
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
  { key: "contact", href: "/contact", fallbackLabel: "Mesajlar", icon: MessageCircle },
  { key: "events", href: "/events", labelKey: "nav.events", fallbackLabel: "Etkinlikler", icon: Calendar },
  { key: "learn", href: "/learn", fallbackLabel: "Akademi", icon: BookOpen },
  { key: "games", href: "/games", labelKey: "nav.gameSpace", fallbackLabel: "Oyunlar", icon: Gamepad2 },
  { key: "profile", href: "/profile", labelKey: "nav.profile", fallbackLabel: "Profil", icon: User },
];

const MOBILE_CORE_NAV: NavItem[] = [
  { key: "home", href: "/", labelKey: "nav.home", fallbackLabel: "Ana Sayfa", icon: Home },
  { key: "learn", href: "/learn", fallbackLabel: "Akademi", icon: BookOpen },
  { key: "events", href: "/events", labelKey: "nav.events", fallbackLabel: "Etkinlik", icon: Calendar },
  { key: "games", href: "/games", labelKey: "nav.gameSpace", fallbackLabel: "Oyunlar", icon: Gamepad2 },
  { key: "contact", href: "/contact", fallbackLabel: "Mesajlar", icon: MessageCircle },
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
  const { isSuperAdmin, isTeacher } = usePlatform();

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
          fallbackLabel: "Yönetim",
          icon: ShieldCheck,
        },
      ]
    : isTeacher
      ? [
          ...MOBILE_CORE_NAV.slice(0, 5),
          {
            key: "teacher",
            href: "/teacher/dashboard",
            fallbackLabel: "Eğitmen",
            icon: GraduationCap,
          },
        ]
      : MOBILE_CORE_NAV;

  return (
    <nav
      aria-label={t("nav.ariaLabel")}
      className="glass-panel fixed bottom-0 left-0 right-0 z-40 border-t px-1.5 py-1.5 pb-[calc(0.45rem+env(safe-area-inset-bottom,0px))] shadow-glass md:hidden"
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
              <Icon className={cn("h-5 w-5 transition-transform", active && "scale-110 stroke-[2.4]")} />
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
    <aside className="glass-panel sticky top-0 hidden h-screen border-r md:flex md:w-[244px] md:shrink-0 md:flex-col">
      {/* Brand Wordmark (Instagram-style clean left rail header) */}
      <div className="flex items-center gap-3 px-6 pb-4 pt-6">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-[#086288] via-[#4D8DBA] to-[#97D7FF] text-sm font-black text-[#FFEFC4] shadow-glow">
          LR
        </div>
        <div>
          <p className="text-lg font-black tracking-tight text-slate-900 dark:text-white">
            {t("common.appName")}
          </p>
        </div>
      </div>

      {/* Navigation */}
      <div className="flex-1 space-y-5 overflow-y-auto px-3 py-2">
        <div className="space-y-1">
          {DESKTOP_CORE_NAV.map((item) => {
            const Icon = item.icon;
            const active = isActive(pathname, item.href);
            const label = item.labelKey ? t(item.labelKey) : item.fallbackLabel;
            return (
              <Link
                key={item.key}
                href={item.href}
                className={cn(
                  "group flex items-center gap-3.5 rounded-xl px-3.5 py-3 text-sm transition-all",
                  active
                    ? "bg-[#97D7FF]/30 font-extrabold text-[#086288] dark:bg-[#086288]/70 dark:text-[#FFEFC4]"
                    : "font-medium text-slate-700 hover:bg-[#97D7FF]/15 hover:text-[#086288] dark:text-[#B9DCF2]/85 dark:hover:bg-[#086288]/30 dark:hover:text-white"
                )}
              >
                <Icon
                  className={cn(
                    "h-5 w-5 shrink-0 transition-transform group-hover:scale-105",
                    active && "stroke-[2.5]"
                  )}
                />
                <span>{label}</span>
              </Link>
            );
          })}

          <button
            type="button"
            onClick={() => setSpeakingSheetOpen(true)}
            className="flex w-full items-center gap-3.5 rounded-xl px-3.5 py-3 text-sm font-semibold text-[#086288] transition-colors hover:bg-[#97D7FF]/20 dark:text-[#97D7FF] dark:hover:bg-[#086288]/40"
          >
            <Mic className="h-5 w-5 shrink-0" />
            <span>Speaking Club</span>
            <span className="ml-auto rounded-full bg-[#FFEFC4] px-2 py-0.5 text-[10px] font-extrabold text-[#086288] dark:bg-[#086288] dark:text-[#FFEFC4]">
              CANLI
            </span>
          </button>
        </div>

        {isStaff ? (
          <div className="space-y-1 border-t border-[#4D8DBA]/15 pt-4 dark:border-[#97D7FF]/10">
            <p className="px-3.5 pb-1 text-[10px] font-bold uppercase tracking-widest text-[#4D8DBA] dark:text-[#97D7FF]">
              Eğitmen
            </p>
            <Link
              href="/teacher/dashboard"
              className={cn(
                "flex items-center gap-3.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors",
                isActive(pathname, "/teacher/dashboard")
                  ? "bg-[#FFEFC4] text-[#086288] dark:bg-[#086288]/65 dark:text-[#FFEFC4]"
                  : "text-slate-600 hover:bg-[#97D7FF]/15 dark:text-[#B9DCF2]/80 dark:hover:bg-[#086288]/30"
              )}
            >
              <BarChart3 className="h-5 w-5 shrink-0" />
              <span>Öğretmen Paneli</span>
            </Link>
            <Link
              href="/teacher/classes"
              className={cn(
                "flex items-center gap-3.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors",
                isActive(pathname, "/teacher/classes")
                  ? "bg-[#FFEFC4] text-[#086288] dark:bg-[#086288]/65 dark:text-[#FFEFC4]"
                  : "text-slate-600 hover:bg-[#97D7FF]/15 dark:text-[#B9DCF2]/80 dark:hover:bg-[#086288]/30"
              )}
            >
              <GraduationCap className="h-5 w-5 shrink-0" />
              <span>Sınıflar & Gruplar</span>
            </Link>
          </div>
        ) : null}

        {isSuperAdmin ? (
          <div className="space-y-1 border-t border-[#4D8DBA]/15 pt-4 dark:border-[#97D7FF]/10">
            <p className="px-3.5 pb-1 text-[10px] font-bold uppercase tracking-widest text-[#4D8DBA] dark:text-[#97D7FF]">
              Yönetim
            </p>
            <Link
              href="/admin/dashboard"
              className={cn(
                "flex items-center gap-3.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors",
                isActive(pathname, "/admin/dashboard")
                  ? "bg-[#FFEFC4] text-[#086288] dark:bg-[#086288]/65 dark:text-[#FFEFC4]"
                  : "text-slate-600 hover:bg-[#97D7FF]/15 dark:text-[#B9DCF2]/80 dark:hover:bg-[#086288]/30"
              )}
            >
              <ShieldCheck className="h-5 w-5 shrink-0" />
              <span>Kontrol Merkezi</span>
            </Link>
          </div>
        ) : null}
      </div>

      {/* Bottom User Profile */}
      {data?.user ? (
        <div className="border-t border-[#4D8DBA]/18 p-3 dark:border-[#97D7FF]/12">
          <div className="flex items-center gap-2.5 rounded-2xl px-2.5 py-2 transition hover:bg-[#97D7FF]/15 dark:hover:bg-[#086288]/35">
            <Avatar src={data.user.avatarUrl || undefined} fallback={data.user.name} size="sm" isOnline />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                {data.user.name}
              </p>
              <p className="truncate text-[10px] text-[#4D8DBA] dark:text-[#97D7FF]">
                {isExemptFromStudentRank(data.user.roles)
                  ? data.user.roles.includes("SUPER_ADMIN") && data.user.roles.includes("TEACHER")
                    ? "SuperAdmin · Eğitmen"
                    : data.user.roles.includes("SUPER_ADMIN")
                      ? "SuperAdmin Yönetim"
                      : "Eğitmen Hesabı"
                  : `Seviye ${getRankProgress(data.user.xpPoints).current.level} · ${getRankProgress(data.user.xpPoints).current.shortName} · ${data.user.targetLevel}`}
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
