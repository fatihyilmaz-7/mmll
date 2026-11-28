"use client";

import { useEffect, useState } from "react";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface SessionItem {
  id: string;
  family_id: string;
  device_info: {
    os?: string;
    browser?: string;
    device?: string;
  };
  ip: string | null;
  user_agent: string | null;
  created_at: string;
  last_used_at: string;
  is_current: boolean;
}

export default function SessionsPage() {
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [revoking, setRevoking] = useState<string | null>(null);
  const [revokingAll, setRevokingAll] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const fetchSessions = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/auth/sessions");
      if (res.ok) {
        const data = await res.json();
        setSessions(data.sessions || []);
      }
    } catch {
      setError("Oturumlar yüklenirken hata oluştu.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSessions();
  }, []);

  const handleRevokeSingle = async (sessionId: string) => {
    if (!confirm("Bu cihaz oturumunu sonlandırmak istediğinize emin misiniz?")) return;
    setRevoking(sessionId);
    setError(null);
    setSuccess(null);

    try {
      const res = await fetch("/api/auth/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Oturum sonlandırılamadı.");
        return;
      }
      setSuccess("Cihaz oturumu başarıyla kapatıldı.");
      fetchSessions();
    } catch {
      setError("İşlem sırasında hata oluştu.");
    } finally {
      setRevoking(null);
    }
  };

  const handleRevokeAllOther = async () => {
    const currentSession = sessions.find((s) => s.is_current);
    if (!confirm("Diğer tüm cihazlardaki oturumları kapatmak istediğinize emin misiniz?")) return;
    setRevokingAll(true);
    setError(null);
    setSuccess(null);

    try {
      const res = await fetch("/api/auth/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          revokeAllOther: true,
          sessionId: currentSession?.id,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Oturumlar kapatılamadı.");
        return;
      }
      setSuccess("Diğer tüm cihaz oturumları kapatıldı.");
      fetchSessions();
    } catch {
      setError("İşlem sırasında hata oluştu.");
    } finally {
      setRevokingAll(false);
    }
  };

  const getDeviceIcon = (userAgent: string | null) => {
    if (!userAgent) return "💻";
    const ua = userAgent.toLowerCase();
    if (ua.includes("mobile") || ua.includes("android") || ua.includes("iphone")) {
      return "📱";
    }
    if (ua.includes("tablet") || ua.includes("ipad")) {
      return "📟";
    }
    return "💻";
  };

  return (
    <div className="container max-w-2xl mx-auto py-8 px-4">
      <Card className="p-6">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Cihaz ve Oturum Yönetimi</CardTitle>
            <Badge variant="outline">Maks. 3 Cihaz</Badge>
          </div>
          <CardDescription>
            Hesabınızın açık olduğu aktif cihazları görüntüleyin ve şüpheli oturumları uzaktan kapatın.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          {error && <div className="p-3 text-sm text-danger-600 bg-danger-50 rounded-lg">{error}</div>}
          {success && <div className="p-3 text-sm text-success-600 bg-success-50 rounded-lg">{success}</div>}

          {loading ? (
            <div className="py-8 text-center text-sm text-slate-500">Oturumlar yükleniyor...</div>
          ) : sessions.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-500">Aktif oturum bulunamadı.</div>
          ) : (
            <div className="space-y-3">
              {sessions.map((s) => (
                <div
                  key={s.id}
                  className={`flex items-center justify-between p-4 border rounded-xl transition-colors ${
                    s.is_current
                      ? "border-primary-500/50 bg-primary-50/20 dark:border-primary-500/30"
                      : "dark:border-slate-800"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <span className="text-2xl mt-0.5">{getDeviceIcon(s.user_agent)}</span>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {s.device_info?.browser || "Web Tarayıcı"} • {s.device_info?.os || "Bilinmeyen İşletim Sistemi"}
                        </p>
                        {s.is_current && (
                          <Badge variant="success" className="text-[10px] px-1.5 py-0">
                            Bu Cihaz
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        IP: {s.ip || "Gizli"} • Son işlem: {new Date(s.last_used_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </p>
                    </div>
                  </div>

                  {!s.is_current && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-danger-500 hover:text-danger-600"
                      onClick={() => handleRevokeSingle(s.id)}
                      isLoading={revoking === s.id}
                      disabled={revoking !== null || revokingAll}
                    >
                      Çıkış Yap
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>

        {sessions.length > 1 && (
          <CardFooter className="border-t pt-4 dark:border-slate-800">
            <Button
              variant="outline"
              className="w-full text-danger-600 border-danger-200 hover:bg-danger-50 dark:border-danger-900"
              onClick={handleRevokeAllOther}
              isLoading={revokingAll}
              disabled={loading || revokingAll || revoking !== null}
            >
              Diğer Tüm Cihazlardan Çıkış Yap
            </Button>
          </CardFooter>
        )}
      </Card>
    </div>
  );
}
