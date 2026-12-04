"use client";

import * as React from "react";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Calendar,
  Check,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Search,
  Shield,
  Sliders,
  Sparkles,
  Trash2,
  Trophy,
  Users,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Badge, Button, Card, CardContent, Modal, useToast } from "@/components/ui";
import { EventCreateModal } from "@/components/events/event-create-modal";
import {
  usePlatform,
  type EventDTO,
  type PlatformRole,
} from "@/lib/platform/platform-context";
import { formatXp, getRankProgress, isExemptFromStudentRank } from "@/lib/ranks";
import { RankCrestSvg } from "@/components/profile/rank-system";
import { StudentXpModal, type XpTargetStudent } from "@/components/staff/student-xp-modal";
import { cn } from "@/lib/utils";

interface AdminUserRow {
  id: string;
  email: string;
  name: string;
  roles: PlatformRole[];
  avatarUrl: string | null;
  targetLevel: string;
  currentLevel: string;
  streakDays: number;
  xpPoints: number;
  status: string;
  isOnline: boolean;
  lastSeenAt: string;
  createdAt: string;
}

interface AdminLogRow {
  id: string;
  user_id: string;
  user_name: string;
  user_role: string;
  event_type: string;
  details: string;
  created_at: string;
}

interface AdminGameRow {
  id: string;
  user_name: string;
  game_title: string;
  topic: string;
  score: number;
  total_questions: number;
  accuracy_pct: number;
  duration_seconds: number;
  summary_text: string;
  created_at: string;
}

interface TeacherPermRow {
  teacherId: string;
  teacherName: string;
  teacherEmail: string;
  profileName: string;
  canViewGameMetrics: boolean;
  canViewSpeakingStats: boolean;
  canViewErrorDetails: boolean;
  canSendPdf: boolean;
  canStartLessonCall: boolean;
  maxStudentsVisible: number;
  metricsWindowDays: number;
}

interface SpamReportRow {
  id: string;
  room_title: string;
  reporter_name: string;
  target_name: string;
  reason: string;
  created_at: string;
}

interface AdminPayload {
  kpis: {
    totalUsers: number;
    onlineUsers: number;
    totalStudents: number;
    totalTeachers: number;
    totalEvents: number;
    totalGameSessions: number;
    avgAccuracy: number;
    totalSpamReports: number;
    totalLogs: number;
  };
  users: AdminUserRow[];
  events: EventDTO[];
  logs: AdminLogRow[];
  gameResults: AdminGameRow[];
  teacherPermissions: TeacherPermRow[];
  spamReports: SpamReportRow[];
}

const PIE_COLORS = ["#086288", "#4D8DBA", "#97D7FF"];

export default function AdminDashboardPage() {
  const { addToast } = useToast();
  const { isSuperAdmin, loading: ctxLoading, refresh: refreshPlatform } = usePlatform();

  const [payload, setPayload] = React.useState<AdminPayload | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [userSearch, setUserSearch] = React.useState("");
  const [logSearch, setLogSearch] = React.useState("");
  const [inspectUser, setInspectUser] = React.useState<AdminUserRow | null>(null);
  const [permDrafts, setPermDrafts] = React.useState<Record<string, TeacherPermRow>>({});
  const [savingTeacherId, setSavingTeacherId] = React.useState<string | null>(null);
  const [updatingRoleUserId, setUpdatingRoleUserId] = React.useState<string | null>(null);
  const [xpModalTarget, setXpModalTarget] = React.useState<XpTargetStudent | null>(null);
  const [quickBoostingUserId, setQuickBoostingUserId] = React.useState<string | null>(null);

  // SuperAdmin Event CRUD controls
  const [createEventOpen, setCreateEventOpen] = React.useState(false);
  const [editingEvent, setEditingEvent] = React.useState<EventDTO | null>(null);
  const [deletingEventId, setDeletingEventId] = React.useState<string | null>(null);

  const fetchAdmin = React.useCallback(async () => {
    try {
      const res = await fetch("/api/platform/admin", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Yönetim verileri alınamadı.");
        return;
      }
      setError(null);
      setPayload(json as AdminPayload);
      const nextDrafts: Record<string, TeacherPermRow> = {};
      for (const tp of (json as AdminPayload).teacherPermissions) {
        nextDrafts[tp.teacherId] = { ...tp };
      }
      setPermDrafts(nextDrafts);
    } catch {
      setError("Supabase sunucu bağlantısı kurulamadı.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    if (!ctxLoading && isSuperAdmin) {
      void fetchAdmin();
    } else if (!ctxLoading) {
      setLoading(false);
    }
  }, [ctxLoading, isSuperAdmin, fetchAdmin]);

  const handleToggleRole = async (target: AdminUserRow, role: PlatformRole) => {
    const exists = target.roles.includes(role);
    let nextRoles: PlatformRole[];
    if (role === "STUDENT") {
      // Setting back to pure student removes staff privileges so student rank applies cleanly
      nextRoles = exists && target.roles.length > 1 ? target.roles.filter((r) => r !== "STUDENT") : ["STUDENT"];
    } else if (exists) {
      nextRoles = target.roles.filter((r) => r !== role);
    } else {
      // Promoting a pure student to TEACHER or SUPER_ADMIN drops STUDENT automatically
      nextRoles = [...target.roles.filter((r) => r !== "STUDENT"), role];
    }

    if (nextRoles.length === 0) {
      addToast("Kullanıcının en az bir rolü olmalıdır.", "error");
      return;
    }

    setUpdatingRoleUserId(target.id);
    try {
      const res = await fetch("/api/platform/admin", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_user_roles",
          userId: target.id,
          roles: nextRoles,
        }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        addToast(j.error || "Rol güncellenemedi.", "error");
        return;
      }
      addToast(`${target.name} rolleri güncellendi: ${nextRoles.join(", ")}`, "success");
      await fetchAdmin();
      await refreshPlatform();
    } finally {
      setUpdatingRoleUserId(null);
    }
  };

  const handleQuickAwardXp = async (target: AdminUserRow, amount: number) => {
    setQuickBoostingUserId(target.id);
    try {
      const res = await fetch("/api/platform/xp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "award_xp",
          targetUserId: target.id,
          amount,
          note: "Yönetim ek puan ödülü",
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        addToast(json.error || "XP verilemedi.", "error");
        return;
      }
      addToast(`${target.name} kullanıcısına +${formatXp(amount)} XP eklendi!`, "success");
      await fetchAdmin();
      await refreshPlatform();
    } finally {
      setQuickBoostingUserId(null);
    }
  };

  const handleSavePermissions = async (teacherId: string) => {
    const draft = permDrafts[teacherId];
    if (!draft) return;
    setSavingTeacherId(teacherId);
    try {
      const res = await fetch("/api/platform/admin", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_teacher_permissions",
          teacherId,
          profileName: draft.profileName,
          canViewGameMetrics: draft.canViewGameMetrics,
          canViewSpeakingStats: draft.canViewSpeakingStats,
          canViewErrorDetails: draft.canViewErrorDetails,
          canSendPdf: draft.canSendPdf,
          canStartLessonCall: draft.canStartLessonCall,
          maxStudentsVisible: Number(draft.maxStudentsVisible) || 30,
          metricsWindowDays: Number(draft.metricsWindowDays) || 30,
        }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        addToast(j.error || "Öğretmen sınırları kaydedilemedi.", "error");
        return;
      }
      addToast(`${draft.teacherName} yetki sınırları Supabase'e kaydedildi.`, "success");
      await fetchAdmin();
    } finally {
      setSavingTeacherId(null);
    }
  };

  const handleDeleteEvent = async (evt: EventDTO) => {
    setDeletingEventId(evt.id);
    try {
      const res = await fetch("/api/platform/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete", eventId: evt.id }),
      });
      if (res.ok) {
        addToast(`"${evt.title}" etkinliği silindi.`, "success");
        await fetchAdmin();
        await refreshPlatform();
      } else {
        const j = await res.json().catch(() => ({}));
        addToast(j.error || "Silinemedi.", "error");
      }
    } finally {
      setDeletingEventId(null);
    }
  };

  const handleChangeEventStatus = async (eventId: string, status: string) => {
    const res = await fetch("/api/platform/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "update_status", eventId, status }),
    });
    if (res.ok) {
      addToast("Etkinlik durumu güncellendi.", "success");
      await fetchAdmin();
      await refreshPlatform();
    }
  };

  if (ctxLoading || loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-primary-500" />
      </div>
    );
  }

  if (!isSuperAdmin) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-14 text-center">
          <Shield className="h-10 w-10 text-rose-500" />
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">Yetkisiz Erişim</h1>
          <p className="max-w-md text-sm text-slate-500">
            SuperAdmin paneli yalnızca <span className="font-semibold">SUPER_ADMIN</span> rolüne
            sahip yöneticiler tarafından görüntülenebilir.
          </p>
        </CardContent>
      </Card>
    );
  }

  if (error || !payload) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
        {error || "Veriler yüklenemedi."}
      </div>
    );
  }

  const { kpis, users, events, logs, gameResults, spamReports } = payload;

  const filteredUsers = users.filter((u) => {
    if (!userSearch.trim()) return true;
    const q = userSearch.toLowerCase();
    return u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
  });

  const filteredLogs = logs.filter((l) => {
    if (!logSearch.trim()) return true;
    const q = logSearch.toLowerCase();
    return (
      l.user_name.toLowerCase().includes(q) ||
      l.event_type.toLowerCase().includes(q) ||
      l.details.toLowerCase().includes(q)
    );
  });

  const roleChartData = [
    { name: "Öğrenci", value: kpis.totalStudents },
    { name: "Öğretmen", value: kpis.totalTeachers },
    {
      name: "SuperAdmin",
      value: users.filter((u) => u.roles.includes("SUPER_ADMIN")).length,
    },
  ];

  const topicMap = new Map<string, { sum: number; count: number }>();
  for (const g of gameResults) {
    const cur = topicMap.get(g.topic) || { sum: 0, count: 0 };
    cur.sum += Number(g.accuracy_pct || 0);
    cur.count += 1;
    topicMap.set(g.topic, cur);
  }
  const topicChartData = Array.from(topicMap.entries()).map(([topic, v]) => ({
    topic,
    accuracy: Math.round(v.sum / v.count),
    sessions: v.count,
  }));

  const inspectedLogs = inspectUser ? logs.filter((l) => l.user_id === inspectUser.id) : [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Shield className="h-6 w-6 text-primary-600" />
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              SuperAdmin Kontrol Merkezi
            </h1>
          </div>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Supabase gerçek zamanlı analitik, tam etkinlik yönetimi (düzenle/değiştir/sil), rol ve öğretmen sınırları.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void fetchAdmin()} className="gap-1.5">
          <RefreshCw className="h-4 w-4" />
          Canlı Yenile
        </Button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>Toplam / Çevrimiçi</span>
              <Users className="h-4 w-4 text-primary-500" />
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
              {kpis.totalUsers}{" "}
              <span className="text-sm font-semibold text-emerald-600">
                ({kpis.onlineUsers} aktif)
              </span>
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>Oyun Oturumu & Başarı</span>
              <BarChart3 className="h-4 w-4 text-[#4D8DBA]" />
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
              {kpis.totalGameSessions}{" "}
              <span className="text-sm font-semibold text-[#086288] dark:text-[#97D7FF]">%{kpis.avgAccuracy}</span>
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>Toplam Etkinlik</span>
              <Calendar className="h-4 w-4 text-amber-500" />
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
              {kpis.totalEvents}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>Hareket & Spam Logu</span>
              <Activity className="h-4 w-4 text-emerald-500" />
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
              {kpis.totalLogs}{" "}
              <span className="text-sm font-semibold text-rose-500">
                ({kpis.totalSpamReports} spam)
              </span>
            </p>
          </CardContent>
        </Card>
      </div>

      {/* SuperAdmin Centralized Event Management Table (Create / Edit / Status / Delete) */}
      <Card>
        <CardContent className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-white">
                <Calendar className="h-5 w-5 text-primary-600" />
                Tüm Etkinlikleri Yönet (Düzenle, Değiştir, Sil)
              </h2>
              <p className="text-xs text-slate-500">
                SuperAdmin olarak öğretmenlerin veya yöneticilerin oluşturduğu tüm etkinlikleri değiştirebilir ve silebilirsiniz.
              </p>
            </div>
            <Button size="sm" onClick={() => setCreateEventOpen(true)} className="gap-1.5">
              <Plus className="h-4 w-4" />
              Yeni Etkinlik
            </Button>
          </div>

          {events.length === 0 ? (
            <p className="mt-4 rounded-xl bg-slate-50 p-6 text-center text-xs text-slate-400 dark:bg-slate-800/40">
              Henüz oluşturulmuş etkinlik yok.
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 uppercase text-slate-500 dark:border-slate-800">
                    <th className="py-2.5 pr-3">Etkinlik</th>
                    <th className="px-3 py-2.5">Eğitmen</th>
                    <th className="px-3 py-2.5">Tarih</th>
                    <th className="px-3 py-2.5">Durum</th>
                    <th className="pl-3 py-2.5 text-right">İşlemler</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {events.map((evt) => (
                    <tr key={evt.id}>
                      <td className="py-3 pr-3">
                        <p className="font-bold text-slate-900 dark:text-white">{evt.title}</p>
                        <p className="text-[11px] text-slate-500">
                          {evt.topic} · {evt.delivery} · Kapsam: {evt.audienceScope}
                        </p>
                      </td>
                      <td className="px-3 py-3 font-medium text-slate-700 dark:text-slate-300">
                        {evt.creatorName}
                      </td>
                      <td className="px-3 py-3 text-slate-500">
                        {new Date(evt.startsAt).toLocaleString("tr-TR")}
                      </td>
                      <td className="px-3 py-3">
                        <select
                          value={evt.status}
                          onChange={(e) => void handleChangeEventStatus(evt.id, e.target.value)}
                          className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold dark:border-slate-700 dark:bg-slate-900"
                        >
                          <option value="scheduled">Planlandı</option>
                          <option value="live">CANLI</option>
                          <option value="ended">Tamamlandı</option>
                          <option value="cancelled">İptal</option>
                          <option value="draft">Taslak</option>
                        </select>
                      </td>
                      <td className="pl-3 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setEditingEvent(evt)}
                            className="h-8 gap-1 px-2.5 text-xs"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Düzenle
                          </Button>
                          <Button
                            size="sm"
                            variant="danger"
                            isLoading={deletingEventId === evt.id}
                            onClick={() => void handleDeleteEvent(evt)}
                            className="h-8 gap-1 px-2.5 text-xs"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Sil
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardContent className="p-5">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Konulara Göre Ortalama Doğruluk (%)
            </h2>
            <div className="mt-4 h-64 w-full">
              {topicChartData.length === 0 ? (
                <div className="flex h-full items-center justify-center text-sm text-slate-400">
                  Henüz oyun verisi yok
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={topicChartData}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                    <XAxis dataKey="topic" tick={{ fontSize: 11 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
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
              Platform Rol Dağılımı
            </h2>
            <div className="mt-4 h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={roleChartData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={88}
                    paddingAngle={4}
                  >
                    {roleChartData.map((_, idx) => (
                      <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-2 flex justify-center gap-4 text-xs text-slate-600 dark:text-slate-300">
              {roleChartData.map((r, i) => (
                <span key={r.name} className="inline-flex items-center gap-1.5">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: PIE_COLORS[i] }}
                  />
                  {r.name}: <strong>{r.value}</strong>
                </span>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* All Users + Live Online Status + Role Editor */}
      <Card>
        <CardContent className="p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Tüm Kullanıcılar, Canlı Durum & Rol Yönetimi
              </h2>
              <p className="text-xs text-slate-500">
                Çift rol (ör. TEACHER + SUPER_ADMIN) atayabilir veya her kullanıcının hareket loglarını inceleyebilirsiniz.
              </p>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Kullanıcı ara..."
                className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>

          {/* Mobile Cards for effortless role & level management */}
          <div className="mt-4 space-y-3 md:hidden">
            {filteredUsers.map((u) => {
              const isStaffUser = isExemptFromStudentRank(u.roles);
              const studentRank = getRankProgress(u.xpPoints);
              return (
                <div
                  key={u.id}
                  className="space-y-3 rounded-2xl border border-[#4D8DBA]/25 bg-[#F4F9FD]/60 p-4 dark:border-[#97D7FF]/15 dark:bg-[#03141E]/75"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-bold text-slate-900 dark:text-white">{u.name}</p>
                      <p className="truncate text-xs text-slate-500">{u.email}</p>
                    </div>
                    <Button size="sm" variant="outline" onClick={() => setInspectUser(u)}>
                      Loglar
                    </Button>
                  </div>

                  <div>
                    <p className="mb-1 text-[10px] font-bold uppercase text-slate-400">
                      Rol Atama
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {(["STUDENT", "TEACHER", "SUPER_ADMIN"] as PlatformRole[]).map((role) => {
                        const active = u.roles.includes(role);
                        const roleText =
                          role === "STUDENT"
                            ? "Öğrenci"
                            : role === "TEACHER"
                              ? "Teacher"
                              : "SuperAdmin";
                        return (
                          <button
                            key={role}
                            type="button"
                            disabled={updatingRoleUserId === u.id}
                            onClick={() => void handleToggleRole(u, role)}
                            className={cn(
                              "inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition",
                              active
                                ? role === "SUPER_ADMIN"
                                  ? "border-rose-600 bg-rose-600 text-white"
                                  : role === "TEACHER"
                                    ? "border-[#086288] bg-[#086288] text-[#FFEFC4]"
                                    : "border-emerald-600 bg-emerald-600 text-white"
                                : "border-slate-200 bg-white text-slate-500 dark:border-slate-700 dark:bg-slate-900"
                            )}
                          >
                            {active && <Check className="h-3 w-3" />}
                            {roleText}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {isStaffUser ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-200/70 px-2.5 py-1 text-[11px] font-bold text-slate-600 dark:bg-slate-800 dark:text-[#97D7FF]">
                      <Shield className="h-3 w-3" />
                      Eğitmen / Yönetim (Seviyesiz)
                    </span>
                  ) : (
                    <div className="space-y-2 border-t border-[#4D8DBA]/15 pt-2.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="inline-flex items-center gap-1 font-bold text-[#086288] dark:text-[#FFEFC4]">
                          <RankCrestSvg rank={studentRank.current} size={15} />
                          {studentRank.current.level}. {studentRank.current.shortName} · CEFR{" "}
                          {u.currentLevel}
                        </span>
                        <span className="tabular-nums font-black text-slate-700 dark:text-white">
                          {formatXp(u.xpPoints)} XP
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          disabled={quickBoostingUserId === u.id}
                          onClick={() => void handleQuickAwardXp(u, 2500)}
                          className="rounded-lg bg-[#FFEFC4] px-2.5 py-1.5 text-[11px] font-extrabold text-[#086288]"
                        >
                          +2.500 XP
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setXpModalTarget({
                              id: u.id,
                              name: u.name,
                              xpPoints: u.xpPoints,
                              currentLevel: u.currentLevel,
                              targetLevel: u.targetLevel,
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-lg bg-[#086288] px-3 py-1.5 text-[11px] font-bold text-white"
                        >
                          <Trophy className="h-3 w-3 text-[#FFEFC4]" />
                          Seviye & XP Belirle
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="mt-4 hidden overflow-x-auto md:block">
            <table className="w-full min-w-[700px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500 dark:border-slate-800">
                  <th className="py-2.5 pr-3">Kullanıcı</th>
                  <th className="px-3 py-2.5">Durum</th>
                  <th className="px-3 py-2.5">Rol Atama (Öğretmen / SuperAdmin)</th>
                  <th className="px-3 py-2.5">CEFR / Rütbe & XP Belirle</th>
                  <th className="pl-3 py-2.5 text-right">Hareket Logu</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {filteredUsers.map((u) => {
                  const isStaffUser = isExemptFromStudentRank(u.roles);
                  const studentRank = getRankProgress(u.xpPoints);
                  return (
                    <tr key={u.id}>
                      <td className="py-3 pr-3">
                        <p className="font-semibold text-slate-900 dark:text-white">{u.name}</p>
                        <p className="text-xs text-slate-500">{u.email}</p>
                      </td>
                      <td className="px-3 py-3">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold",
                            u.isOnline
                              ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
                              : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
                          )}
                        >
                          <span
                            className={cn(
                              "h-2 w-2 rounded-full",
                              u.isOnline ? "bg-emerald-500" : "bg-slate-400"
                            )}
                          />
                          {u.isOnline ? "Çevrimiçi" : "Çevrimdışı"}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex flex-wrap gap-1.5">
                          {(["STUDENT", "TEACHER", "SUPER_ADMIN"] as PlatformRole[]).map((role) => {
                            const active = u.roles.includes(role);
                            const roleText =
                              role === "STUDENT"
                                ? "Öğrenci"
                                : role === "TEACHER"
                                  ? "Teacher"
                                  : "SuperAdmin";
                            return (
                              <button
                                key={role}
                                type="button"
                                disabled={updatingRoleUserId === u.id}
                                onClick={() => void handleToggleRole(u, role)}
                                className={cn(
                                  "inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition",
                                  active
                                    ? role === "SUPER_ADMIN"
                                      ? "border-rose-600 bg-rose-600 text-white"
                                      : role === "TEACHER"
                                        ? "border-[#086288] bg-[#086288] text-[#FFEFC4]"
                                        : "border-emerald-600 bg-emerald-600 text-white"
                                    : "border-slate-200 bg-white text-slate-500 hover:border-[#4D8DBA] dark:border-slate-700 dark:bg-slate-900"
                                )}
                              >
                                {active && <Check className="h-3 w-3" />}
                                {roleText}
                              </button>
                            );
                          })}
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        {isStaffUser ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-600 dark:bg-slate-800 dark:text-[#97D7FF]">
                            <Shield className="h-3 w-3" />
                            Eğitmen / Yönetim (Seviyesiz)
                          </span>
                        ) : (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#4D8DBA]/25 bg-[#F4F9FD] px-2.5 py-1 text-[11px] font-bold text-[#086288] dark:border-[#97D7FF]/20 dark:bg-[#051F2E] dark:text-[#FFEFC4]">
                              <RankCrestSvg rank={studentRank.current} size={15} />
                              {studentRank.current.level}. {studentRank.current.shortName} ·{" "}
                              {u.currentLevel} · {formatXp(u.xpPoints)} XP
                            </span>
                            <button
                              type="button"
                              disabled={quickBoostingUserId === u.id}
                              onClick={() => void handleQuickAwardXp(u, 2500)}
                              className="rounded-lg bg-[#FFEFC4] px-2 py-1 text-[11px] font-extrabold text-[#086288] transition hover:bg-[#FDE08D] disabled:opacity-50"
                            >
                              +2.500 XP
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setXpModalTarget({
                                  id: u.id,
                                  name: u.name,
                                  xpPoints: u.xpPoints,
                                  currentLevel: u.currentLevel,
                                  targetLevel: u.targetLevel,
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-lg bg-[#086288] px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-[#064E6D]"
                            >
                              <Trophy className="h-3 w-3 text-[#FFEFC4]" />
                              Seviye & XP Belirle
                            </button>
                          </div>
                        )}
                      </td>
                      <td className="pl-3 py-3 text-right">
                        <Button size="sm" variant="outline" onClick={() => setInspectUser(u)}>
                          Logları Gör
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Teacher Permission Limits Editor */}
      <Card>
        <CardContent className="p-5">
          <div className="flex items-center gap-2">
            <Sliders className="h-5 w-5 text-primary-600" />
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Öğretmen Metrik & Yetki Sınırları
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Her öğretmenin kendi sınıflarında görebileceği metrik aralığını, hata detaylarını, PDF ve ders çağrısı yetkilerini buradan sınırlandırın.
          </p>

          <div className="mt-4 space-y-4">
            {Object.values(permDrafts).map((tp) => (
              <div
                key={tp.teacherId}
                className="rounded-2xl border border-slate-200 p-4 dark:border-slate-800"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-slate-900 dark:text-white">{tp.teacherName}</p>
                    <p className="text-xs text-slate-500">{tp.teacherEmail}</p>
                  </div>
                  <Button
                    size="sm"
                    variant="primary"
                    isLoading={savingTeacherId === tp.teacherId}
                    onClick={() => void handleSavePermissions(tp.teacherId)}
                  >
                    <Save className="mr-1.5 h-3.5 w-3.5" />
                    Sınırları Kaydet
                  </Button>
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {(
                    [
                      { key: "canViewGameMetrics", label: "Oyun Metrikleri" },
                      { key: "canViewErrorDetails", label: "Hata Detayları" },
                      { key: "canSendPdf", label: "Sohbette PDF" },
                      { key: "canStartLessonCall", label: "Ders Çağrısı" },
                    ] as const
                  ).map((item) => (
                    <label
                      key={item.key}
                      className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold dark:border-slate-700"
                    >
                      <span>{item.label}</span>
                      <input
                        type="checkbox"
                        checked={tp[item.key]}
                        onChange={(e) =>
                          setPermDrafts((prev) => ({
                            ...prev,
                            [tp.teacherId]: {
                              ...prev[tp.teacherId],
                              [item.key]: e.target.checked,
                            },
                          }))
                        }
                        className="h-4 w-4 accent-primary-600"
                      />
                    </label>
                  ))}
                </div>

                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <label className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2 text-xs dark:bg-slate-800/60">
                    <span className="font-medium text-slate-600 dark:text-slate-300">
                      Maks. Görünür Öğrenci Sayısı
                    </span>
                    <input
                      type="number"
                      min={1}
                      max={2000}
                      value={tp.maxStudentsVisible}
                      onChange={(e) =>
                        setPermDrafts((prev) => ({
                          ...prev,
                          [tp.teacherId]: {
                            ...prev[tp.teacherId],
                            maxStudentsVisible: Number(e.target.value),
                          },
                        }))
                      }
                      className="h-8 w-24 rounded-lg border border-slate-300 bg-white px-2 text-right font-semibold dark:border-slate-700 dark:bg-slate-900"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2 text-xs dark:bg-slate-800/60">
                    <span className="font-medium text-slate-600 dark:text-slate-300">
                      Metrik Geçmiş Penceresi (Gün)
                    </span>
                    <input
                      type="number"
                      min={1}
                      max={365}
                      value={tp.metricsWindowDays}
                      onChange={(e) =>
                        setPermDrafts((prev) => ({
                          ...prev,
                          [tp.teacherId]: {
                            ...prev[tp.teacherId],
                            metricsWindowDays: Number(e.target.value),
                          },
                        }))
                      }
                      className="h-8 w-24 rounded-lg border border-slate-300 bg-white px-2 text-right font-semibold dark:border-slate-700 dark:bg-slate-900"
                    />
                  </label>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Spam Reports + Global Activity Logs */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardContent className="p-5">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
              <AlertTriangle className="h-4 w-4 text-rose-500" />
              Speaking Club Spam & Kayıtlar
            </h2>
            <div className="mt-3 space-y-2.5">
              {spamReports.length === 0 ? (
                <p className="text-xs text-slate-400">Aktif spam bildirimi yok.</p>
              ) : (
                spamReports.map((sr) => (
                  <div
                    key={sr.id}
                    className="rounded-xl border border-rose-200 bg-rose-50/70 p-3 text-xs dark:border-rose-900/50 dark:bg-rose-950/30"
                  >
                    <p className="font-bold text-rose-700 dark:text-rose-300">{sr.room_title}</p>
                    <p className="mt-0.5 text-slate-700 dark:text-slate-200">
                      {sr.reporter_name} → <strong>{sr.target_name}</strong>
                    </p>
                    <p className="mt-0.5 text-slate-500">{sr.reason}</p>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardContent className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
                <Activity className="h-4 w-4 text-primary-500" />
                Canlı Sistem Hareket Logları
              </h2>
              <input
                type="search"
                value={logSearch}
                onChange={(e) => setLogSearch(e.target.value)}
                placeholder="Loglarda ara..."
                className="h-8 w-52 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div className="mt-3 max-h-96 space-y-2 overflow-y-auto pr-1">
              {filteredLogs.slice(0, 60).map((log) => (
                <div
                  key={log.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-800/40"
                >
                  <div className="min-w-0 flex-1">
                    <span className="font-bold text-slate-900 dark:text-white">
                      {log.user_name}
                    </span>{" "}
                    <Badge variant="outline" className="mx-1 text-[10px]">
                      {log.event_type}
                    </Badge>
                    <span className="text-slate-600 dark:text-slate-300">{log.details}</span>
                  </div>
                  <span className="shrink-0 text-[11px] text-slate-400">
                    {new Date(log.created_at).toLocaleString("tr-TR")}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Per-User Log Inspector Modal */}
      <Modal
        isOpen={Boolean(inspectUser)}
        onClose={() => setInspectUser(null)}
        title={inspectUser ? `${inspectUser.name} — Hareket Geçmişi` : ""}
        description={inspectUser ? `${inspectUser.email}` : undefined}
      >
        <div className="max-h-96 space-y-2 overflow-y-auto pr-1">
          {inspectedLogs.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              Bu kullanıcıya ait hareket kaydı bulunamadı.
            </p>
          ) : (
            inspectedLogs.map((l) => (
              <div
                key={l.id}
                className="rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800"
              >
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="default">{l.event_type}</Badge>
                  <span className="text-[11px] text-slate-400">
                    {new Date(l.created_at).toLocaleString("tr-TR")}
                  </span>
                </div>
                <p className="mt-1.5 text-slate-700 dark:text-slate-200">{l.details}</p>
              </div>
            ))
          )}
        </div>
      </Modal>

      <EventCreateModal
        open={createEventOpen}
        onClose={() => setCreateEventOpen(false)}
        onSaved={() => void fetchAdmin()}
      />

      <EventCreateModal
        open={Boolean(editingEvent)}
        editEvent={editingEvent}
        onClose={() => setEditingEvent(null)}
        onSaved={() => void fetchAdmin()}
      />

      <StudentXpModal
        target={xpModalTarget}
        onClose={() => setXpModalTarget(null)}
        onSuccess={async () => {
          await fetchAdmin();
          await refreshPlatform();
        }}
      />
    </div>
  );
}
