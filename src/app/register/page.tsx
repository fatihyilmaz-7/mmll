"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { Button, Card, Input } from "@/components/ui";

export default function RegisterPage() {
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [confirm, setConfirm] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  const strength =
    (password.length >= 8 ? 1 : 0) +
    (/[A-Z]/.test(password) ? 1 : 0) +
    (/[a-z]/.test(password) ? 1 : 0) +
    (/\d/.test(password) ? 1 : 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password !== confirm) {
      setError("Şifreler birbiriyle eşleşmiyor.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          display_name: name.trim(),
          email: email.trim(),
          password,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const detailErr =
          data.details && typeof data.details === "object"
            ? Object.values(data.details).flat()[0]
            : null;
        setError(String(detailErr || data.error || "Kayıt oluşturulamadı."));
        return;
      }
      window.location.href = "/";
    } catch {
      setError("Sunucuya bağlanılamadı.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md space-y-5">
      <div className="text-center space-y-2">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-tr from-primary-600 to-emerald-500 text-xl font-black text-white shadow-lg">
          LR
        </div>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          LangRoom&apos;a Katıl
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Kişisel öğrenme hesabını oluştur ve canlı sınıflara başla
        </p>
      </div>

      <Card className="p-6 shadow-xl border-slate-200/80 dark:border-slate-800">
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Ad Soyad"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Fatih Yılmaz"
            required
          />
          <Input
            label="E-posta Adresi"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="ad.soyad@ornek.com"
            autoComplete="email"
            required
          />
          <div className="space-y-1.5">
            <Input
              label="Şifre"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="En az 8 karakter, büyük/küçük harf ve rakam"
              autoComplete="new-password"
              required
            />
            <div className="grid grid-cols-4 gap-1">
              {[1, 2, 3, 4].map((lvl) => (
                <div
                  key={lvl}
                  className={`h-1 rounded-full transition-colors ${
                    lvl <= strength
                      ? strength >= 4
                        ? "bg-emerald-500"
                        : strength >= 2
                          ? "bg-amber-500"
                          : "bg-rose-500"
                      : "bg-slate-200 dark:bg-slate-800"
                  }`}
                />
              ))}
            </div>
          </div>
          <Input
            label="Şifre Tekrar"
            type="password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            placeholder="••••••••"
            autoComplete="new-password"
            required
          />

          {error ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300">
              {error}
            </div>
          ) : null}

          <Button type="submit" size="lg" isLoading={loading} disabled={loading} className="w-full gap-1.5">
            Hesabı Oluştur
            <ArrowRight className="h-4 w-4" />
          </Button>
        </form>

        <div className="mt-4 text-center text-xs text-slate-500">
          Zaten hesabın var mı?{" "}
          <Link href="/login" className="font-semibold text-primary-600 hover:underline dark:text-primary-400">
            Giriş Yap
          </Link>
        </div>

        <div className="mt-4 flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-[11px] text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
          <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>Tüm şifreler tek yönlü Scrypt + salt ile veritabanında saklanır.</span>
        </div>
      </Card>
    </div>
  );
}
