"use client";

import * as React from "react";
import { Download, X } from "lucide-react";
import { Button } from "@/components/ui";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

/**
 * PWA Install Prompt Component (T-0144).
 * Listens for browser `beforeinstallprompt` and offers one-tap home-screen install.
 */
export function PwaInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = React.useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = React.useState(false);

  React.useEffect(() => {
    const handler = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  if (!deferredPrompt || dismissed) return null;

  const handleInstall = async () => {
    await deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    setDeferredPrompt(null);
  };

  return (
    <div className="mx-3 mb-2 flex items-center justify-between gap-2 rounded-xl border border-primary-200 bg-primary-50 px-3 py-2 text-xs dark:border-primary-900 dark:bg-primary-950/60">
      <div className="min-w-0">
        <p className="font-bold text-primary-900 dark:text-primary-200">MyMultiLangLab Uygulamasını Yükle</p>
        <p className="text-[10px] text-primary-700 dark:text-primary-300">
          Ana ekrana ekleyerek çevrimdışı ve tam ekran erişim sağlayın.
        </p>
      </div>
      <div className="flex items-center gap-1 shrink-0">
        <Button size="sm" onClick={() => void handleInstall()} className="gap-1 text-[11px]">
          <Download className="h-3.5 w-3.5" />
          Yükle
        </Button>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Kapat"
          className="p-1 text-primary-700 dark:text-primary-300"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
