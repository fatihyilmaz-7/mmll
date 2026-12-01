"use client";

import * as React from "react";
import Link from "next/link";
import { PhoneCall, PhoneIncoming, PhoneMissed, Clock, Users } from "lucide-react";
import { Badge, Button, Card } from "@/components/ui";

interface CallHistoryItem {
  id: string;
  title: string;
  scope_type: string;
  status: string;
  started_at: string;
  ended_at: string | null;
  caller?: { display_name?: string };
  receipts?: Array<{ recipient_id: string; status: string }>;
}

export default function CallsHistoryPage() {
  const [calls, setCalls] = React.useState<CallHistoryItem[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    void (async () => {
      try {
        const res = await fetch("/api/calls");
        if (res.ok) {
          const data = await res.json();
          setCalls(data.calls || []);
        }
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="flex items-center gap-1.5 text-lg font-bold text-slate-900 dark:text-white">
            <PhoneCall className="h-5 w-5 text-emerald-600" />
            Ders Çağrısı Geçmişi
          </h1>
          <p className="text-[11px] text-slate-500">
            Canlı ders çağrıları, teslim makbuzları ve katılım durumları
          </p>
        </div>
        <Link href="/contact">
          <Button size="sm" variant="primary" className="gap-1">
            <PhoneIncoming className="h-3.5 w-3.5" />
            Çağrı Başlat
          </Button>
        </Link>
      </div>

      <Card className="divide-y divide-slate-100 p-0 dark:divide-slate-800">
        {loading ? (
          <p className="p-6 text-center text-xs text-slate-400">Çağrı geçmişi yükleniyor...</p>
        ) : calls.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <PhoneMissed className="mx-auto h-8 w-8 text-slate-300" />
            <p className="text-xs text-slate-500">Henüz kayıtlı bir ders çağrısı bulunmuyor.</p>
          </div>
        ) : (
          calls.map((call) => {
            const answered = (call.receipts || []).filter((r) => r.status === "answered").length;
            const total = (call.receipts || []).length;
            return (
              <Link
                key={call.id}
                href={`/calls/${call.id}`}
                className="flex items-center justify-between gap-3 p-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/40"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="truncate text-xs font-bold text-slate-900 dark:text-white">{call.title}</p>
                    <Badge variant={call.status === "active" || call.status === "ringing" ? "live" : "outline"}>
                      {call.status}
                    </Badge>
                  </div>
                  <p className="mt-0.5 flex items-center gap-2 text-[10px] text-slate-500">
                    <span>{call.caller?.display_name || "Öğretmen"}</span>
                    <span className="flex items-center gap-0.5">
                      <Clock className="h-3 w-3" />
                      {new Date(call.started_at).toLocaleString("tr-TR")}
                    </span>
                    <span className="flex items-center gap-0.5">
                      <Users className="h-3 w-3" />
                      {answered}/{total} katıldı
                    </span>
                  </p>
                </div>
                <Badge variant="outline">{call.scope_type}</Badge>
              </Link>
            );
          })
        )}
      </Card>
    </div>
  );
}
