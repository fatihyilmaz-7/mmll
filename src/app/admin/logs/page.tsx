"use client";

import * as React from "react";
import { Download, FileSpreadsheet, Search, Shield } from "lucide-react";
import { Badge, Button, Card } from "@/components/ui";

interface UnifiedLogItem {
  id: string;
  source: "audit" | "activity" | "auth";
  user_id: string | null;
  action: string;
  details: string;
  ip: string | null;
  created_at: string;
}

export default function AdminLogsPage() {
  const [logs, setLogs] = React.useState<UnifiedLogItem[]>([]);
  const [source, setSource] = React.useState<"all" | "audit" | "activity" | "auth">("all");
  const [search, setSearch] = React.useState("");
  const [loading, setLoading] = React.useState(true);

  const loadLogs = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/logs?source=${source}`);
      if (res.ok) {
        const data = await res.json();
        setLogs(data.logs || []);
      }
    } finally {
      setLoading(false);
    }
  }, [source]);

  React.useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  const filtered = logs.filter((row) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      row.action.toLowerCase().includes(q) ||
      row.details.toLowerCase().includes(q) ||
      (row.ip || "").toLowerCase().includes(q)
    );
  });

  const handleExportCsv = () => {
    window.open(`/api/admin/logs?source=${source}&format=csv`, "_blank");
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h1 className="flex items-center gap-1.5 text-lg font-bold text-slate-900 dark:text-white">
            <Shield className="h-5 w-5 text-[#086288] dark:text-[#97D7FF]" />
            Birleşik Denetim & Aktivite Logları
          </h1>
          <p className="text-[11px] text-slate-500">
            Append-only audit, kimlik doğrulama ve telemetri olay akışı
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={handleExportCsv} className="gap-1.5">
          <Download className="h-3.5 w-3.5" />
          CSV İndir
        </Button>
      </div>

      <div className="grid grid-cols-4 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
        {(["all", "audit", "activity", "auth"] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setSource(tab)}
            className={`rounded-lg py-1.5 text-[11px] font-semibold transition ${
              source === tab
                ? "bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white"
                : "text-slate-500"
            }`}
          >
            {tab === "all" ? "Tümü" : tab === "audit" ? "Audit" : tab === "activity" ? "Aktivite" : "Auth"}
          </button>
        ))}
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Olay, detay veya IP ara..."
          className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-900"
        />
      </div>

      <Card className="divide-y divide-slate-100 p-0 dark:divide-slate-800">
        {loading ? (
          <p className="p-6 text-center text-xs text-slate-400">Log kayıtları yükleniyor...</p>
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center space-y-1.5">
            <FileSpreadsheet className="mx-auto h-7 w-7 text-slate-300" />
            <p className="text-xs text-slate-500">Filtreyle eşleşen log kaydı bulunamadı.</p>
          </div>
        ) : (
          filtered.map((item) => (
            <div key={`${item.source}-${item.id}`} className="p-3 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Badge
                    variant={
                      item.source === "audit"
                        ? "danger"
                        : item.source === "auth"
                          ? "warning"
                          : "default"
                    }
                  >
                    {item.source.toUpperCase()}
                  </Badge>
                  <span className="font-mono text-xs font-bold text-slate-900 dark:text-white">
                    {item.action}
                  </span>
                </div>
                <span className="font-mono text-[10px] text-slate-400">
                  {new Date(item.created_at).toLocaleString("tr-TR")}
                </span>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 break-all">{item.details}</p>
              {item.ip ? <p className="text-[10px] text-slate-400">IP: {item.ip}</p> : null}
            </div>
          ))
        )}
      </Card>
    </div>
  );
}
