"use client";

import * as React from "react";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  Camera,
  Globe,
  Loader2,
  PauseCircle,
  Save,
  ShieldAlert,
  Target,
  Trash2,
  UserCog,
  X,
} from "lucide-react";
import { Button, Input, useToast } from "@/components/ui";
import { usePlatform } from "@/lib/platform/platform-context";
import { cn } from "@/lib/utils";

const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;

export function ProfileEditSheet({
  open,
  initialTab = "info",
  onClose,
}: {
  open: boolean;
  initialTab?: "info" | "account";
  onClose: () => void;
}) {
  const { addToast } = useToast();
  const { data, refresh } = usePlatform();

  const [tab, setTab] = React.useState<"info" | "account">(initialTab);
  const [name, setName] = React.useState("");
  const [targetLevel, setTargetLevel] = React.useState("B1");
  const [targetLanguage, setTargetLanguage] = React.useState("English (British)");
  const [threeMonthGoal, setThreeMonthGoal] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [uploadingAvatar, setUploadingAvatar] = React.useState(false);

  // Account Freeze (15 days) & Data Purge states
  const [freezeConfirm, setFreezeConfirm] = React.useState("");
  const [freezeReason, setFreezeReason] = React.useState("");
  const [freezing, setFreezing] = React.useState(false);

  const [destroyConfirm, setDestroyConfirm] = React.useState("");
  const [destroyReason, setDestroyReason] = React.useState("");
  const [destroying, setDestroying] = React.useState(false);

  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const initOpenRef = React.useRef(false);

  React.useEffect(() => {
    if (!open) {
      initOpenRef.current = false;
      return;
    }
    setTab(initialTab);
    if (!initOpenRef.current && data?.user) {
      initOpenRef.current = true;
      setName(data.user.name);
      setTargetLevel(data.user.targetLevel || "B1");
      setTargetLanguage(data.user.targetLanguage || "English (British)");
      setThreeMonthGoal(data.user.threeMonthGoal || "");
      setFreezeConfirm("");
      setFreezeReason("");
      setDestroyConfirm("");
      setDestroyReason("");
    }
  }, [open, initialTab, data?.user]);

  if (!open || !data) return null;
  const { user } = data;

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
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleFreezeAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (freezeConfirm.trim().toUpperCase() !== "DONDUR") {
      addToast("Onaylamak için kutuya DONDUR yazınız.", "error");
      return;
    }
    setFreezing(true);
    try {
      const res = await fetch("/api/platform/account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "freeze_15_days",
          confirmText: "DONDUR",
          reason: freezeReason.trim() || undefined,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        addToast(json.error || "Hesap dondurulamadı.", "error");
        return;
      }
      addToast(json.message || "Hesabınız 15 gün donduruldu.", "warning");
      window.location.href = "/login";
    } finally {
      setFreezing(false);
    }
  };

  const handleDestroyPersonalData = async (e: React.FormEvent) => {
    e.preventDefault();
    if (destroyConfirm.trim().toUpperCase() !== "YOK ET") {
      addToast("Onaylamak için kutuya YOK ET yazınız.", "error");
      return;
    }
    setDestroying(true);
    try {
      const res = await fetch("/api/platform/account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "destroy_personal_data",
          confirmText: "YOK ET",
          reason: destroyReason.trim() || undefined,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        addToast(json.error || "İşlem tamamlanamadı.", "error");
        return;
      }
      addToast(json.message || "Kişisel bilgileriniz yok edildi.", "warning");
      window.location.href = "/login";
    } finally {
      setDestroying(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Profil ve Hesap Düzenle"
    >
      <button
        type="button"
        aria-label="Kapat"
        onClick={onClose}
        className="absolute inset-0 bg-[#03131D]/70 backdrop-blur-[3px]"
      />

      <motion.div
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        transition={{ type: "spring", damping: 32, stiffness: 320 }}
        className="relative flex h-[90vh] w-full flex-col overflow-hidden rounded-t-[28px] border-t border-[#4D8DBA]/30 bg-[#F4F9FD] shadow-2xl dark:border-[#97D7FF]/20 dark:bg-[#041824]"
      >
        <div className="flex justify-center pb-1 pt-2.5">
          <div className="h-1.5 w-14 rounded-full bg-[#4D8DBA]/40 dark:bg-[#97D7FF]/30" />
        </div>

        {/* Sheet Header */}
        <div className="flex items-center justify-between border-b border-[#4D8DBA]/20 px-4 py-3 dark:border-[#97D7FF]/15">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#086288] text-[#FFEFC4] shadow-sm">
              <UserCog className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                Profil Bilgileri & Hesap Yönetimi
              </h2>
              <p className="text-xs text-slate-600 dark:text-[#97D7FF]/80">
                Bilgilerini güncelle, hedeflerini belirle veya hesabını yönet
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-[#4D8DBA]/15 text-[#086288] hover:bg-[#4D8DBA]/25 dark:bg-[#086288]/50 dark:text-[#97D7FF]"
            aria-label="Kapat"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Sub-Tabs */}
        <div className="mx-auto w-full max-w-2xl px-4 pt-3">
          <div className="grid grid-cols-2 gap-1.5 rounded-full bg-[#4D8DBA]/12 p-1 dark:bg-[#051F2E]">
            <button
              type="button"
              onClick={() => setTab("info")}
              className={cn(
                "rounded-full py-2 text-xs font-extrabold transition",
                tab === "info"
                  ? "bg-[#086288] text-[#FFEFC4] shadow-sm dark:bg-[#4D8DBA] dark:text-white"
                  : "text-slate-600 hover:text-[#086288] dark:text-[#97D7FF]"
              )}
            >
              Kullanıcı Bilgilerim
            </button>
            <button
              type="button"
              onClick={() => setTab("account")}
              className={cn(
                "rounded-full py-2 text-xs font-extrabold transition",
                tab === "account"
                  ? "bg-rose-600 text-white shadow-sm"
                  : "text-slate-600 hover:text-rose-600 dark:text-[#97D7FF]"
              )}
            >
              Hesabı Dondur & Verileri Yok Et
            </button>
          </div>
        </div>

        {/* Scrollable Sheet Content */}
        <div className="mx-auto w-full max-w-2xl flex-1 space-y-5 overflow-y-auto px-4 py-5 pb-14">
          {tab === "info" ? (
            <form onSubmit={handleSaveProfile} className="space-y-4">
              {/* Avatar picker row */}
              <div className="flex items-center gap-4 rounded-2xl border border-[#4D8DBA]/25 bg-white/90 p-4 dark:border-[#97D7FF]/15 dark:bg-[#062435]">
                {user.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={user.avatarUrl}
                    alt={user.name}
                    className="h-16 w-16 rounded-full object-cover ring-2 ring-[#4D8DBA]"
                  />
                ) : (
                  <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#086288] text-lg font-black text-[#FFEFC4]">
                    {initials}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    Profil Fotoğrafı
                  </p>
                  <p className="text-xs text-slate-500 dark:text-[#97D7FF]/75">
                    PNG, JPG veya WebP yükleyebilirsiniz.
                  </p>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={handleAvatarUpload}
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={uploadingAvatar}
                  onClick={() => fileInputRef.current?.click()}
                  className="gap-1.5"
                >
                  {uploadingAvatar ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Camera className="h-3.5 w-3.5" />
                  )}
                  Değiştir
                </Button>
              </div>

              <div className="rounded-2xl border border-[#4D8DBA]/25 bg-white/90 p-4 space-y-4 dark:border-[#97D7FF]/15 dark:bg-[#062435]">
                <h3 className="flex items-center gap-2 text-sm font-extrabold text-[#086288] dark:text-[#FFEFC4]">
                  <Target className="h-4 w-4" />
                  Öğrenme Hedeflerim & Kimlik
                </h3>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Input
                    label="Ad Soyad"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-[#97D7FF]">
                      Hedef Seviye (CEFR)
                    </label>
                    <select
                      value={targetLevel}
                      onChange={(e) => setTargetLevel(e.target.value)}
                      className="h-11 w-full rounded-[14px] border border-[#4D8DBA]/30 bg-white px-3 text-sm font-medium text-slate-900 dark:border-[#97D7FF]/20 dark:bg-[#041824] dark:text-white"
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
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-[#97D7FF]">
                    <Globe className="h-3.5 w-3.5" />
                    Öğrenilmek İstenen Dil / Alan
                  </label>
                  <input
                    type="text"
                    value={targetLanguage}
                    onChange={(e) => setTargetLanguage(e.target.value)}
                    placeholder="Örn: English (British) · IELTS Speaking"
                    className="h-11 w-full rounded-[14px] border border-[#4D8DBA]/30 bg-white px-3.5 text-sm text-slate-900 dark:border-[#97D7FF]/20 dark:bg-[#041824] dark:text-white"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-[#97D7FF]">
                    İlk 3 Ayda Ulaşmak İstediğim Hedef
                  </label>
                  <textarea
                    rows={3}
                    value={threeMonthGoal}
                    onChange={(e) => setThreeMonthGoal(e.target.value)}
                    placeholder="Örn: Toplantılarda akıcı İngilizce konuşmak ve B2 seviyesine çıkmak."
                    className="w-full rounded-[14px] border border-[#4D8DBA]/30 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-[#97D7FF]/20 dark:bg-[#041824] dark:text-white"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-1">
                  <Button type="button" variant="ghost" onClick={onClose}>
                    Vazgeç
                  </Button>
                  <Button type="submit" variant="primary" isLoading={saving} disabled={saving}>
                    <Save className="mr-1.5 h-4 w-4" />
                    Değişiklikleri Kaydet
                  </Button>
                </div>
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              {/* Option 1: Freeze Account for 15 Days */}
              <form
                onSubmit={handleFreezeAccount}
                className="space-y-3 rounded-2xl border border-amber-400/45 bg-amber-50/75 p-4 dark:border-amber-500/35 dark:bg-amber-950/25"
              >
                <div className="flex items-start gap-2.5">
                  <PauseCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
                  <div>
                    <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                      Hesabımı 15 Gün Dondur
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      Hesabınız 15 gün boyunca geçici olarak pasifleştirilir; ders ve oyun ilerlemeniz
                      silinmeden korunur. İsterseniz giriş ekranından dondurmayı erken kaldırabilirsiniz.
                    </p>
                  </div>
                </div>

                <Input
                  label="Nedeni (Opsiyonel)"
                  value={freezeReason}
                  onChange={(e) => setFreezeReason(e.target.value)}
                  placeholder="Örn: Sınav / tatil nedeniyle 15 gün ara"
                />

                <Input
                  label="Onaylamak için büyük harflerle DONDUR yazın"
                  value={freezeConfirm}
                  onChange={(e) => setFreezeConfirm(e.target.value)}
                  placeholder="DONDUR"
                  required
                />

                <div className="flex justify-end">
                  <Button
                    type="submit"
                    variant="outline"
                    disabled={freezing}
                    isLoading={freezing}
                    className="gap-1.5 border-amber-500/50 text-amber-800 hover:bg-amber-100 dark:border-amber-400/40 dark:text-amber-300 dark:hover:bg-amber-950/50"
                  >
                    <PauseCircle className="h-4 w-4" />
                    Hesabımı 15 Gün Dondur
                  </Button>
                </div>
              </form>

              {/* Option 2: Destroy Personal Data & Delete Account */}
              <form
                onSubmit={handleDestroyPersonalData}
                className="space-y-3 rounded-2xl border border-rose-500/40 bg-rose-50/75 p-4 dark:border-rose-500/35 dark:bg-rose-950/30"
              >
                <div className="flex items-start gap-2.5">
                  <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
                  <div>
                    <h3 className="text-sm font-extrabold text-rose-700 dark:text-rose-300">
                      Kişisel Bilgilerimi Yok Et & Hesabımı Sil
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-rose-700/90 dark:text-rose-200/85">
                      Adınız, e-postanız, profil fotoğrafınız, mesajlarınız, oyun/ders kayıtlarınız
                      ve tüm kişisel verileriniz kalıcı olarak yok edilir. Bu işlem geri alınamaz.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2 rounded-xl border border-rose-500/25 bg-white/80 p-2.5 text-[11px] text-rose-700 dark:bg-rose-950/50 dark:text-rose-200">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>
                    Onayladığınız anda tüm oturumlarınız kapatılır ve kişisel bilgileriniz anında
                    temizlenir.
                  </span>
                </div>

                <Input
                  label="Ayrılma Nedeni (Opsiyonel)"
                  value={destroyReason}
                  onChange={(e) => setDestroyReason(e.target.value)}
                  placeholder="Geri bildiriminiz..."
                />

                <Input
                  label="Kalıcı imha için büyük harflerle YOK ET yazın"
                  value={destroyConfirm}
                  onChange={(e) => setDestroyConfirm(e.target.value)}
                  placeholder="YOK ET"
                  required
                />

                <div className="flex justify-end">
                  <Button
                    type="submit"
                    variant="danger"
                    disabled={destroying}
                    isLoading={destroying}
                    className="gap-1.5"
                  >
                    <Trash2 className="h-4 w-4" />
                    Kişisel Bilgilerimi Yok Et & Sil
                  </Button>
                </div>
              </form>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}
