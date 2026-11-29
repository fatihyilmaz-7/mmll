"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";

interface InvitationItem {
  id: string;
  role: "STUDENT" | "TEACHER";
  class_id: string | null;
  group_id: string | null;
  created_by: string;
  expires_at: string;
  used_at: string | null;
  created_at: string;
}

export default function TeacherInvitationsPage() {
  const [invitations, setInvitations] = useState<InvitationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [expiresInDays, setExpiresInDays] = useState(7);
  const [newInviteUrl, setNewInviteUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchInvitations = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/invitations");
      if (res.ok) {
        const data = await res.json();
        setInvitations(data.invitations || []);
      }
    } catch {
      setError("Davetiyeler yüklenirken hata oluştu.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInvitations();
  }, []);

  const handleCreateInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setError(null);
    setNewInviteUrl(null);

    try {
      const res = await fetch("/api/invitations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role: "STUDENT",
          expiresInDays: Number(expiresInDays),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Davetiye oluşturulamadı.");
        return;
      }

      setNewInviteUrl(data.invite_url);
      fetchInvitations();
    } catch {
      setError("Sunucuya bağlanılamadı.");
    } finally {
      setCreating(false);
    }
  };

  const copyToClipboard = (url: string) => {
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const getStatusBadge = (invite: InvitationItem) => {
    if (invite.used_at) {
      return <Badge variant="success">Kullanıldı</Badge>;
    }
    const isExpired = new Date(invite.expires_at) < new Date();
    if (isExpired) {
      return <Badge variant="danger">Süresi Doldu</Badge>;
    }
    return <Badge variant="warning">Bekliyor (Aktif)</Badge>;
  };

  return (
    <div className="container max-w-4xl mx-auto py-8 px-4 space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Öğrenci Davetiye Yönetimi
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Öğrencilerin platforma ve sınıflarınıza katılması için güvenli, tek kullanımlık davetiyeler oluşturun.
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/teacher/classes">
            <Button variant="outline" size="sm">
              Sınıflarım
            </Button>
          </Link>
          <Button variant="primary" onClick={() => setModalOpen(true)}>
            + Yeni Davetiye Oluştur
          </Button>
        </div>
      </div>

      {error && <div className="p-3 text-sm text-danger-600 bg-danger-50 rounded-lg">{error}</div>}

      <Card className="p-6">
        <CardHeader>
          <CardTitle>Oluşturulan Davetiyeler</CardTitle>
          <CardDescription>
            Tüm davetiye bağlantılarını, durumlarını ve son geçerlilik tarihlerini buradan takip edebilirsiniz.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="py-12 text-center text-sm text-slate-500">Davetiyeler yükleniyor...</div>
          ) : invitations.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">
              Henüz oluşturulmuş bir davetiye bulunmuyor. Yeni bir davetiye oluşturarak başlayın.
            </div>
          ) : (
            <div className="divide-y dark:divide-slate-800">
              {invitations.map((inv) => (
                <div
                  key={inv.id}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-slate-900 dark:text-slate-100">
                        {inv.role === "STUDENT" ? "🎓 Öğrenci Davetiyesi" : "👨‍🏫 Öğretmen Davetiyesi"}
                      </span>
                      {getStatusBadge(inv)}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Oluşturulma: {new Date(inv.created_at).toLocaleDateString()} • Son Geçerlilik:{" "}
                      {new Date(inv.expires_at).toLocaleDateString()}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        const baseUrl = window.location.origin;
                        copyToClipboard(`${baseUrl}/register?invite_id=${inv.id}`);
                      }}
                    >
                      {copied ? "Kopyalandı ✓" : "Bağlantıyı Kopyala"}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Modal for creating new invite */}
      <Modal
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setNewInviteUrl(null);
        }}
        title="Yeni Öğrenci Davetiyesi Oluştur"
        description="Öğrenciye gönderebileceğiniz tek kullanımlık güvenli bir kayıt bağlantısı üretir."
      >
        {!newInviteUrl ? (
          <form onSubmit={handleCreateInvite} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Geçerlilik Süresi (Gün)
              </label>
              <select
                value={expiresInDays}
                onChange={(e) => setExpiresInDays(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm border rounded-xl bg-white dark:bg-slate-900 dark:border-slate-800"
              >
                <option value={3}>3 Gün</option>
                <option value={7}>7 Gün (Önerilen)</option>
                <option value={14}>14 Gün</option>
                <option value={30}>30 Gün</option>
              </select>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                İptal
              </Button>
              <Button type="submit" variant="primary" isLoading={creating} disabled={creating}>
                Davetiye Oluştur
              </Button>
            </div>
          </form>
        ) : (
          <div className="space-y-4 pt-2">
            <div className="p-3 bg-success-50 dark:bg-success-950/30 border border-success-200 dark:border-success-800 rounded-xl text-xs text-success-800 dark:text-success-200">
              Davetiye başarıyla oluşturuldu! Bağlantıyı kopyalayarak öğrencinize iletin.
            </div>

            <div>
              <Input
                label="Kayıt Bağlantısı"
                readOnly
                value={newInviteUrl}
                onClick={(e) => (e.target as HTMLInputElement).select()}
              />
            </div>

            <div className="flex gap-2">
              <Button
                variant="primary"
                className="flex-1"
                onClick={() => copyToClipboard(newInviteUrl)}
              >
                {copied ? "Kopyalandı! ✓" : "Bağlantıyı Kopyala"}
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setNewInviteUrl(null);
                  setModalOpen(false);
                }}
              >
                Kapat
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
