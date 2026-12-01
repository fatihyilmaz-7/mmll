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
import { ArrowLeft, Award, Clock3, Gamepad2, Target, TrendingUp } from "lucide-react";
import { Badge, Button, Card } from "@/components/ui";
import { usePlatformStore } from "@/stores/platform-store";
import { gameStatsFor } from "@/lib/platform/selectors";

export default function MyGameStatsPage() {
  const currentUser = usePlatformStore((s) => s.currentUser);
  const results = usePlatformStore((s) => s.gameResults);
  const stats = gameStatsFor(results, currentUser.id);
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => setMounted(true), []);

  const topicMap = new Map<string, { topic: string; correct: number; total: number }>();
  stats.results.forEach((r) => {
    const cur = topicMap.get(r.topic) ?? { topic: r.topic, correct: 0, total: 0 };
    cur.correct += r.score;
    cur.total += r.totalQuestions;
    topicMap.set(r.topic, cur);
  });

  const topicChart = Array.from(topicMap.values()).map((item) => ({
    topic: item.topic,
    accuracy: item.total > 0 ? Math.round((item.correct / item.total) * 100) : 0,
  }));

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Link href="/games">
          <Button variant="ghost" size="icon" aria-label="Geri">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div>
          <h1 className="text-lg font-bold text-slate-900 dark:text-white">Benim İstatistiklerim</h1>
          <p className="text-[11px] text-slate-500">Konu bazlı doğruluk analizi ve oyun geçmişin</p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <Card className="p-3">
          <p className="flex items-center gap-1 text-[10px] text-slate-500">
            <Target className="h-3 w-3 text-primary-600" /> Doğruluk
          </p>
          <p className="mt-1 text-xl font-black text-primary-600">{stats.accuracy}%</p>
        </Card>
        <Card className="p-3">
          <p className="flex items-center gap-1 text-[10px] text-slate-500">
            <Gamepad2 className="h-3 w-3 text-emerald-600" /> Oyun
          </p>
          <p className="mt-1 text-xl font-black text-slate-900 dark:text-white">{stats.attempts}</p>
        </Card>
        <Card className="p-3">
          <p className="flex items-center gap-1 text-[10px] text-slate-500">
            <Clock3 className="h-3 w-3 text-amber-600" /> Süre
          </p>
          <p className="mt-1 text-xl font-black text-slate-900 dark:text-white">{stats.totalMinutes} dk</p>
        </Card>
      </div>

      <Card className="p-4 space-y-2">
        <h2 className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
          <TrendingUp className="h-4 w-4 text-primary-600" />
          Konu Performans Grafiği
        </h2>
        {mounted && topicChart.length > 0 ? (
          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topicChart} margin={{ top: 8, right: 8, bottom: 0, left: -20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="topic" tick={{ fontSize: 10 }} />
                <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 10 }} />
                <Tooltip />
                <Bar dataKey="accuracy" radius={[6, 6, 0, 0]}>
                  {topicChart.map((entry) => (
                    <Cell
                      key={entry.topic}
                      fill={entry.accuracy >= 70 ? "#22C55E" : entry.accuracy >= 50 ? "#F59E0B" : "#EF4444"}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="py-8 text-center text-xs text-slate-400">Henüz grafik verisi oluşmadı.</p>
        )}
      </Card>

      <Card className="divide-y divide-slate-100 p-0 dark:divide-slate-800">
        <div className="px-3.5 py-2.5 flex items-center justify-between">
          <h2 className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
            <Award className="h-4 w-4 text-amber-500" />
            Oyun Geçmişi
          </h2>
          <Badge variant="outline">{stats.results.length} kayıt</Badge>
        </div>
        {stats.results.length === 0 ? (
          <p className="p-6 text-center text-xs text-slate-400">İlk oyununu oynayarak geçmişini oluştur!</p>
        ) : (
          stats.results.map((r) => (
            <div key={r.id} className="flex items-center justify-between px-3.5 py-2.5">
              <div>
                <p className="text-xs font-bold text-slate-900 dark:text-white">{r.topic}</p>
                <p className="text-[10px] text-slate-500">
                  {r.durationSeconds}s · {new Date(r.timestamp).toLocaleString("tr-TR")}
                </p>
              </div>
              <Badge variant={r.score / r.totalQuestions >= 0.7 ? "success" : "warning"}>
                {r.score}/{r.totalQuestions}
              </Badge>
            </div>
          ))
        )}
      </Card>
    </div>
  );
}
