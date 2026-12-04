"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, ShieldCheck, Sparkles } from "lucide-react";
import { Button, Card, Input } from "@/components/ui";

const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;

export default function RegisterPage() {
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [targetLevel, setTargetLevel] = React.useState<(typeof LEVELS)[number]>("B2");
  const [threeMonthGoal, setThreeMonthGoal] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [confirmNotice, setConfirmNotice] = React.useState(false);
  const [loading, setLoading] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          password,
          targetLevel,
          threeMonthGoal: threeMonthGoal.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Kayıt işlemi başarısız oldu.");
        return;
      }

      if (data.requiresEmailConfirmation) {
        setConfirmNotice(true);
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
      <div className="space-y-2 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-tr from-[#086288] via-[#4D8DBA] to-[#97D7FF] text-2xl font-black text-[#FFEFC4] shadow-glow ring-1 ring-[#97D7FF]/35">
          ML
        </div>
        <span className="inline-flex items-center gap-1 rounded-full border border-primary-500/30 bg-primary-500/10 px-3 py-0.5 text-[11px] font-bold text-primary-600 dark:text-primary-300">
          <Sparkles className="h-3 w-3" /> Yeni Üyelik
        </span>
        <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white">
          MyMultiLangLab Hesabı Oluştur
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Yeni kayıt olan tüm kullanıcılar standart{" "}
          <strong className="text-primary-500 dark:text-primary-300">Öğrenci (STUDENT)</strong>{" "}
          olarak açılır; Eğitmen veya SuperAdmin yetkileri mevcut SuperAdmin tarafından Yönetim
          panelinden atanır.
        </p>
      </div>

      <Card className="p-6 shadow-2xl">
        {confirmNotice ? (
          <div className="space-y-4 py-4 text-center">
            <CheckCircle2 className="mx-auto h-12 w-12 text-[#086288] dark:text-[#97D7FF]" />
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Kaydınız Oluşturuldu!
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              <strong>{email}</strong> adresine gönderilen doğrulama bağlantısına tıkladıktan sonra
              giriş yapabilirsiniz.
            </p>
            <Link href="/login">
              <Button className="w-full">Giriş Ekranına Dön</Button>
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <Input
              label="Ad Soyad"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Adınız Soyadınız"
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
            <Input
              label="Güçlü Şifre (En az 8 karakter, büyük/küçük harf ve rakam)"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="En az 8 karakter"
              autoComplete="new-password"
              required
            />

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Hedef İngilizce Seviyeniz (CEFR)
              </label>
              <select
                value={targetLevel}
                onChange={(e) => setTargetLevel(e.target.value as (typeof LEVELS)[number])}
                className="h-11 w-full rounded-[14px] border border-[#4D8DBA]/30 bg-white/90 px-3 text-sm text-slate-900 dark:border-[#97D7FF]/20 dark:bg-[#051F2E]/90 dark:text-white"
              >
                {LEVELS.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </div>

            <Input
              label="İlk 3 Aylık Hedefiniz (Opsiyonel)"
              value={threeMonthGoal}
              onChange={(e) => setThreeMonthGoal(e.target.value)}
              placeholder="Örn: IELTS Speaking 7.0 / İş toplantılarında akıcı konuşma"
            />

            {error ? (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2.5 text-xs font-medium text-rose-600 dark:text-rose-300">
                {error}
              </div>
            ) : null}

            <Button
              type="submit"
              size="lg"
              isLoading={loading}
              disabled={loading}
              className="w-full gap-1.5"
            >
              Hesabı Oluştur
              <ArrowRight className="h-4 w-4" />
            </Button>
          </form>
        )}

        <div className="mt-4 text-center text-xs text-slate-500 dark:text-slate-400">
          Zaten hesabınız var mı?{" "}
          <Link href="/login" className="font-bold text-primary-600 hover:underline dark:text-primary-400">
            Giriş Yapın
          </Link>
        </div>

        <div className="mt-4 flex items-center gap-2 rounded-xl border border-slate-200/70 bg-slate-50/80 px-3 py-2 text-[11px] text-slate-500 dark:border-white/[0.06] dark:bg-white/[0.03] dark:text-slate-400">
          <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-500" />
          <span>Supabase Auth JWT & PostgreSQL RLS ile korunur.</span>
        </div>
      </Card>
    </div>
  );
}
