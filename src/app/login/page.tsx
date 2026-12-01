"use client";

import * as React from "react";
import Link from "next/link";
import { Lock, Mail, ShieldCheck, ArrowRight } from "lucide-react";
import { Button, Card, Input } from "@/components/ui";

export default function LoginPage() {
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "E-posta veya şifre hatalı.");
        return;
      }
      window.location.href = "/";
    } catch {
      setError("Sunucuya bağlanılamadı. Lütfen tekrar deneyin.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md space-y-5">
      <div className="text-center space-y-2">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-tr from-primary-600 to-indigo-500 text-xl font-black text-white shadow-lg shadow-primary-600/25">
          LR
        </div>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          LangRoom Platformu
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Canlı Speaking Club, ders etkinlikleri ve interaktif İngilizce eğitimi
        </p>
      </div>

      <Card className="p-6 shadow-xl border-slate-200/80 dark:border-slate-800">
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="E-posta Adresi"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="ornek@langroom.app"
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
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300">
              {error}
            </div>
          ) : null}

          <Button type="submit" size="lg" isLoading={loading} disabled={loading} className="w-full gap-1.5">
            Güvenli Giriş Yap
            <ArrowRight className="h-4 w-4" />
          </Button>
        </form>

        <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
          <Link href="/auth/forgot-password" className="hover:text-primary-600 hover:underline">
            Şifremi unuttum
          </Link>
          <Link href="/register" className="font-semibold text-primary-600 hover:underline dark:text-primary-400">
            Hesap Oluştur →
          </Link>
        </div>

        <div className="mt-5 flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-[11px] text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
          <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>Scrypt şifreleme, HttpOnly oturum çerezi ve kaba kuvvet koruması aktiftir.</span>
        </div>
      </Card>

      <div className="flex items-center justify-center gap-4 text-[11px] text-slate-400">
        <span className="inline-flex items-center gap-1">
          <Lock className="h-3 w-3" /> TLS / HttpOnly
        </span>
        <span className="inline-flex items-center gap-1">
          <Mail className="h-3 w-3" /> RBAC & Scope Korumalı
        </span>
      </div>
    </div>
  );
}
