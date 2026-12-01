"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Clock, Gamepad2, ShieldCheck, Activity } from "lucide-react";
import { Badge, Button, Card } from "@/components/ui";

interface TimelineEntry {
  id: string;
  category: "activity" | "audit" | "game";
  title: string;
  detail: string;
  timestamp: string;
}

interface UserSummary {
  id: string;
  email: string;
  display_name: string;
  status: string;
  created_at: string;
  last_seen_at: string | null;
}

export default function AdminUserTimelinePage() {
  const params = useParams<{ id: string }>();
  const [user, setUser] = React.useState<UserSummary | null>(null);
  const [timeline, setTimeline] = React.useState<TimelineEntry[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    void (async () => {
      try {
        const res = await fetch(`/api/admin/users/${params.id}/timeline`);
        if (res.ok) {
          const data = await res.json();
          setUser(data.user || null);
          setTimeline(data.timeline || []);
        }
      } finally {
        setLoading(false);
      }
    })();
  }, [params.id]);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Link href="/admin/users">
          <Button variant="ghost" size="icon" aria-label="Geri">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div>
          <h1 className="text-lg font-bold text-slate-900 dark:text-white">
            Kullanıcı Zaman Çizelgesi
          </h1>
          <p className="text-[11px] text-slate-500">ID: {params.id}</p>
        </div>
      </div>

      {loading ? (
        <Card className="p-6 text-center text-xs text-slate-400">Zaman çizelgesi yükleniyor...</Card>
      ) : (
        <>
          {user ? (
            <Card className="p-4 flex items-center justify-between">
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-white">{user.display_name}</p>
                <p className="text-xs text-slate-500">{user.email}</p>
              </div>
              <Badge variant={user.status === "active" ? "success" : "danger"}>{user.status}</Badge>
            </Card>
          ) : null}

          <Card className="divide-y divide-slate-100 p-0 dark:divide-slate-800">
            {timeline.length === 0 ? (
              <p className="p-6 text-center text-xs text-slate-400">Bu kullanıcı için kayıtlı olay bulunmuyor.</p>
            ) : (
              timeline.map((item) => (
                <div key={item.id} className="flex items-start gap-3 p-3">
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {item.category === "audit" ? (
                      <ShieldCheck className="h-3.5 w-3.5 text-rose-500" />
                    ) : item.category === "game" ? (
                      <Gamepad2 className="h-3.5 w-3.5 text-emerald-500" />
                    ) : (
                      <Activity className="h-3.5 w-3.5 text-primary-500" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-xs font-bold text-slate-900 dark:text-white">{item.title}</p>
                      <span className="flex items-center gap-0.5 text-[10px] text-slate-400 shrink-0">
                        <Clock className="h-3 w-3" />
                        {new Date(item.timestamp).toLocaleString("tr-TR")}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500 break-all">{item.detail}</p>
                  </div>
                </div>
              ))
            )}
          </Card>
        </>
      )}
    </div>
  );
}
