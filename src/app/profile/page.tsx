"use client";

import * as React from "react";
import Link from "next/link";
import {
  Award,
  CalendarCheck,
  Camera,
  Flame,
  Gamepad2,
  Globe,
  Loader2,
  LogOut,
  PauseCircle,
  Pencil,
  Shield,
  Sparkles,
  Target,
  Trash2,
} from "lucide-react";
import { Badge, Button, Card, CardContent, useToast } from "@/components/ui";
import { usePlatform } from "@/lib/platform/platform-context";
import { getRankProgress, isExemptFromStudentRank } from "@/lib/ranks";
import {
  RankAvatarFrame,
  RankBanner,
  RankCrestSvg,
  RankShowcaseGrid,
} from "@/components/profile/rank-system";
import { ProfileEditSheet } from "@/components/profile/profile-edit-sheet";

export default function ProfilePage() {
  const { addToast } = useToast();
  const { data, loading, refresh, logout } = usePlatform();

  const [sheetOpen, setSheetOpen] = React.useState(false);
  const [sheetTab, setSheetTab] = React.useState<"info" | "account">("info");
  const [uploadingAvatar, setUploadingAvatar] = React.useState(false);

  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  if (loading || !data) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-[#086288] dark:text-[#97D7FF]" />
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

  const rankProgress = getRankProgress(user.xpPoints);
  const isStaffMember = isExemptFromStudentRank(user.roles);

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

  const openEditSheet = (tab: "info" | "account") => {
    setSheetTab(tab);
    setSheetOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Social-Media Profile Header with Dynamic Rank Banner & Framed Avatar */}
      <div className="studio-card overflow-hidden p-0">
        <RankBanner xpPoints={user.xpPoints} roles={user.roles} />

        <div className="px-5 pb-6 sm:px-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:gap-5">
              <div className="relative z-10 -mt-12 w-fit shrink-0 sm:-mt-14">
                <RankAvatarFrame rank={rankProgress.current} isStaffMember={isStaffMember}>
                  {user.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={user.avatarUrl}
                      alt={user.name}
                      className="h-24 w-24 rounded-full border-4 border-white object-cover dark:border-[#051F2E] sm:h-28 sm:w-28"
                    />
                  ) : (
                    <div className="flex h-24 w-24 items-center justify-center rounded-full border-4 border-white bg-[#086288] text-2xl font-black text-[#FFEFC4] dark:border-[#051F2E] sm:h-28 sm:w-28">
                      {initials}
                    </div>
                  )}
                </RankAvatarFrame>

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
                  className="absolute bottom-1 right-1 z-20 flex h-9 w-9 items-center justify-center rounded-full bg-[#086288] text-[#FFEFC4] shadow-md ring-2 ring-white transition hover:bg-[#4D8DBA] dark:ring-[#051F2E]"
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

              <div className="min-w-0 pt-1 sm:pb-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl font-black text-slate-900 dark:text-white sm:text-2xl">
                    {user.name}
                  </h1>
                  {!isStaffMember ? <RankCrestSvg rank={rankProgress.current} size={24} /> : null}
                </div>

                {/* No raw email displayed publicly — staff see Staff Role + Language, students see Rank + Language */}
                <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs font-semibold text-[#086288] dark:text-[#97D7FF]">
                  <span>
                    {isStaffMember
                      ? "Eğitmen & Yönetim Hesabı"
                      : `Seviye ${rankProgress.current.level}: ${rankProgress.current.name}`}
                  </span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1">
                    <Globe className="h-3.5 w-3.5" />
                    {user.targetLanguage}
                  </span>
                </p>

                <div className="mt-2 flex flex-wrap gap-1.5">
                  {user.roles.map((r) => (
                    <Badge key={r} variant={r === "SUPER_ADMIN" ? "danger" : "default"}>
                      <Shield className="mr-1 h-3 w-3" />
                      {r}
                    </Badge>
                  ))}
                  {!isStaffMember ? (
                    <Badge variant="success">
                      {user.currentLevel} → {user.targetLevel}
                    </Badge>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="primary"
                size="sm"
                onClick={() => openEditSheet("info")}
                className="gap-1.5"
              >
                <Pencil className="h-3.5 w-3.5" />
                Profili Düzenle
              </Button>
              <Button variant="outline" size="sm" onClick={() => void logout()} className="gap-1.5">
                <LogOut className="h-4 w-4" />
                Çıkış Yap
              </Button>
            </div>
          </div>

          {/* Quick Stats Row (no XP bar in profile) */}
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border border-[#4D8DBA]/20 bg-[#F4F9FD] p-3.5 dark:border-[#97D7FF]/12 dark:bg-[#03141E]/80">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-[#97D7FF]">
                <Flame className="h-4 w-4 text-amber-500" />
                Seri
              </div>
              <p className="mt-1 text-xl font-black text-slate-900 dark:text-white">
                {user.streakDays} gün
              </p>
            </div>
            <div className="rounded-2xl border border-[#4D8DBA]/20 bg-[#F4F9FD] p-3.5 dark:border-[#97D7FF]/12 dark:bg-[#03141E]/80">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-[#97D7FF]">
                <CalendarCheck className="h-4 w-4 text-[#086288] dark:text-[#97D7FF]" />
                Katıldığı Etkinlik
              </div>
              <p className="mt-1 text-xl font-black text-slate-900 dark:text-white">
                {attendedEvents.length}
              </p>
            </div>
            <div className="rounded-2xl border border-[#4D8DBA]/20 bg-[#F4F9FD] p-3.5 dark:border-[#97D7FF]/12 dark:bg-[#03141E]/80">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-[#97D7FF]">
                <Gamepad2 className="h-4 w-4 text-[#4D8DBA]" />
                Oyun Oturumu
              </div>
              <p className="mt-1 text-xl font-black text-slate-900 dark:text-white">
                {myGameResults.length}
              </p>
            </div>
            <div className="rounded-2xl border border-[#4D8DBA]/20 bg-[#FFEFC4]/55 p-3.5 dark:border-[#FFEFC4]/25 dark:bg-[#FFEFC4]/10">
              <div className="flex items-center gap-2 text-xs font-medium text-[#086288] dark:text-[#FFEFC4]">
                <Award className="h-4 w-4" />
                Ort. Doğruluk
              </div>
              <p className="mt-1 text-xl font-black text-[#086288] dark:text-[#FFEFC4]">
                %{avgAccuracy}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Automatic 10-Level Rank Roadmap (Students only) */}
      {!isStaffMember ? (
        <Card className="p-5 sm:p-6">
          <RankShowcaseGrid xpPoints={user.xpPoints} />
        </Card>
      ) : null}

      {/* Goals Summary, Attended Events & Freeze / Destroy Controls */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Learning Goal + Active Perk Card */}
        <Card className="lg:col-span-2">
          <CardContent className="space-y-4 p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900 dark:text-white">
                <Target className="h-5 w-5 text-[#086288] dark:text-[#97D7FF]" />
                Öğrenme Hedeflerim
              </h2>
              <Button size="sm" variant="subtle" onClick={() => openEditSheet("info")} className="gap-1.5">
                <Pencil className="h-3.5 w-3.5" />
                Aşağıdan Düzenle
              </Button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-[#4D8DBA]/20 bg-[#F4F9FD] p-3.5 dark:border-[#97D7FF]/12 dark:bg-[#03141E]/80">
                <p className="text-[11px] font-bold uppercase text-[#4D8DBA] dark:text-[#97D7FF]">
                  Hedef Dil & Seviye
                </p>
                <p className="mt-1 text-sm font-extrabold text-slate-900 dark:text-white">
                  {user.targetLanguage} · {user.targetLevel}
                </p>
              </div>
              <div className="rounded-2xl border border-[#4D8DBA]/20 bg-[#FFEFC4]/55 p-3.5 dark:border-[#FFEFC4]/25 dark:bg-[#FFEFC4]/10">
                <p className="flex items-center gap-1 text-[11px] font-bold uppercase text-[#086288] dark:text-[#FFEFC4]">
                  <Sparkles className="h-3.5 w-3.5" />
                  {isStaffMember ? "Kadro Yetki Durumu" : `Aktif Rütbe Avantajın (${rankProgress.current.name})`}
                </p>
                <p className="mt-1 text-xs font-semibold text-[#062B3D] dark:text-[#FFEFC4]">
                  {isStaffMember
                    ? "Eğitmen & yönetici hesaplarında öğrenci rütbe seviyesi bulunmaz; öğrencilere yönetim ve öğretmen panelinden XP verebilirsiniz."
                    : rankProgress.current.perk}
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-[#4D8DBA]/20 bg-white/80 p-4 dark:border-[#97D7FF]/12 dark:bg-[#03141E]/60">
              <p className="text-xs font-bold text-[#086288] dark:text-[#97D7FF]">
                İlk 3 Aylık Hedefim
              </p>
              <p className="mt-1 text-sm text-slate-700 dark:text-[#B9DCF2]">
                {user.threeMonthGoal ||
                  "Henüz 3 aylık hedef eklenmedi. 'Profili Düzenle' butonuna basarak belirleyebilirsiniz."}
              </p>
            </div>

            {/* Direct Account Freeze & Destroy Quick Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-500/25 bg-rose-50/50 p-4 dark:border-rose-500/25 dark:bg-rose-950/20">
              <div>
                <p className="text-xs font-extrabold text-slate-900 dark:text-white">
                  Hesap Dondurma & Kalıcı Veri İmhası
                </p>
                <p className="text-[11px] text-slate-600 dark:text-slate-300">
                  Hesabınızı 15 gün dondurabilir veya tüm kişisel bilgilerinizi kalıcı olarak yok edebilirsiniz.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => openEditSheet("account")}
                  className="gap-1.5 border-amber-500/50 text-amber-800 hover:bg-amber-100 dark:border-amber-400/40 dark:text-amber-300"
                >
                  <PauseCircle className="h-3.5 w-3.5" />
                  15 Gün Dondur
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => openEditSheet("account")}
                  className="gap-1.5"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Kişisel Verileri Yok Et
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Attended Events */}
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900 dark:text-white">
                <CalendarCheck className="h-5 w-5 text-[#086288] dark:text-[#97D7FF]" />
                Katıldığım Etkinlikler
              </h2>
              <Link
                href="/settings/privacy"
                className="text-[11px] font-bold text-[#4D8DBA] hover:underline dark:text-[#97D7FF]"
              >
                KVKK →
              </Link>
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-[#97D7FF]/80">
              Veritabanına kaydedilmiş etkinlik geçmişiniz
            </p>

            <div className="mt-4 space-y-2.5">
              {attendedEvents.length === 0 ? (
                <p className="rounded-xl bg-[#F4F9FD] p-4 text-center text-sm text-slate-500 dark:bg-[#03141E]/80 dark:text-[#B9DCF2]">
                  Henüz bir etkinliğe katılmadınız. Etkinlikler sekmesinden hemen katılabilirsiniz.
                </p>
              ) : (
                attendedEvents.map((evt) => (
                  <div
                    key={evt.id}
                    className="rounded-xl border border-[#4D8DBA]/25 p-3 dark:border-[#97D7FF]/15"
                  >
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      {evt.title}
                    </p>
                    <div className="mt-1 flex items-center justify-between text-xs text-slate-500 dark:text-[#97D7FF]">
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

      {/* Bottom Slide-Up Profile Edit & Freeze/Destroy Drawer */}
      <ProfileEditSheet
        open={sheetOpen}
        initialTab={sheetTab}
        onClose={() => setSheetOpen(false)}
      />
    </div>
  );
}
