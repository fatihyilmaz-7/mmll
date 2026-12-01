"use client";

import * as React from "react";
import Link from "next/link";
import { Bell, CheckCheck, Settings } from "lucide-react";
import { Badge, Button } from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import type { NotificationDTO } from "@/lib/notifications/types";

export function NotificationBell() {
  const { t } = useI18n();
  const [open, setOpen] = React.useState(false);
  const [items, setItems] = React.useState<NotificationDTO[]>([]);
  const [unreadCount, setUnreadCount] = React.useState(0);
  const containerRef = React.useRef<HTMLDivElement | null>(null);

  const loadNotifications = React.useCallback(async () => {
    try {
      const res = await fetch("/api/notifications?limit=15");
      if (!res.ok) return;
      const data = await res.json();
      const list = (data.notifications || []) as NotificationDTO[];
      setItems(list);
      setUnreadCount(
        typeof data.unread_count === "number"
          ? data.unread_count
          : list.filter((n) => !n.read_at).length
      );
    } catch {
      // Demo / unauthenticated mode fallback
    }
  }, []);

  React.useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  React.useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    if (open) document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [open]);

  const markRead = async (notificationId?: string) => {
    try {
      const res = await fetch("/api/notifications/read", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(notificationId ? { ids: [notificationId] } : { all: true }),
      });
      if (res.ok) {
        const now = new Date().toISOString();
        setItems((prev) =>
          prev.map((n) =>
            !notificationId || n.id === notificationId ? { ...n, read_at: n.read_at || now } : n
          )
        );
        setUnreadCount((prev) => (notificationId ? Math.max(0, prev - 1) : 0));
      }
    } catch {
      // ignore
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) void loadNotifications();
        }}
        className="relative h-8 w-8 rounded-lg flex items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        title={t("header.notifications")}
        aria-label={t("header.notifications")}
        aria-expanded={open}
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 ? (
          <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-danger-500 px-1 text-[9px] font-bold text-white ring-2 ring-white dark:ring-slate-900">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        ) : (
          <span className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-danger-500 ring-2 ring-white dark:ring-slate-900" />
        )}
      </button>

      {open ? (
        <div
          role="region"
          aria-label={t("header.notifications")}
          className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900 z-50 overflow-hidden"
        >
          <div className="flex items-center justify-between border-b border-slate-100 px-3 py-2.5 dark:border-slate-800">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-bold text-slate-900 dark:text-white">
                {t("header.notifications")}
              </span>
              {unreadCount > 0 ? <Badge variant="live">{unreadCount}</Badge> : null}
            </div>
            <div className="flex items-center gap-1">
              {unreadCount > 0 ? (
                <button
                  type="button"
                  onClick={() => void markRead()}
                  className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-primary-600 hover:underline dark:text-primary-400"
                >
                  <CheckCheck className="h-3 w-3" />
                  Tümünü oku
                </button>
              ) : null}
              <Link
                href="/settings/notifications"
                onClick={() => setOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                aria-label="Bildirim Ayarları"
              >
                <Settings className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
            {items.length === 0 ? (
              <p className="p-5 text-center text-xs text-slate-400">
                Yeni bildiriminiz bulunmuyor.
              </p>
            ) : (
              items.map((item) => {
                const payload = (item.payload || {}) as Record<string, unknown>;
                const title = String(payload.title || item.type.replace(/_/g, " "));
                const body = payload.body ? String(payload.body) : null;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => void markRead(item.id)}
                    className={`w-full px-3 py-2.5 text-left transition hover:bg-slate-50 dark:hover:bg-slate-800/60 ${
                      !item.read_at ? "bg-primary-50/40 dark:bg-primary-950/20" : ""
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-[11px] font-semibold text-slate-900 dark:text-white">
                        {title}
                      </p>
                      {!item.read_at ? (
                        <span className="h-2 w-2 shrink-0 rounded-full bg-primary-600" />
                      ) : null}
                    </div>
                    {body ? (
                      <p className="mt-0.5 line-clamp-2 text-[10px] text-slate-500 dark:text-slate-400">
                        {body}
                      </p>
                    ) : null}
                    <p className="mt-1 text-[9px] text-slate-400">
                      {new Date(item.created_at).toLocaleString("tr-TR")}
                    </p>
                  </button>
                );
              })
            )}
          </div>

          <div className="border-t border-slate-100 p-2 dark:border-slate-800">
            <Link href="/settings/notifications" onClick={() => setOpen(false)}>
              <Button variant="ghost" size="sm" className="w-full text-[11px]">
                Bildirim ve Push Tercihleri
              </Button>
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
