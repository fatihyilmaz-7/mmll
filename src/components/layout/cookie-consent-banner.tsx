"use client";

import * as React from "react";
import Link from "next/link";
import { Cookie } from "lucide-react";
import { Button } from "@/components/ui";

const STORAGE_KEY = "langroom_cookie_consent_v1";

export function CookieConsentBanner() {
  const [visible, setVisible] = React.useState(false);

  React.useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (!saved) setVisible(true);
    } catch {
      // ignore
    }
  }, []);

  const accept = (analytics: boolean) => {
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ essential: true, analytics, decidedAt: new Date().toISOString() })
      );
    } catch {
      // ignore
    }
    setVisible(false);
    void fetch("/api/me/consents", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        consents: [
          { consentType: "essential", granted: true },
          { consentType: "analytics", granted: analytics },
        ],
      }),
    }).catch(() => null);
  };

  if (!visible) return null;

  return (
    <div
      role="dialog"
      aria-label="Çerez ve KVKK Tercihi"
      className="fixed bottom-20 left-3 right-3 z-50 mx-auto max-w-md rounded-2xl border border-slate-200 bg-white/95 p-3.5 shadow-2xl backdrop-blur-md dark:border-slate-700 dark:bg-slate-900/95"
    >
      <div className="flex items-start gap-2.5">
        <Cookie className="h-5 w-5 shrink-0 text-amber-500 mt-0.5" />
        <div className="space-y-2 text-xs">
          <p className="font-semibold text-slate-900 dark:text-white">
            KVKK / GDPR Çerez ve Gizlilik Tercihi
          </p>
          <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
            Oturum güvenliği için zorunlu çerezleri ve öğrenme deneyimini iyileştirmek için isteğe bağlı analitiği kullanıyoruz.{" "}
            <Link href="/settings/privacy" className="underline text-primary-600 dark:text-primary-400">
              Detaylar
            </Link>
          </p>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" className="flex-1 text-[11px]" onClick={() => accept(false)}>
              Sadece Zorunlu
            </Button>
            <Button size="sm" variant="primary" className="flex-1 text-[11px]" onClick={() => accept(true)}>
              Tümünü Kabul Et
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
