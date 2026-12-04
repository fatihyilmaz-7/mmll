"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, ArrowRight, Lock, Mail, ShieldCheck, Sparkles } from "lucide-react";
import { Button, Card, Input } from "@/components/ui";

export default function LoginPage() {
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [frozenUntil, setFrozenUntil] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  const performLogin = async (reactivateFrozen = false) => {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password, reactivateFrozen }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 403 && data.code === "ACCOUNT_FROZEN") {
          setFrozenUntil(data.frozenUntil || null);
        } else {
          setFrozenUntil(null);
        }
        setError(data.error || "E-posta veya şifre hatalı.");
        return;
      }
      setFrozenUntil(null);
      window.location.href = "/";
    } catch {
      setError("Sunucuya bağlanılamadı. Lütfen tekrar deneyin.");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await performLogin(false);
  };

  return (
    <div className="w-full max-w-md space-y-6">
      <div className="space-y-3 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-tr from-[#086288] via-[#4D8DBA] to-[#97D7FF] text-2xl font-black text-[#FFEFC4] shadow-glow ring-1 ring-[#97D7FF]/35">
          ML
        </div>
        <div className="space-y-1">
          <span className="inline-flex items-center gap-1 rounded-full border border-primary-500/30 bg-primary-500/10 px-3 py-0.5 text-[11px] font-bold text-primary-600 dark:text-primary-300">
            <Sparkles className="h-3 w-3" /> MyMultiLangLab Studio
          </span>
          <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white">
            Hesabına Giriş Yap
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Canlı Speaking Club, CEFR Akademi, Etkinlikler ve 2D Arcade Oyun Alanı
          </p>
        </div>
      </div>

      <Card className="p-6 shadow-2xl">
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="E-posta Adresi"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="ad.soyad@ornek.com"
            autoComplete="email"
            required
          />
          <Input
            label="Şifre"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            autoComplete="current-password"
            required
          />

          {error ? (
            <div className="space-y-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2.5 text-xs font-medium text-rose-600 dark:text-rose-300">
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
              {frozenUntil ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={loading}
                  onClick={() => void performLogin(true)}
                  className="w-full"
                >
                  Dondurmayı Kaldır & Hesabımı Aktif Et
                </Button>
              ) : null}
            </div>
          ) : null}

          <Button
            type="submit"
            size="lg"
            isLoading={loading}
            disabled={loading}
            className="w-full gap-1.5"
          >
            Güvenli Giriş Yap
            <ArrowRight className="h-4 w-4" />
          </Button>
        </form>

        <div className="mt-4 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <Link href="/auth/forgot-password" className="hover:text-primary-400 hover:underline">
            Şifremi unuttum
          </Link>
          <Link
            href="/register"
            className="font-bold text-primary-600 hover:underline dark:text-primary-400"
          >
            Yeni Hesap Oluştur →
          </Link>
        </div>

        <div className="mt-5 flex items-center gap-2 rounded-xl border border-slate-200/70 bg-slate-50/80 px-3 py-2.5 text-[11px] text-slate-500 dark:border-white/[0.06] dark:bg-white/[0.03] dark:text-slate-400">
          <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-500" />
          <span>
            Supabase Auth JWT, PostgreSQL Row Level Security (RLS) ve CSRF koruması aktiftir.
          </span>
        </div>
      </Card>

      <div className="flex items-center justify-center gap-5 text-[11px] text-slate-500 dark:text-slate-400">
        <span className="inline-flex items-center gap-1">
          <Lock className="h-3 w-3" /> TLS / HttpOnly Session
        </span>
        <span className="inline-flex items-center gap-1">
          <Mail className="h-3 w-3" /> Role-Scoped Access
        </span>
      </div>
    </div>
  );
}
