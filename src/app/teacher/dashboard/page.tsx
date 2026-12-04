"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  BookOpen,
  Calendar,
  Loader2,
  Shield,
  Sparkles,
  Trophy,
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
import { Avatar, Badge, Button, Card, CardContent, useToast } from "@/components/ui";
import { usePlatform } from "@/lib/platform/platform-context";
import { formatXp, getRankProgress } from "@/lib/ranks";
import { RankCrestSvg } from "@/components/profile/rank-system";
import { StudentXpModal, type XpTargetStudent } from "@/components/staff/student-xp-modal";

export default function TeacherDashboardPage() {
  const { addToast } = useToast();
  const { data, loading, isStaff, isSuperAdmin, refresh } = usePlatform();
  const [xpModalTarget, setXpModalTarget] = React.useState<XpTargetStudent | null>(null);
  const [busyStudentId, setBusyStudentId] = React.useState<string | null>(null);

  const handleQuickAction = async (
    student: { id: string; name: string },
    payload: { action: "award_xp"; amount: number } | { action: "level_up" }
  ) => {
    setBusyStudentId(student.id);
    try {
      const res = await fetch("/api/platform/xp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...payload,
          targetUserId: student.id,
          note: payload.action === "level_up" ? "Eğitmen seviye yükseltmesi" : "Eğitmen ek puan ödülü",
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        addToast(json.error || "İşlem başarısız.", "error");
        return;
      }
      addToast(
        payload.action === "level_up"
          ? `${student.name} seviye atladı: ${json.afterLevel}. ${json.afterRankName}!`
          : `${student.name} hesabına +${formatXp(payload.amount)} XP eklendi!`,
        "success"
      );
      await refresh();
    } finally {
      setBusyStudentId(null);
    }
  };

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
      {/* Student XP Boost & Level-Up Manager */}
      <Card>
        <CardContent className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-white">
                <Trophy className="h-5 w-5 text-[#086288] dark:text-[#FFEFC4]" />
                Öğrencilere Ek Puan (XP) & Seviye Atlatma
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-[#97D7FF]/80">
                Öğrencilere ek XP tanımlayabilir veya doğrudan üst rütbeye terfi ettirebilirsiniz.
              </p>
            </div>
            <Link href="/teacher/classes">
              <Button size="sm" variant="outline">
                Sınıfları Yönet →
              </Button>
            </Link>
          </div>

          {visibleStudents.length === 0 ? (
            <p className="mt-4 rounded-xl bg-slate-50 p-4 text-center text-sm text-slate-500 dark:bg-slate-900/50 dark:text-slate-400">
              Henüz sınıfınızda veya grubunuzda öğrenci bulunmuyor. Sınıflar sayfasından öğrenci eklediğinizde buradan XP verebilirsiniz.
            </p>
          ) : (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {visibleStudents.map((st) => {
                const stXp = st.xpPoints || 0;
                const rank = getRankProgress(stXp);
                const busy = busyStudentId === st.id;
                return (
                  <div
                    key={st.id}
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-[#4D8DBA]/25 bg-[#F4F9FD]/75 p-4 dark:border-[#97D7FF]/15 dark:bg-[#051F2E]/70"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <Avatar src={st.avatarUrl || undefined} fallback={st.name} size="sm" isOnline={st.isOnline} />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                            {st.name}
                          </p>
                          <p className="text-[11px] font-semibold text-[#4D8DBA] dark:text-[#97D7FF]">
                            {st.currentLevel || "A2"} → {st.targetLevel} · Seviye {rank.current.level} ({rank.current.shortName})
                          </p>
                        </div>
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#FFEFC4] px-2.5 py-1 text-xs font-black text-[#086288]">
                        <RankCrestSvg rank={rank.current} size={14} />
                        {formatXp(stXp)} XP
                      </span>
                    </div>

                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-[#03141E]">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${Math.max(4, rank.progressPct)}%`,
                          background: rank.current.bannerGradient,
                        }}
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        onClick={() => void handleQuickAction(st, { action: "award_xp", amount: 1000 })}
                        className="h-8 gap-1 px-2.5 text-xs"
                      >
                        <Sparkles className="h-3 w-3 text-[#086288] dark:text-[#FFEFC4]" />
                        +1.000 XP
                      </Button>
                      {rank.next ? (
                        <Button
                          size="sm"
                          variant="primary"
                          disabled={busy}
                          onClick={() => void handleQuickAction(st, { action: "level_up" })}
                          className="h-8 gap-1 px-2.5 text-xs"
                        >
                          <ArrowUpRight className="h-3.5 w-3.5" />
                          Seviye Atlat ({rank.next.shortName})
                        </Button>
                      ) : null}
                      <Button
                        size="sm"
                        variant="subtle"
                        disabled={busy}
                        onClick={() =>
                          setXpModalTarget({
                            id: st.id,
                            name: st.name,
                            xpPoints: stXp,
                            currentLevel: st.currentLevel,
                            targetLevel: st.targetLevel,
                          })
                        }
                        className="ml-auto h-8 px-2.5 text-xs"
                      >
                        CEFR & Rütbe Belirle
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <StudentXpModal
        target={xpModalTarget}
        onClose={() => setXpModalTarget(null)}
        onSuccess={async () => {
          await refresh();
        }}
      />
    </div>
  );
}
