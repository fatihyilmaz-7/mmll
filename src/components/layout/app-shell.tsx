"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { AppHeader } from "./app-header";
import { BottomNav, DesktopSidebar } from "./bottom-nav";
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
import { PlatformProvider } from "@/lib/platform/platform-context";

const AUTH_PREFIXES = ["/login", "/register", "/auth"];

function ShellFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isAuthPage = AUTH_PREFIXES.some((prefix) => pathname.startsWith(prefix));

  if (isAuthPage) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-indigo-50/40 to-slate-100 dark:from-slate-950 dark:via-slate-900 dark:to-indigo-950/40 text-slate-900 dark:text-slate-100">
        <main id="main-content" className="min-h-screen flex items-center justify-center p-4">
          <ErrorBoundary>{children}</ErrorBoundary>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:rounded-lg focus:bg-primary-600 focus:px-3 focus:py-2 focus:text-xs focus:font-bold focus:text-white"
      >
        Ana içeriğe geç
      </a>
      <div className="flex min-h-screen w-full">
        <DesktopSidebar />
        <div className="flex min-w-0 flex-1 flex-col pb-20 md:pb-6">
          <AppHeader />
          <PwaInstallPrompt />
          <main id="main-content" className="mx-auto w-full max-w-6xl flex-1 px-4 py-4 md:px-8 md:py-6">
            <ErrorBoundary>{children}</ErrorBoundary>
          </main>
          <MiniPlayerBar />
          <BottomNav />
          <SpeakingClubSheet />
          <IncomingCallModal />
          <CookieConsentBanner />
        </div>
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider>
      <QueryProvider>
        <ToastProvider>
          <LocaleProvider>
            <PlatformProvider>
              <ShellFrame>{children}</ShellFrame>
            </PlatformProvider>
          </LocaleProvider>
        </ToastProvider>
      </QueryProvider>
    </ThemeProvider>
  );
}
