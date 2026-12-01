"use client";

import * as React from "react";
import { CheckCircle2, Clock, Download, FileText, Plus, Send, Trash2 } from "lucide-react";
import { Badge, Button, Card, Input, useToast } from "@/components/ui";
import type { AssignmentDTO } from "@/lib/assignments/types";

interface AssignmentPanelProps {
  eventId: string;
  canManage: boolean;
}

export function AssignmentPanel({ eventId, canManage }: AssignmentPanelProps) {
  const { addToast } = useToast();
  const [assignments, setAssignments] = React.useState<AssignmentDTO[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [showForm, setShowForm] = React.useState(false);

  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [dueAt, setDueAt] = React.useState("");
  const [pdfFileId, setPdfFileId] = React.useState("");
  const [creating, setCreating] = React.useState(false);

  const [submittingId, setSubmittingId] = React.useState<string | null>(null);
  const [submissionText, setSubmissionText] = React.useState("");

  const loadAssignments = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/events/${eventId}/assignments`);
      if (res.ok) {
        const data = await res.json();
        setAssignments(data.assignments || []);
      }
    } finally {
      setLoading(false);
    }
  }, [eventId]);

  React.useEffect(() => {
    void loadAssignments();
  }, [loadAssignments]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setCreating(true);
    try {
      const res = await fetch(`/api/events/${eventId}/assignments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim() || null,
          dueAt: dueAt ? new Date(dueAt).toISOString() : null,
          pdfFileId: pdfFileId.trim() || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        addToast(data.error || "Ödev oluşturulamadı.", "error");
        return;
      }
      addToast("Ödev başarıyla atandı.", "success");
      setTitle("");
      setDescription("");
      setDueAt("");
      setPdfFileId("");
      setShowForm(false);
      void loadAssignments();
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/assignments/${id}`, { method: "DELETE" });
    if (res.ok) {
      addToast("Ödev silindi.", "info");
      setAssignments((prev) => prev.filter((item) => item.id !== id));
    }
  };

  const handleStudentSubmit = async (assignmentId: string) => {
    if (!submissionText.trim()) return;
    const res = await fetch(`/api/assignments/${assignmentId}/submissions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contentText: submissionText.trim() }),
    });
    if (res.ok) {
      addToast("Ödev tesliminiz kaydedildi!", "success");
      setSubmittingId(null);
      setSubmissionText("");
    } else {
      const data = await res.json().catch(() => ({}));
      addToast(data.error || "Teslim gönderilemedi.", "error");
    }
  };

  const openPdf = async (fileId: string) => {
    const res = await fetch(`/api/files/${fileId}/url`);
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.url) {
      window.open(data.url, "_blank", "noopener,noreferrer");
    }
  };

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white">Etkinlik Ödevleri & PDF</h2>
        {canManage ? (
          <Button size="sm" variant="outline" onClick={() => setShowForm((v) => !v)} className="gap-1">
            <Plus className="h-3.5 w-3.5" />
            Ödev Ekle
          </Button>
        ) : null}
      </div>

      {showForm && canManage ? (
        <Card className="p-4">
          <form onSubmit={handleCreate} className="space-y-3">
            <Input
              label="Ödev Başlığı"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Past Continuous Çalışma Kağıdı"
              required
            />
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Açıklama
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                placeholder="Öğrencilerin tamamlaması gereken adımları yazın..."
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="Son Teslim Tarihi"
                type="datetime-local"
                value={dueAt}
                onChange={(e) => setDueAt(e.target.value)}
              />
              <Input
                label="PDF Dosya ID (Opsiyonel)"
                value={pdfFileId}
                onChange={(e) => setPdfFileId(e.target.value)}
                placeholder="UUID"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" size="sm" variant="ghost" onClick={() => setShowForm(false)}>
                İptal
              </Button>
              <Button type="submit" size="sm" disabled={creating}>
                {creating ? "Kaydediliyor..." : "Ödevi Ata"}
              </Button>
            </div>
          </form>
        </Card>
      ) : null}

      {loading ? (
        <Card className="p-4 text-center text-xs text-slate-400">Ödevler yükleniyor...</Card>
      ) : assignments.length === 0 ? (
        <Card className="border-dashed p-5 text-center text-xs text-slate-400">
          Bu etkinlik için henüz ödev atanmamış.
        </Card>
      ) : (
        <div className="space-y-2.5">
          {assignments.map((item) => (
            <Card key={item.id} className="p-3.5 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <p className="text-xs font-bold text-slate-900 dark:text-white">{item.title}</p>
                    <Badge
                      variant={
                        item.due_state === "overdue"
                          ? "danger"
                          : item.due_state === "due_soon"
                            ? "warning"
                            : "success"
                      }
                    >
                      <Clock className="h-3 w-3 mr-0.5" />
                      {item.due_at ? new Date(item.due_at).toLocaleDateString("tr-TR") : "Süresiz"}
                    </Badge>
                  </div>
                  {item.description ? (
                    <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">{item.description}</p>
                  ) : null}
                </div>
                {canManage ? (
                  <Button size="icon" variant="ghost" onClick={() => void handleDelete(item.id)} aria-label="Ödevi Sil">
                    <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                  </Button>
                ) : null}
              </div>

              {item.pdf ? (
                <button
                  type="button"
                  onClick={() => void openPdf(item.pdf!.id)}
                  className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-left text-xs hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/60"
                >
                  <span className="flex items-center gap-2 truncate font-medium">
                    <FileText className="h-4 w-4 text-rose-500 shrink-0" />
                    <span className="truncate">{item.pdf.file_name}</span>
                  </span>
                  <Download className="h-4 w-4 text-emerald-600 shrink-0" />
                </button>
              ) : null}

              {!canManage ? (
                submittingId === item.id ? (
                  <div className="space-y-2 pt-1">
                    <textarea
                      rows={3}
                      value={submissionText}
                      onChange={(e) => setSubmissionText(e.target.value)}
                      placeholder="Ödev yanıtınızı veya çalışma notlarınızı buraya yazın..."
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                    />
                    <div className="flex justify-end gap-2">
                      <Button size="sm" variant="ghost" onClick={() => setSubmittingId(null)}>
                        İptal
                      </Button>
                      <Button size="sm" onClick={() => void handleStudentSubmit(item.id)} className="gap-1">
                        <Send className="h-3.5 w-3.5" />
                        Teslim Et
                      </Button>
                    </div>
                  </div>
                ) : (
                  <Button
                    size="sm"
                    variant="outline"
                    className="w-full gap-1.5"
                    onClick={() => setSubmittingId(item.id)}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    Ödevi Teslim Et
                  </Button>
                )
              ) : null}
            </Card>
          ))}
        </div>
      )}
    </section>
  );
}
