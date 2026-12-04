"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, Award, Clock, Gamepad2, Loader2 } from "lucide-react";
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

export default function GameStatsPage() {
  const { data, loading } = usePlatform();

  if (loading || !data) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-brand-500" />
      </div>
    );
  }

  const results = data.myGameResults;
  const totalSeconds = results.reduce((sum, r) => sum + r.durationSeconds, 0);
  const avgAccuracy =
    results.length > 0
      ? Math.round(results.reduce((sum, r) => sum + r.accuracyPct, 0) / results.length)
      : 0;

  const topicMap = new Map<string, { sum: number; count: number }>();
  for (const r of results) {
    const cur = topicMap.get(r.topic) || { sum: 0, count: 0 };
    cur.sum += r.accuracyPct;
    cur.count += 1;
    topicMap.set(r.topic, cur);
  }
  const chartData = Array.from(topicMap.entries()).map(([topic, v]) => ({
    topic,
    accuracy: Math.round(v.sum / v.count),
  }));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Oyun İstatistiklerim
          </h1>
          <p className="text-sm text-slate-500">
            Tüm oyun oturumlarınız, süreleriniz ve konu bazlı başarı analizi.
          </p>
        </div>
        <Link href="/games">
          <Button variant="outline" size="sm">
            <ArrowLeft className="mr-1.5 h-4 w-4" />
            Oyun Alanı
          </Button>
        </Link>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <Gamepad2 className="h-4 w-4 text-brand-500" />
              Oyun Sayısı
            </div>
            <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
              {results.length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <Award className="h-4 w-4 text-[#086288] dark:text-[#97D7FF]" />
              Ort. Doğruluk
            </div>
            <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">%{avgAccuracy}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <Clock className="h-4 w-4 text-[#4D8DBA]" />
              Toplam Süre
            </div>
            <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
              {Math.max(1, Math.round(totalSeconds / 60))} dk
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="p-5">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Konu Bazlı Performans
          </h2>
          <div className="mt-4 h-64 w-full">
            {chartData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-slate-400">
                Henüz oyun tamamlamadınız.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                  <XAxis dataKey="topic" tick={{ fontSize: 12 }} />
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
          <h2 className="text-base font-bold text-slate-900 dark:text-white">Geçmiş Oturumlar</h2>
          <div className="mt-3 space-y-2.5">
            {results.map((r) => (
              <div
                key={r.id}
                className="rounded-xl border border-slate-200/80 p-3.5 text-sm dark:border-slate-800"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold text-slate-900 dark:text-white">{r.summaryText}</p>
                  <Badge variant={r.accuracyPct >= 70 ? "success" : "warning"}>
                    %{r.accuracyPct} • {r.durationSeconds}s
                  </Badge>
                </div>
                {r.mistakes.length > 0 && (
                  <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                    Tekrar edilmesi gerekenler: {r.mistakes.join(" • ")}
                  </p>
                )}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
