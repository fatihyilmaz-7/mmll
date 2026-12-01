"use client";

import * as React from "react";
import { Bell, BellRing, Check } from "lucide-react";
import { Button, Card, useToast } from "@/components/ui";
import { registerPushNotifications } from "@/lib/push/register-push";

interface NotificationPref {
  type: string;
  in_app_enabled: boolean;
  push_enabled: boolean;
  email_enabled: boolean;
}

const DEFAULT_TYPES = [
  { type: "message_received", label: "Yeni Mesajlar" },
  { type: "lesson_call", label: "Canlı Ders Çağrıları" },
  { type: "event_reminder", label: "Etkinlik Hatırlatmaları" },
  { type: "pdf_shared", label: "Paylaşılan PDF ve Ödevler" },
  { type: "class_announcement", label: "Sınıf Duyuruları" },
  { type: "streak_reminder", label: "Günlük Seri (Streak) Hatırlatması" },
];

export default function NotificationSettingsPage() {
  const { addToast } = useToast();
  const [prefs, setPrefs] = React.useState<NotificationPref[]>(
    DEFAULT_TYPES.map((item) => ({
      type: item.type,
      in_app_enabled: true,
      push_enabled: true,
      email_enabled: false,
    }))
  );
  const [saving, setSaving] = React.useState(false);
  const [pushLoading, setPushLoading] = React.useState(false);

  React.useEffect(() => {
    void (async () => {
      try {
        const res = await fetch("/api/notifications/preferences");
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.preferences) && data.preferences.length > 0) {
            setPrefs((prev) =>
              prev.map((row) => {
                const found = data.preferences.find((p: NotificationPref) => p.type === row.type);
                return found ? { ...row, ...found } : row;
              })
            );
          }
        }
      } catch {
        // ignore in demo
      }
    })();
  }, []);

  const toggle = (type: string, key: "in_app_enabled" | "push_enabled" | "email_enabled") => {
    setPrefs((prev) =>
      prev.map((item) => (item.type === type ? { ...item, [key]: !item[key] } : item))
    );
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/notifications/preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ preferences: prefs }),
      });
      if (res.ok) {
        addToast("Bildirim tercihleriniz kaydedildi.", "success");
      } else {
        addToast("Tercihler yerel olarak güncellendi.", "info");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleEnablePush = async () => {
    setPushLoading(true);
    try {
      const result = await registerPushNotifications();
      if (result.ok) {
        addToast("Web Push bildirimleri etkinleştirildi.", "success");
      } else {
        addToast(result.message || result.reason || "Push izni alınamadı.", "warning");
      }
    } finally {
      setPushLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="flex items-center gap-1.5 text-lg font-bold text-slate-900 dark:text-white">
            <Bell className="h-5 w-5 text-primary-600" />
            Bildirim Tercihleri
          </h1>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Uygulama içi, Web Push (VAPID) ve e-posta bildirim kanallarını yönetin.
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={() => void handleEnablePush()} disabled={pushLoading} className="gap-1">
          <BellRing className="h-3.5 w-3.5" />
          Push Aç
        </Button>
      </div>

      <Card className="divide-y divide-slate-100 p-0 dark:divide-slate-800">
        <div className="grid grid-cols-12 px-3 py-2 text-[10px] font-bold uppercase tracking-wide text-slate-500">
          <span className="col-span-6">Bildirim Türü</span>
          <span className="col-span-2 text-center">Uyg. İçi</span>
          <span className="col-span-2 text-center">Push</span>
          <span className="col-span-2 text-center">E-posta</span>
        </div>
        {prefs.map((pref) => {
          const meta = DEFAULT_TYPES.find((d) => d.type === pref.type);
          return (
            <div key={pref.type} className="grid grid-cols-12 items-center px-3 py-2.5 text-xs">
              <span className="col-span-6 font-medium text-slate-800 dark:text-slate-100">
                {meta?.label || pref.type}
              </span>
              {(["in_app_enabled", "push_enabled", "email_enabled"] as const).map((field) => (
                <div key={field} className="col-span-2 flex justify-center">
                  <input
                    type="checkbox"
                    checked={pref[field]}
                    onChange={() => toggle(pref.type, field)}
                    aria-label={`${meta?.label || pref.type} ${field}`}
                    className="h-4 w-4 rounded border-slate-300 text-primary-600 focus:ring-primary-500"
                  />
                </div>
              ))}
            </div>
          );
        })}
      </Card>

      <Button className="w-full gap-1.5" onClick={() => void handleSave()} disabled={saving}>
        <Check className="h-4 w-4" />
        {saving ? "Kaydediliyor..." : "Tercihleri Kaydet"}
      </Button>
    </div>
  );
}
