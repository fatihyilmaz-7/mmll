"use client";

import * as React from "react";
import { AlertTriangle, Download, Shield, Trash2 } from "lucide-react";
import { Button, Card, Input, useToast } from "@/components/ui";

export default function PrivacySettingsPage() {
  const { addToast } = useToast();
  const [analyticsConsent, setAnalyticsConsent] = React.useState(true);
  const [marketingConsent, setMarketingConsent] = React.useState(false);
  const [recordingConsent, setRecordingConsent] = React.useState(false);
  const [savingConsents, setSavingConsents] = React.useState(false);

  const [deleteReason, setDeleteReason] = React.useState("");
  const [confirmText, setConfirmText] = React.useState("");
  const [deleting, setDeleting] = React.useState(false);

  const handleSaveConsents = async () => {
    setSavingConsents(true);
    try {
      const res = await fetch("/api/me/consents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          consents: [
            { consentType: "essential", granted: true },
            { consentType: "analytics", granted: analyticsConsent },
            { consentType: "marketing", granted: marketingConsent },
            { consentType: "audio_recording", granted: recordingConsent },
          ],
        }),
      });
      if (res.ok) {
        addToast("KVKK / GDPR rıza tercihleriniz kaydedildi.", "success");
      } else {
        localStorage.setItem(
          "langroom_consents",
          JSON.stringify({ analytics: analyticsConsent, marketing: marketingConsent, recording: recordingConsent })
        );
        addToast("Rıza tercihleriniz yerel olarak kaydedildi.", "info");
      }
    } finally {
      setSavingConsents(false);
    }
  };

  const handleExportData = () => {
    window.open("/api/me/export", "_blank");
    addToast("Kişisel veri arşiviniz indiriliyor.", "info");
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (confirmText !== "DELETE") {
      addToast("Onaylamak için kutuya büyük harflerle DELETE yazınız.", "error");
      return;
    }
    setDeleting(true);
    try {
      const res = await fetch("/api/me/delete-account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: deleteReason.trim() || undefined, confirmText }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        addToast(data.message || "Hesap silme talebi oluşturuldu.", "warning");
      } else {
        addToast(data.error || "İşlem gerçekleştirilemedi.", "error");
      }
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="flex items-center gap-1.5 text-lg font-bold text-slate-900 dark:text-white">
          <Shield className="h-5 w-5 text-emerald-600" />
          Gizlilik & KVKK / GDPR Merkezi
        </h1>
        <p className="text-[11px] text-slate-500">
          Kişisel veri taşınabilirliği, açık rıza yönetimi ve unutulma hakkı kontrolleri
        </p>
      </div>

      {/* Consents */}
      <Card className="p-4 space-y-3">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white">Açık Rıza Tercihleri</h2>
        <div className="space-y-2.5 text-xs">
          <label className="flex items-center justify-between gap-2">
            <span>Zorunlu Oturum ve Güvenlik Çerezleri</span>
            <input type="checkbox" checked disabled className="h-4 w-4" />
          </label>
          <label className="flex items-center justify-between gap-2">
            <span>Öğrenme Analitiği ve Performans Telemetrisi</span>
            <input
              type="checkbox"
              checked={analyticsConsent}
              onChange={(e) => setAnalyticsConsent(e.target.checked)}
              className="h-4 w-4"
            />
          </label>
          <label className="flex items-center justify-between gap-2">
            <span>Speaking Club Güvenlik Kayıt Rızası</span>
            <input
              type="checkbox"
              checked={recordingConsent}
              onChange={(e) => setRecordingConsent(e.target.checked)}
              className="h-4 w-4"
            />
          </label>
          <label className="flex items-center justify-between gap-2">
            <span>Etkinlik ve Duyuru E-postaları</span>
            <input
              type="checkbox"
              checked={marketingConsent}
              onChange={(e) => setMarketingConsent(e.target.checked)}
              className="h-4 w-4"
            />
          </label>
        </div>
        <Button size="sm" onClick={() => void handleSaveConsents()} disabled={savingConsents}>
          {savingConsents ? "Kaydediliyor..." : "Rıza Tercihlerini Kaydet"}
        </Button>
      </Card>

      {/* Data Export */}
      <Card className="p-4 space-y-2.5">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white">Verilerimi İndir (KVKK md. 11 / GDPR Art. 20)</h2>
        <p className="text-xs text-slate-500">
          Profil bilgileriniz, oyun oturumlarınız, rozetleriniz ve rıza kayıtlarınızın tam JSON kopyasını indirebilirsiniz.
        </p>
        <Button variant="outline" size="sm" onClick={handleExportData} className="gap-1.5">
          <Download className="h-4 w-4" />
          JSON Veri Arşivimi İndir
        </Button>
      </Card>

      {/* Account Deletion */}
      <Card className="border-rose-200 bg-rose-50/40 p-4 space-y-3 dark:border-rose-900 dark:bg-rose-950/20">
        <div className="flex items-start gap-2">
          <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
          <div>
            <h2 className="text-sm font-bold text-rose-700 dark:text-rose-300">
              Hesabımı Kalıcı Olarak Sil (Unutulma Hakkı)
            </h2>
            <p className="text-xs text-rose-600/80 dark:text-rose-300/80 mt-0.5">
              Talebiniz alındığında tüm aktif oturumlarınız kapatılır ve 30 gün içinde kişisel verileriniz kalıcı olarak silinir.
            </p>
          </div>
        </div>
        <form onSubmit={handleDeleteAccount} className="space-y-2.5">
          <Input
            label="Ayrılma Nedeni (Opsiyonel)"
            value={deleteReason}
            onChange={(e) => setDeleteReason(e.target.value)}
            placeholder="Geliştirmemize yardımcı olacak kısa bir not..."
          />
          <Input
            label="Onaylamak için 'DELETE' yazın"
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            placeholder="DELETE"
            required
          />
          <Button type="submit" variant="danger" size="sm" disabled={deleting} className="gap-1.5">
            <Trash2 className="h-4 w-4" />
            {deleting ? "İşleniyor..." : "Hesap Silme Talebi Oluştur"}
          </Button>
        </form>
      </Card>
    </div>
  );
}
