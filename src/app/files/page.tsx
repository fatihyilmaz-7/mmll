"use client";

import * as React from "react";
import { Download, FileText, ShieldCheck, Upload, Loader2 } from "lucide-react";
import { Badge, Button, Card, useToast } from "@/components/ui";

interface FileItem {
  id: string;
  storage_key: string;
  mime: string;
  size: number;
  kind: string;
  av_scan_status: "pending" | "clean" | "infected";
  created_at: string;
}

export default function FilesPage() {
  const { addToast } = useToast();
  const [files, setFiles] = React.useState<FileItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [uploading, setUploading] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement | null>(null);

  const loadFiles = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/files");
      if (res.ok) {
        const data = await res.json();
        setFiles(data.files || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadFiles();
  }, [loadFiles]);

  const handleUpload = async (file: File | null) => {
    if (!file) return;
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      addToast("Yalnızca PDF dosyaları kabul edilir.", "error");
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/files", { method: "POST", body: formData });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        addToast(data.error || "Dosya yüklenemedi.", "error");
        return;
      }
      addToast("PDF başarıyla yüklendi ve güvenlik kuyruğuna alındı.", "success", file.name);
      void loadFiles();
    } catch {
      addToast("Yükleme hatası oluştu.", "error");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const handleDownload = async (fileId: string) => {
    const res = await fetch(`/api/files/${fileId}/url`);
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.url) {
      addToast(data.error || "İmzalı indirme bağlantısı üretilemedi.", "error");
      return;
    }
    window.open(data.url, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-bold text-slate-900 dark:text-white">PDF ve Ders Materyalleri</h1>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            AV taramalı özel depolama ve 60 saniyelik imzalı indirme bağlantıları
          </p>
        </div>
        <div>
          <input
            ref={inputRef}
            type="file"
            accept="application/pdf,.pdf"
            className="hidden"
            onChange={(e) => void handleUpload(e.target.files?.[0] ?? null)}
          />
          <Button size="sm" onClick={() => inputRef.current?.click()} disabled={uploading} className="gap-1.5">
            {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
            PDF Yükle
          </Button>
        </div>
      </div>

      <Card className="divide-y divide-slate-100 p-0 dark:divide-slate-800">
        {loading ? (
          <p className="p-6 text-center text-xs text-slate-400">Dosyalar yükleniyor...</p>
        ) : files.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <FileText className="mx-auto h-8 w-8 text-slate-300" />
            <p className="text-xs text-slate-500">Henüz yüklenmiş bir PDF materyali bulunmuyor.</p>
          </div>
        ) : (
          files.map((file) => {
            const name = file.storage_key.split("/").pop() || file.storage_key;
            return (
              <div key={file.id} className="flex items-center justify-between gap-3 p-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-950 dark:text-rose-300">
                    <FileText className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">{name}</p>
                    <p className="text-[10px] text-slate-500">
                      {Math.max(1, Math.round(file.size / 1024))} KB ·{" "}
                      {new Date(file.created_at).toLocaleDateString("tr-TR")}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Badge
                    variant={
                      file.av_scan_status === "clean"
                        ? "success"
                        : file.av_scan_status === "infected"
                          ? "danger"
                          : "warning"
                    }
                  >
                    <ShieldCheck className="h-3 w-3 mr-0.5" />
                    {file.av_scan_status}
                  </Badge>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={file.av_scan_status === "infected"}
                    onClick={() => void handleDownload(file.id)}
                    aria-label="İndir"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            );
          })
        )}
      </Card>
    </div>
  );
}
