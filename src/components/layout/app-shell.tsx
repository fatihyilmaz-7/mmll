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
      <div className="aurora-canvas-light dark:aurora-canvas-dark relative min-h-screen overflow-hidden text-slate-900 dark:text-slate-100">
        {/* Ambient Studio Aurora Orbs */}
        <div className="pointer-events-none fixed -left-24 -top-24 h-96 w-96 animate-aurora-drift rounded-full bg-primary-500/20 blur-3xl dark:bg-primary-500/25" />
        <div className="pointer-events-none fixed -bottom-24 -right-24 h-96 w-96 animate-aurora-drift rounded-full bg-accent-500/15 blur-3xl dark:bg-accent-500/20" />
        <main
          id="main-content"
          className="relative z-10 flex min-h-screen items-center justify-center p-4"
        >
          <ErrorBoundary>{children}</ErrorBoundary>
        </main>
      </div>
    );
  }

  return (
    <div className="aurora-canvas-light dark:aurora-canvas-dark relative min-h-screen text-slate-900 transition-colors dark:text-slate-100">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-[100] focus:rounded-lg focus:bg-primary-600 focus:px-3 focus:py-2 focus:text-xs focus:font-bold focus:text-white"
      >
        Ana içeriğe geç
      </a>

      <div className="mx-auto flex min-h-screen w-full max-w-[1440px] gap-3 md:p-3">
        <DesktopSidebar />
        <div className="flex min-w-0 flex-1 flex-col pb-24 md:pb-6">
          <AppHeader />
          <PwaInstallPrompt />
          <main
            id="main-content"
            className="mx-auto w-full max-w-6xl flex-1 px-3.5 py-4 md:px-4 md:py-5"
          >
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
