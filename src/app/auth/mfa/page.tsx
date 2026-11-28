"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface Factor {
  id: string;
  status: "verified" | "unverified";
  friendly_name?: string;
  factor_type: string;
}

export default function MFAPage() {
  const [factors, setFactors] = useState<Factor[]>([]);
  const [loading, setLoading] = useState(true);
  const [enrolling, setEnrolling] = useState(false);
  const [enrolledData, setEnrolledData] = useState<{
    id: string;
    totp: { qr_code: string; secret: string; uri: string };
  } | null>(null);
  const [code, setCode] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const fetchFactors = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/auth/mfa/factors");
      if (res.ok) {
        const data = await res.json();
        setFactors(data.factors || []);
      }
    } catch {
      setError("Faktör listesi yüklenemedi.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFactors();
  }, []);

  const handleStartEnroll = async () => {
    setError(null);
    setSuccess(null);
    setEnrolling(true);

    try {
      const res = await fetch("/api/auth/mfa/enroll", { method: "POST" });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "2FA kaydı başlatılamadı.");
        return;
      }

      setEnrolledData(data);
    } catch {
      setError("Sunucuya bağlanılamadı.");
    } finally {
      setEnrolling(false);
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!enrolledData || code.length !== 6) return;

    setError(null);
    setSuccess(null);
    setVerifying(true);

    try {
      const res = await fetch("/api/auth/mfa/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ factorId: enrolledData.id, code }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Kod doğrulanamadı.");
        return;
      }

      setSuccess("İki adımlı doğrulama (2FA) başarıyla etkinleştirildi!");
      setEnrolledData(null);
      setCode("");
      fetchFactors();
    } catch {
      setError("Doğrulama sırasında hata oluştu.");
    } finally {
      setVerifying(false);
    }
  };

  const handleUnenroll = async (factorId: string) => {
    if (!confirm("2FA korumasını kaldırmak istediğinize emin misiniz?")) return;

    setError(null);
    setSuccess(null);

    try {
      const res = await fetch("/api/auth/mfa/unenroll", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ factorId }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "2FA kaldırılamadı.");
        return;
      }

      setSuccess("2FA koruması kaldırıldı.");
      fetchFactors();
    } catch {
      setError("İşlem sırasında hata oluştu.");
    }
  };

  const verifiedFactors = factors.filter((f) => f.status === "verified");

  return (
    <div className="container max-w-xl mx-auto py-8 px-4">
      <Card className="p-6">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>İki Adımlı Doğrulama (2FA / TOTP)</CardTitle>
            <Badge variant={verifiedFactors.length > 0 ? "success" : "warning"}>
              {verifiedFactors.length > 0 ? "Etkin" : "Devre Dışı"}
            </Badge>
          </div>
          <CardDescription>
            Google Authenticator, Microsoft Authenticator veya 1Password gibi bir TOTP uygulaması
            ile hesabınızı güvenceye alın.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-6">
          {error && <div className="p-3 text-sm text-danger-600 bg-danger-50 rounded-lg">{error}</div>}
          {success && <div className="p-3 text-sm text-success-600 bg-success-50 rounded-lg">{success}</div>}

          {/* Enrolled factors list */}
          {verifiedFactors.length > 0 && !enrolledData && (
            <div className="space-y-3">
              <h4 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                Kayıtlı Doğrulayıcılar
              </h4>
              {verifiedFactors.map((f) => (
                <div
                  key={f.id}
                  className="flex items-center justify-between p-3 border rounded-xl dark:border-slate-800"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-lg">📱</span>
                    <div>
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                        {f.friendly_name || "Authenticator App"}
                      </p>
                      <p className="text-xs text-slate-500">TOTP Zaman Bazlı Kod</p>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-danger-500 hover:text-danger-600"
                    onClick={() => handleUnenroll(f.id)}
                  >
                    Kaldır
                  </Button>
                </div>
              ))}
            </div>
          )}

          {/* Enroll flow */}
          {!enrolledData ? (
            <div className="pt-2">
              <Button
                variant="primary"
                onClick={handleStartEnroll}
                isLoading={enrolling}
                disabled={loading || enrolling}
                className="w-full"
              >
                {verifiedFactors.length > 0
                  ? "Yeni Bir Doğrulayıcı Ekle"
                  : "İki Adımlı Doğrulamayı Etkinleştir"}
              </Button>
            </div>
          ) : (
            <div className="space-y-4 border-t pt-4 dark:border-slate-800">
              <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                1. QR Kodunu Tarayın
              </h4>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Doğrulayıcı uygulamanızı açın ve aşağıdaki QR kodu tarayın ya da gizli anahtarı elle girin:
              </p>

              {enrolledData.totp.qr_code && (
                <div className="flex justify-center p-4 bg-white rounded-xl border max-w-[220px] mx-auto">
                  <Image
                    src={enrolledData.totp.qr_code}
                    alt="2FA QR Code"
                    width={180}
                    height={180}
                    unoptimized
                    className="w-full h-auto"
                  />
                </div>
              )}

              <div className="bg-slate-50 dark:bg-slate-900 p-3 rounded-xl border text-center dark:border-slate-800">
                <p className="text-xs text-slate-500 mb-1">Manuel Kurulum Anahtarı:</p>
                <code className="text-xs font-mono font-bold tracking-wider text-primary-600 dark:text-primary-400 select-all">
                  {enrolledData.totp.secret}
                </code>
              </div>

              <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 pt-2">
                2. 6 Haneli Kodu Doğrulayın
              </h4>
              <form onSubmit={handleVerify} className="space-y-3">
                <Input
                  label="Doğrulama Kodu"
                  type="text"
                  maxLength={6}
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                  placeholder="123456"
                  required
                />
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="flex-1"
                    onClick={() => setEnrolledData(null)}
                  >
                    İptal
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    className="flex-1"
                    isLoading={verifying}
                    disabled={code.length !== 6 || verifying}
                  >
                    Doğrula ve Kaydet
                  </Button>
                </div>
              </form>
            </div>
          )}
        </CardContent>

        <CardFooter className="justify-center border-t pt-4 dark:border-slate-800">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Öğretmen ve Yönetici rolleri için 2FA etkinleştirilmesi güvenlik politikamız gereği zorunludur.
          </p>
        </CardFooter>
      </Card>
    </div>
  );
}
