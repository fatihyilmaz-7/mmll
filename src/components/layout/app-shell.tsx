"use client";

import * as React from "react";
import { AppHeader } from "./app-header";
import { BottomNav } from "./bottom-nav";
import { ThemeProvider } from "./theme-provider";
import { ToastProvider } from "@/components/ui/toast";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import { IncomingCallModal } from "@/components/chat/incoming-call-modal";
import { SpeakingClubSheet } from "@/components/speaking/speaking-club-sheet";
import { MiniPlayerBar } from "@/components/speaking/mini-player-bar";
import { CookieConsentBanner } from "@/components/layout/cookie-consent-banner";
import { PwaInstallPrompt } from "@/components/layout/pwa-install-prompt";
import { QueryProvider } from "@/lib/query-provider";
import { LocaleProvider } from "@/lib/locale-context";

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider>
      <QueryProvider>
        <ToastProvider>
          <LocaleProvider>
            <div className="flex flex-col min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
              <a
                href="#main-content"
                className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:rounded-lg focus:bg-primary-600 focus:px-3 focus:py-2 focus:text-xs focus:font-bold focus:text-white"
              >
                Ana içeriğe geç
              </a>
              <div className="w-full max-w-md md:max-w-2xl lg:max-w-4xl mx-auto min-h-screen flex flex-col bg-white dark:bg-slate-900 shadow-md relative pb-20">
                <AppHeader />
                <PwaInstallPrompt />
                <main id="main-content" className="flex-1 w-full p-4">
                  <ErrorBoundary>{children}</ErrorBoundary>
                </main>
                <MiniPlayerBar />
                <BottomNav />
                <SpeakingClubSheet />
                <IncomingCallModal />
                <CookieConsentBanner />
              </div>
            </div>
          </LocaleProvider>
        </ToastProvider>
      </QueryProvider>
    </ThemeProvider>
  );
}
