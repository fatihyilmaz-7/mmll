"use client";

import * as React from "react";
import Link from "next/link";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BookOpen, GraduationCap, Target, TrendingUp, Users } from "lucide-react";
import { Badge, Button, Card } from "@/components/ui";
import { usePlatformStore } from "@/stores/platform-store";
import { gameStatsFor, visibleStudentsFor } from "@/lib/platform/selectors";

export default function TeacherDashboardPage() {
  const currentUser = usePlatformStore((s) => s.currentUser);
  const users = usePlatformStore((s) => s.users);
  const classes = usePlatformStore((s) => s.classes);
  const results = usePlatformStore((s) => s.gameResults);
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => setMounted(true), []);

  const scopedStudents = visibleStudentsFor(currentUser, users);
  const studentMetrics = scopedStudents.map((student) => {
    const stats = gameStatsFor(results, student.id);
    return {
      id: student.id,
      name: student.name,
      shortName: student.name.split(" ")[0],
      accuracy: stats.accuracy,
      attempts: stats.attempts,
      minutes: stats.totalMinutes,
    };
  });

  const avgAccuracy =
    studentMetrics.length > 0
      ? Math.round(studentMetrics.reduce((s, m) => s + m.accuracy, 0) / studentMetrics.length)
      : 0;

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h1 className="flex items-center gap-1.5 text-lg font-bold text-slate-900 dark:text-white">
            <GraduationCap className="h-5 w-5 text-primary-600" />
            Öğretmen Analitik Paneli
          </h1>
          <p className="text-[11px] text-slate-500">
            Kapsam içi (scope-filtered) sınıf ve öğrenci performans metrikleri
          </p>
        </div>
        <div className="flex gap-1.5">
          <Link href="/teacher/classes">
            <Button size="sm" variant="outline">
              Sınıflarım
            </Button>
          </Link>
          <Link href="/teacher/invitations">
            <Button size="sm">Davetiye</Button>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <Card className="p-3">
          <p className="flex items-center gap-1 text-[10px] text-slate-500">
            <Users className="h-3 w-3 text-primary-600" /> Öğrencilerim
          </p>
          <p className="mt-1 text-xl font-black text-slate-900 dark:text-white">{scopedStudents.length}</p>
        </Card>
        <Card className="p-3">
          <p className="flex items-center gap-1 text-[10px] text-slate-500">
            <BookOpen className="h-3 w-3 text-emerald-600" /> Sınıflar
          </p>
          <p className="mt-1 text-xl font-black text-slate-900 dark:text-white">{classes.length}</p>
        </Card>
        <Card className="p-3">
          <p className="flex items-center gap-1 text-[10px] text-slate-500">
            <Target className="h-3 w-3 text-amber-600" /> Ort. Doğruluk
          </p>
          <p className="mt-1 text-xl font-black text-primary-600">{avgAccuracy}%</p>
        </Card>
      </div>

      <Card className="p-4 space-y-2">
        <h2 className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
          <TrendingUp className="h-4 w-4 text-primary-600" />
          Öğrenci Bazlı Doğruluk Karşılaştırması
        </h2>
        {mounted && studentMetrics.length > 0 ? (
          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={studentMetrics} margin={{ top: 8, right: 8, bottom: 0, left: -20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="shortName" tick={{ fontSize: 10 }} />
                <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 10 }} />
                <Tooltip />
                <Bar dataKey="accuracy" radius={[6, 6, 0, 0]}>
                  {studentMetrics.map((m) => (
                    <Cell
                      key={m.id}
                      fill={m.accuracy >= 70 ? "#22C55E" : m.accuracy >= 50 ? "#F59E0B" : "#EF4444"}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="py-8 text-center text-xs text-slate-400">Öğrenci metrik verisi bulunmuyor.</p>
        )}
      </Card>

      <Card className="divide-y divide-slate-100 p-0 dark:divide-slate-800">
        <div className="px-3.5 py-2.5 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">Kapsam İçi Öğrenci Listesi</h2>
          <Badge variant="outline">RLS Scope Aktif</Badge>
        </div>
        {studentMetrics.map((m) => (
          <div key={m.id} className="flex items-center justify-between px-3.5 py-2.5 text-xs">
            <div>
              <p className="font-bold text-slate-900 dark:text-white">{m.name}</p>
              <p className="text-[10px] text-slate-500">
                {m.attempts} oyun · {m.minutes} dk pratik
              </p>
            </div>
            <Badge variant={m.accuracy >= 70 ? "success" : m.accuracy >= 50 ? "warning" : "danger"}>
              %{m.accuracy}
            </Badge>
          </div>
        ))}
      </Card>
    </div>
  );
}
