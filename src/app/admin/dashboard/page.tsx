"use client";

import * as React from "react";
import Link from "next/link";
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
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  BookOpen,
  Gamepad2,
  Mic,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Avatar, Badge, Button, Card } from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import { usePlatformStore } from "@/stores/platform-store";

const ROLE_COLORS = ["#4F46E5", "#22C55E", "#F59E0B"];

export default function AdminDashboardPage() {
  const { t } = useI18n();
  const currentUser = usePlatformStore((state) => state.currentUser);
  const users = usePlatformStore((state) => state.users);
  const rooms = usePlatformStore((state) => state.speakingRooms);
  const events = usePlatformStore((state) => state.events);
  const results = usePlatformStore((state) => state.gameResults);
  const logs = usePlatformStore((state) => state.activityLogs);

  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);

  if (currentUser.role !== "SUPER_ADMIN") {
    return (
      <Card className="space-y-2 p-6 text-center">
        <ShieldCheck className="mx-auto h-8 w-8 text-rose-500" />
        <p className="text-sm font-bold text-slate-900 dark:text-white">{t("admin.accessDenied")}</p>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">{t("admin.accessDeniedHint")}</p>
        <Link href="/">
          <Button size="sm" variant="outline">
            {t("nav.home")}
          </Button>
        </Link>
      </Card>
    );
  }

  const students = users.filter((user) => user.role === "STUDENT");
  const teachers = users.filter((user) => user.role === "TEACHER");
  const totalQuestions = results.reduce((sum, result) => sum + result.totalQuestions, 0);
  const totalCorrect = results.reduce((sum, result) => sum + result.score, 0);
  const avgAccuracy = totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : 0;
  const spamCount = rooms.reduce((sum, room) => sum + room.spamReports.length, 0);

  const roleData = [
    { name: t("admin.roleStudent"), value: students.length },
    { name: t("admin.roleTeacher"), value: teachers.length },
    { name: t("admin.roleAdmin"), value: users.filter((user) => user.role === "SUPER_ADMIN").length },
  ];

  const roomData = rooms.map((room) => ({
    name: room.title.length > 12 ? `${room.title.slice(0, 12)}…` : room.title,
    users: room.activeUsersCount,
  }));

  const kpis = [
    { label: t("admin.totalUsers"), value: users.length, icon: Users, tone: "text-primary-600 dark:text-primary-400" },
    { label: t("admin.students"), value: students.length, icon: BookOpen, tone: "text-emerald-600 dark:text-emerald-400" },
    { label: t("admin.gameAttempts"), value: results.length, icon: Gamepad2, tone: "text-indigo-600 dark:text-indigo-400" },
    { label: t("admin.avgAccuracy"), value: `${avgAccuracy}%`, icon: Activity, tone: "text-amber-600 dark:text-amber-400" },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h1 className="flex items-center gap-1.5 text-lg font-bold text-slate-900 dark:text-white">
            <ShieldCheck className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
            {t("admin.title")}
          </h1>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">{t("admin.subtitle")}</p>
        </div>
        <Badge variant="success">{t("admin.live")}</Badge>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Card key={kpi.label} className="p-3">
              <p className="flex items-center gap-1 text-[9px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                <Icon className={`h-3 w-3 ${kpi.tone}`} />
                {kpi.label}
              </p>
              <p className="mt-1 text-xl font-black text-slate-900 dark:text-white">{kpi.value}</p>
            </Card>
          );
        })}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <Card className="p-3">
          <p className="flex items-center gap-1 text-[9px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            <Mic className="h-3 w-3 text-emerald-500" />
            {t("admin.activeRooms")}
          </p>
          <p className="mt-1 text-xl font-black text-slate-900 dark:text-white">{rooms.length}</p>
        </Card>
        <Card className="p-3">
          <p className="flex items-center gap-1 text-[9px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            <AlertTriangle className="h-3 w-3 text-rose-500" />
            {t("admin.spamReports")}
          </p>
          <p className="mt-1 text-xl font-black text-slate-900 dark:text-white">{spamCount}</p>
        </Card>
      </div>

      <section className="space-y-2">
        <h2 className="px-1 text-sm font-bold text-slate-900 dark:text-white">{t("admin.roleDistribution")}</h2>
        <Card className="p-2">
          {mounted ? (
            <div className="h-40 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={roleData} dataKey="value" nameKey="name" innerRadius={38} outerRadius={62} paddingAngle={2}>
                    {roleData.map((entry, index) => (
                      <Cell key={entry.name} fill={ROLE_COLORS[index % ROLE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ fontSize: 11, borderRadius: 8 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-40 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800" />
          )}
          <div className="flex justify-center gap-3 pb-1 text-[10px] text-slate-500 dark:text-slate-400">
            {roleData.map((entry, index) => (
              <span key={entry.name} className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: ROLE_COLORS[index] }} />
                {entry.name} ({entry.value})
              </span>
            ))}
          </div>
        </Card>
      </section>

      <section className="space-y-2">
        <h2 className="px-1 text-sm font-bold text-slate-900 dark:text-white">{t("admin.roomOccupancy")}</h2>
        <Card className="p-2">
          {mounted ? (
            <div className="h-40 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={roomData} margin={{ top: 4, right: 4, bottom: 0, left: -22 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 8 }} interval={0} />
                  <YAxis tick={{ fontSize: 9 }} />
                  <Tooltip contentStyle={{ fontSize: 11, borderRadius: 8 }} />
                  <Bar dataKey="users" fill="#22C55E" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-40 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800" />
          )}
        </Card>
      </section>

      <section className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">{t("admin.liveFeed")}</h2>
          <span className="text-[10px] text-slate-400">{t("admin.eventsCount", { count: events.length })}</span>
        </div>
        <Card className="max-h-72 space-y-1.5 overflow-y-auto p-2">
          {logs.slice(0, 20).map((log) => (
            <div key={log.id} className="rounded-lg border border-slate-100 px-2 py-1.5 dark:border-slate-800">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-[10px] font-bold text-slate-700 dark:text-slate-200">
                  {log.userName}
                </span>
                <span className="shrink-0 font-mono text-[8px] text-slate-400">
                  {new Date(log.timestamp).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })}
                </span>
              </div>
              <p className="line-clamp-2 text-[10px] text-slate-500 dark:text-slate-400">{log.details}</p>
              <span className="mt-0.5 inline-block rounded bg-slate-100 px-1 py-0.5 font-mono text-[8px] text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                {log.eventType}
              </span>
            </div>
          ))}
        </Card>
      </section>

      <section className="space-y-2">
        <h2 className="px-1 text-sm font-bold text-slate-900 dark:text-white">{t("admin.users")}</h2>
        <Card className="divide-y divide-slate-100 p-0 dark:divide-slate-800">
          {users.map((user) => {
            const last = logs.find((log) => log.userId === user.id);
            return (
              <div key={user.id} className="flex items-center gap-2 px-3 py-2">
                <Avatar fallback={user.name} size="sm" isOnline={user.isOnline} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[11px] font-semibold text-slate-800 dark:text-slate-100">{user.name}</p>
                  <p className="truncate text-[9px] text-slate-400">
                    {last ? last.details : t("admin.noActivity")}
                  </p>
                </div>
                <Badge variant={user.role === "SUPER_ADMIN" ? "default" : user.role === "TEACHER" ? "warning" : "success"}>
                  {user.role === "SUPER_ADMIN" ? "Admin" : user.role === "TEACHER" ? "Hoca" : "Öğrenci"}
                </Badge>
              </div>
            );
          })}
        </Card>
      </section>

      <div className="grid grid-cols-2 gap-2">
        <Link href="/admin/users">
          <Button variant="outline" className="w-full gap-1">
            <Users className="h-4 w-4" />
            {t("admin.userManagement")}
          </Button>
        </Link>
        <Link href="/admin/permissions">
          <Button variant="outline" className="w-full gap-1">
            <ShieldCheck className="h-4 w-4" />
            {t("admin.permissions")}
          </Button>
        </Link>
      </div>

      <Card className="flex items-start gap-2 border-indigo-200 bg-indigo-50 p-3 dark:border-indigo-900 dark:bg-indigo-950/40">
        <ArrowUpRight className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-300" />
        <p className="text-[10px] leading-relaxed text-indigo-800 dark:text-indigo-200">
          {t("admin.demoNote")}
        </p>
      </Card>
    </div>
  );
}
