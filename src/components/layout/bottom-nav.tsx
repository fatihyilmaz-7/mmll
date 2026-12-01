"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Calendar, Gamepad2, MessageCircle, User, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n";
import { usePlatformStore } from "@/stores/platform-store";

export interface NavItem {
  key: string;
  href: string;
  labelKey: string;
  icon: React.ComponentType<{ className?: string }>;
  badgeCount?: number;
}

export const navItems: NavItem[] = [
  { key: "home", href: "/", labelKey: "nav.home", icon: Home },
  { key: "events", href: "/events", labelKey: "nav.events", icon: Calendar },
  { key: "games", href: "/games", labelKey: "nav.gameSpace", icon: Gamepad2 },
  { key: "contact", href: "/contact", labelKey: "nav.contact", icon: MessageCircle },
  { key: "profile", href: "/profile", labelKey: "nav.profile", icon: User },
];

const AUTH_PREFIXES = ["/login", "/register", "/auth"];

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function BottomNav() {
  const pathname = usePathname();
  const { t } = useI18n();
  const role = usePlatformStore((state) => state.currentUser.role);

  if (AUTH_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    return null;
  }

  const items: NavItem[] =
    role === "SUPER_ADMIN"
      ? [
          ...navItems,
          {
            key: "admin",
            href: "/admin/dashboard",
            labelKey: "nav.admin",
            icon: ShieldCheck,
          },
        ]
      : navItems;

  return (
    <nav
      aria-label={t("nav.ariaLabel")}
      className="fixed bottom-0 left-0 right-0 z-40 max-w-md md:max-w-2xl lg:max-w-4xl mx-auto bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200/80 dark:border-slate-800/80 px-1 py-1.5 pb-[calc(0.5rem+env(safe-area-inset-bottom,0px))] transition-colors shadow-lg"
    >
      <div className="flex items-center justify-around">
        {items.map((item) => {
          const Icon = item.icon;
          const active = isActive(pathname, item.href);
          const badge = item.badgeCount;

          return (
            <Link
              key={item.key}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex flex-col items-center justify-center min-w-[48px] flex-1 py-1 rounded-xl transition-all duration-150 active:scale-95",
                active
                  ? item.key === "admin"
                    ? "text-indigo-600 dark:text-indigo-400 font-semibold"
                    : "text-primary-600 dark:text-primary-400 font-semibold"
                  : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
              )}
            >
              <div className="relative">
                <Icon className={cn("h-5 w-5 transition-transform", active && "scale-110")} />
                {badge && badge > 0 ? (
                  <span className="absolute -top-1 -right-2 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-primary-600 px-1 text-[10px] font-bold text-white shadow-sm ring-2 ring-white dark:ring-slate-900">
                    {badge}
                  </span>
                ) : null}
              </div>
              <span className="text-[10px] mt-0.5 leading-none tracking-tight truncate max-w-[58px]">
                {t(item.labelKey)}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
