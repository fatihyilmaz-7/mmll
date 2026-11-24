"use client";

import * as React from "react";
import { AppHeader } from "./app-header";
import { BottomNav } from "./bottom-nav";
import { ThemeProvider } from "./theme-provider";
import { ToastProvider } from "@/components/ui/toast";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import { QueryProvider } from "@/lib/query-provider";
import { Locale, defaultLocale } from "@/i18n/config";

export function AppShell({ children }: { children: React.ReactNode }) {
  const [locale, setLocale] = React.useState<Locale>(defaultLocale);

  return (
    <ThemeProvider>
      <QueryProvider>
        <ToastProvider>
          <div className="flex flex-col min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
            <div className="w-full max-w-md md:max-w-2xl lg:max-w-4xl mx-auto min-h-screen flex flex-col bg-white dark:bg-slate-900 shadow-md relative pb-20">
              <AppHeader currentLocale={locale} onLocaleChange={setLocale} />
              <main className="flex-1 w-full p-4">
                <ErrorBoundary>{children}</ErrorBoundary>
              </main>
              <BottomNav />
            </div>
          </div>
        </ToastProvider>
      </QueryProvider>
    </ThemeProvider>
  );
}
