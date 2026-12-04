"use client";

import * as React from "react";
import {
  Award,
  CalendarCheck,
  Camera,
  Flame,
  Gamepad2,
  Globe,
  Loader2,
  LogOut,
  Save,
  Shield,
  Target,
} from "lucide-react";
import { Badge, Button, Card, CardContent, Input, useToast } from "@/components/ui";
import { usePlatform } from "@/lib/platform/platform-context";

const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;

export default function ProfilePage() {
  const { addToast } = useToast();
  const { data, loading, refresh, logout } = usePlatform();

  const [name, setName] = React.useState("");
  const [targetLevel, setTargetLevel] = React.useState("B1");
  const [targetLanguage, setTargetLanguage] = React.useState("İngilizce (Genel & İş)");
  const [threeMonthGoal, setThreeMonthGoal] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [uploadingAvatar, setUploadingAvatar] = React.useState(false);

  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    if (!data?.user) return;
    setName(data.user.name);
    setTargetLevel(data.user.targetLevel || "B1");
    setTargetLanguage(data.user.targetLanguage || "İngilizce");
    setThreeMonthGoal(data.user.threeMonthGoal || "");
  }, [data?.user]);

  if (loading || !data) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-brand-500" />
      </div>
    );
  }

  const { user, events, myGameResults } = data;
  const attendedEvents = events.filter((e) => e.attended);
  const avgAccuracy =
    myGameResults.length > 0
      ? Math.round(
          myGameResults.reduce((acc, r) => acc + r.accuracyPct, 0) / myGameResults.length
        )
      : 0;

  const initials = user.name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((x) => x[0]?.toUpperCase() || "")
    .join("");

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setUploadingAvatar(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("kind", "image");
      const upRes = await fetch("/api/uploads", { method: "POST", body: fd });
      const upJson = await upRes.json();
      if (!upRes.ok) {
        addToast(upJson.error || "Fotoğraf yüklenemedi.", "error");
        return;
      }

      const patchRes = await fetch("/api/platform/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ avatarUrl: upJson.url }),
      });
      if (!patchRes.ok) {
        addToast("Profil fotoğrafı kaydedilemedi.", "error");
        return;
      }
      addToast("Profil fotoğrafınız güncellendi.", "success");
      await refresh();
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/platform/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          targetLevel,
          targetLanguage,
          threeMonthGoal,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        addToast(err.error || "Profil güncellenemedi.", "error");
        return;
      }
      addToast("Profil bilgileriniz kaydedildi.", "success");
      await refresh();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Social-Media Style Profile Header Card */}
      <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="h-28 bg-gradient-to-r from-[#086288] via-[#4D8DBA] to-[#97D7FF] sm:h-36" />
        <div className="px-5 pb-6 sm:px-8">
          <div className="-mt-12 flex flex-col gap-4 sm:-mt-14 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex items-end gap-4">
              <div className="relative">
                {user.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={user.avatarUrl}
                    alt={user.name}
                    className="h-24 w-24 rounded-full border-4 border-white object-cover shadow-md dark:border-slate-900 sm:h-28 sm:w-28"
                  />
                ) : (
                  <div className="flex h-24 w-24 items-center justify-center rounded-full border-4 border-white bg-brand-600 text-2xl font-bold text-white shadow-md dark:border-slate-900 sm:h-28 sm:w-28">
                    {initials}
                  </div>
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={handleAvatarUpload}
                />
                <button
                  type="button"
                  disabled={uploadingAvatar}
                  onClick={() => fileInputRef.current?.click()}
                  className="absolute bottom-1 right-1 flex h-9 w-9 items-center justify-center rounded-full bg-slate-900 text-white shadow-md transition hover:bg-brand-600 dark:bg-white dark:text-slate-900"
                  title="Profil fotoğrafını değiştir"
                  aria-label="Profil fotoğrafını değiştir"
                >
                  {uploadingAvatar ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Camera className="h-4 w-4" />
                  )}
                </button>
              </div>

              <div className="pb-1">
                <h1 className="text-xl font-bold text-slate-900 dark:text-white sm:text-2xl">
                  {user.name}
                </h1>
                <p className="text-sm text-slate-500 dark:text-slate-400">{user.email}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {user.roles.map((r) => (
                    <Badge key={r} variant={r === "SUPER_ADMIN" ? "danger" : "default"}>
                      <Shield className="mr-1 h-3 w-3" />
                      {r}
                    </Badge>
                  ))}
                  <Badge variant="success">Hedef: {user.targetLevel}</Badge>
                </div>
              </div>
            </div>

            <Button variant="outline" size="sm" onClick={() => void logout()} className="gap-2">
              <LogOut className="h-4 w-4" />
              Güvenli Çıkış
            </Button>
          </div>

          {/* Quick Stats Row */}
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl bg-slate-50 p-3.5 dark:bg-slate-800/70">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                <Flame className="h-4 w-4 text-orange-500" />
                Seri
              </div>
              <p className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
                {user.streakDays} gün
              </p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-3.5 dark:bg-slate-800/70">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                <CalendarCheck className="h-4 w-4 text-brand-500" />
                Katıldığı Etkinlik
              </div>
              <p className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
                {attendedEvents.length}
              </p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-3.5 dark:bg-slate-800/70">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                <Gamepad2 className="h-4 w-4 text-[#4D8DBA]" />
                Oyun Oturumu
              </div>
              <p className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
                {myGameResults.length}
              </p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-3.5 dark:bg-slate-800/70">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                <Award className="h-4 w-4 text-[#086288] dark:text-[#97D7FF]" />
                Ort. Doğruluk
              </div>
              <p className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
                %{avgAccuracy}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Editable Goals & Preferences */}
        <Card className="lg:col-span-2">
          <CardContent className="p-6">
            <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-white">
              <Target className="h-5 w-5 text-brand-600" />
              Öğrenme Hedeflerim & Profil Ayarları
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Hedef seviyeniz ve ilk 3 aylık hedefiniz öğretmenlerinizin size uygun içerik önermesine
              yardımcı olur.
            </p>

            <form onSubmit={handleSaveProfile} className="mt-5 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Ad Soyad"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Hedef Seviye (CEFR)
                  </label>
                  <select
                    value={targetLevel}
                    onChange={(e) => setTargetLevel(e.target.value)}
                    className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  >
                    {LEVELS.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {lvl}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                  <Globe className="h-3.5 w-3.5 text-brand-500" />
                  Öğrenilmek İstenen Dil / Alan
                </label>
                <input
                  type="text"
                  value={targetLanguage}
                  onChange={(e) => setTargetLanguage(e.target.value)}
                  placeholder="Örn: İngilizce (İş & IELTS Speaking)"
                  className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  İlk 3 Ayda Ulaşmak İstediğim Hedef
                </label>
                <textarea
                  rows={3}
                  value={threeMonthGoal}
                  onChange={(e) => setThreeMonthGoal(e.target.value)}
                  placeholder="Örn: Toplantılarda akıcı İngilizce konuşmak ve B2 seviyesine çıkmak."
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>

              <div className="flex justify-end">
                <Button type="submit" variant="primary" isLoading={saving} disabled={saving}>
                  <Save className="mr-1.5 h-4 w-4" />
                  Değişiklikleri Kaydet
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Attended Events */}
        <Card>
          <CardContent className="p-6">
            <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-white">
              <CalendarCheck className="h-5 w-5 text-emerald-600" />
              Katıldığım Etkinlikler
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Veritabanına kaydedilmiş etkinlik geçmişiniz
            </p>

            <div className="mt-4 space-y-2.5">
              {attendedEvents.length === 0 ? (
                <p className="rounded-xl bg-slate-50 p-4 text-center text-sm text-slate-500 dark:bg-slate-800/50">
                  Henüz bir etkinliğe katılmadınız. Etkinlikler sekmesinden hemen katılabilirsiniz.
                </p>
              ) : (
                attendedEvents.map((evt) => (
                  <div
                    key={evt.id}
                    className="rounded-xl border border-slate-200/80 p-3 dark:border-slate-800"
                  >
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      {evt.title}
                    </p>
                    <div className="mt-1 flex items-center justify-between text-xs text-slate-500">
                      <span>{evt.creatorName}</span>
                      <Badge variant="outline">{evt.topic}</Badge>
                    </div>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
