"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  Calendar,
  Loader2,
  Shield,
  Users,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Badge, Button, Card, CardContent } from "@/components/ui";
import { usePlatform } from "@/lib/platform/platform-context";

export default function TeacherDashboardPage() {
  const { data, loading, isStaff, isSuperAdmin } = usePlatform();

  if (loading || !data) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-brand-500" />
      </div>
    );
  }

  if (!isStaff) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-14 text-center">
          <Shield className="h-10 w-10 text-rose-500" />
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">Yetkisiz Erişim</h1>
          <p className="text-sm text-slate-500">
            Öğretmen paneli yalnızca öğretmen ve SuperAdmin hesapları için açıktır.
          </p>
        </CardContent>
      </Card>
    );
  }

  const { classes, visibleStudents, staffGameResults, speakingRooms, permissions, events } = data;
  const spamList = speakingRooms.flatMap((r) =>
    r.spamReports.map((sr) => ({ ...sr, roomTitle: r.title }))
  );

  const avgAccuracy =
    staffGameResults.length > 0
      ? Math.round(
          staffGameResults.reduce((sum, g) => sum + g.accuracyPct, 0) / staffGameResults.length
        )
      : 0;

  const byStudent = new Map<string, { name: string; total: number; sum: number }>();
  for (const r of staffGameResults) {
    const cur = byStudent.get(r.userId) || { name: r.userName, total: 0, sum: 0 };
    cur.total += 1;
    cur.sum += r.accuracyPct;
    byStudent.set(r.userId, cur);
  }
  const chartData = Array.from(byStudent.values()).map((v) => ({
    name: v.name.split(" ")[0],
    accuracy: Math.round(v.sum / v.total),
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Öğretmen Kontrol Paneli
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {isSuperAdmin
              ? "Hem Öğretmen hem SuperAdmin rolüyle tüm sınıfları ve öğrencileri kesintisiz görüyorsunuz."
              : `Kendi sınıflarınızdaki öğrencilerin performansı (SuperAdmin yetki profili: ${permissions.profileName}, pencere: ${permissions.metricsWindowDays} gün).`}
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/teacher/classes">
            <Button variant="outline" size="sm">
              Sınıflarım
            </Button>
          </Link>
          <Link href="/events">
            <Button variant="primary" size="sm">
              Etkinlik Yönetimi
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Görünür Öğrenci</span>
              <Users className="h-4 w-4 text-brand-500" />
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
              {visibleStudents.length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Sınıflarım</span>
              <BookOpen className="h-4 w-4 text-[#086288] dark:text-[#97D7FF]" />
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
              {classes.length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Aktif Etkinlik</span>
              <Calendar className="h-4 w-4 text-emerald-500" />
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
              {events.length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Ort. Oyun Başarısı</span>
              <BarChart3 className="h-4 w-4 text-[#4D8DBA]" />
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
              {permissions.canViewGameMetrics ? `%${avgAccuracy}` : "Kısıtlı"}
            </p>
          </CardContent>
        </Card>
      </div>

      {permissions.canViewGameMetrics ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardContent className="p-5">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Öğrenci Bazlı Doğruluk (%)
              </h2>
              <div className="mt-4 h-60 w-full">
                {chartData.length === 0 ? (
                  <div className="flex h-full items-center justify-center text-sm text-slate-400">
                    Henüz oyun kaydı yok.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                      <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Bar dataKey="accuracy" name="Doğruluk %" fill="#086288" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Son Öğrenci Oyun Kayıtları
              </h2>
              <div className="mt-3 max-h-60 space-y-2 overflow-y-auto pr-1">
                {staffGameResults.length === 0 ? (
                  <p className="text-sm text-slate-400">Kayıtlı sonuç bulunamadı.</p>
                ) : (
                  staffGameResults.slice(0, 15).map((r) => (
                    <div
                      key={r.id}
                      className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-xs dark:border-slate-800 dark:bg-slate-800/50"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-slate-900 dark:text-white">
                          {r.summaryText}
                        </span>
                        <Badge variant={r.accuracyPct >= 70 ? "success" : "warning"}>
                          %{r.accuracyPct}
                        </Badge>
                      </div>
                      {permissions.canViewErrorDetails && r.mistakes.length > 0 && (
                        <p className="mt-1 text-rose-600 dark:text-rose-400">
                          Hatalar: {r.mistakes.join(" • ")}
                        </p>
                      )}
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      ) : (
        <Card>
          <CardContent className="p-6 text-sm text-slate-500">
            SuperAdmin tarafından oyun metriklerini görüntüleme yetkiniz kısıtlanmıştır.
          </CardContent>
        </Card>
      )}

      {spamList.length > 0 && (
        <Card>
          <CardContent className="p-5">
            <h2 className="flex items-center gap-2 text-base font-bold text-rose-600 dark:text-rose-400">
              <AlertTriangle className="h-5 w-5" />
              Speaking Club Spam & Otomatik Kayıt Uyarıları ({spamList.length})
            </h2>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {spamList.map((sr) => (
                <div
                  key={sr.id}
                  className="rounded-xl border border-rose-200 bg-rose-50/60 p-3 text-xs dark:border-rose-900/50 dark:bg-rose-950/30"
                >
                  <p className="font-bold text-slate-900 dark:text-white">{sr.roomTitle}</p>
                  <p className="mt-0.5 text-slate-600 dark:text-slate-300">
                    {sr.reporterName} → <strong>{sr.targetName}</strong> ({sr.reason})
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
