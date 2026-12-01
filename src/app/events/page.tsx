"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  FileText,
  Plus,
  Upload,
  Users,
} from "lucide-react";
import { Badge, Button, Card, useToast } from "@/components/ui";
import { EventCreateModal } from "@/components/events/event-create-modal";
import { usePlatform, type EventDTO } from "@/lib/platform/platform-context";

const DEFAULT_SVG: Record<string, string> = {
  GAME: "/assets/event-defaults/game.svg",
  FILM: "/assets/event-defaults/film.svg",
  SPEAKING_CLUB: "/assets/event-defaults/speaking.svg",
  LESSON: "/assets/event-defaults/lesson.svg",
};

const TOPIC_LABELS: Record<string, string> = {
  GAME: "Oyun",
  FILM: "Film",
  SPEAKING_CLUB: "Speaking Club",
  LESSON: "Ders",
};

export default function EventsPage() {
  const router = useRouter();
  const { addToast } = useToast();
  const { data, loading, isStaff, refresh, setSpeakingSheetOpen } = usePlatform();

  const [expandedId, setExpandedId] = React.useState<string | null>(null);
  const [createOpen, setCreateOpen] = React.useState(false);

  if (loading || !data) {
    return <div className="h-48 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />;
  }

  const handleJoin = async (event: EventDTO) => {
    await fetch("/api/platform/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "join", eventId: event.id }),
    });
    await refresh();

    if (event.delivery === "GOOGLE_MEET") {
      window.open(event.targetLink, "_blank", "noopener,noreferrer");
    } else if (event.delivery === "SPEAKING_ROOM") {
      await fetch("/api/platform/speaking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "join", roomId: event.targetLink }),
      });
      await refresh();
      setSpeakingSheetOpen(true);
    } else {
      router.push("/games");
    }
  };

  const handleAttachPdf = async (eventId: string, file: File | null) => {
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    fd.append("kind", "pdf");
    const up = await fetch("/api/uploads", { method: "POST", body: fd });
    const upData = await up.json().catch(() => ({}));
    if (!up.ok) {
      addToast(upData.error || "PDF yüklenemedi.", "error");
      return;
    }
    const res = await fetch("/api/platform/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "attach_homework",
        eventId,
        homeworkTitle: upData.fileName,
        homeworkPdfUrl: upData.url,
        homeworkPdfName: upData.fileName,
      }),
    });
    if (res.ok) {
      addToast("Etkinliğe ödev PDF eklendi.", "success");
      await refresh();
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">Etkinlikler</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Sınıfına, gruplarına veya sana özel atanmış canlı ders, film, oyun ve Speaking Club etkinlikleri
          </p>
        </div>
        {isStaff ? (
          <Button size="sm" onClick={() => setCreateOpen(true)} className="gap-1.5 shrink-0">
            <Plus className="h-4 w-4" />
            Etkinlik Oluştur
          </Button>
        ) : null}
      </div>

      {data.events.length === 0 ? (
        <Card className="border-dashed p-10 text-center space-y-2">
          <CalendarDays className="mx-auto h-8 w-8 text-slate-300" />
          <p className="text-xs text-slate-500">Şu an katılabileceğin bir etkinlik bulunmuyor.</p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
          {data.events.map((event) => {
            const expanded = expandedId === event.id;
            const cover = event.coverImageUrl || DEFAULT_SVG[event.topic];

            return (
              <Card key={event.id} className="overflow-hidden p-0 self-start">
                <button
                  type="button"
                  onClick={() => setExpandedId((cur) => (cur === event.id ? null : event.id))}
                  className="w-full text-left"
                >
                  <div className="relative h-36 w-full">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={cover} alt={event.title} className="h-full w-full object-cover" />
                    <span className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-slate-900/80 px-2.5 py-1 text-[10px] font-semibold text-white">
                      <CalendarDays className="h-3 w-3" />
                      {new Date(event.startsAt).toLocaleString("tr-TR", {
                        day: "2-digit",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                    <span className="absolute bottom-2.5 left-2.5 rounded-lg bg-white/95 px-2.5 py-0.5 text-[10px] font-bold text-slate-800 dark:bg-slate-900/95 dark:text-slate-100">
                      {event.delivery === "GOOGLE_MEET"
                        ? "Google Meet"
                        : event.delivery === "SPEAKING_ROOM"
                          ? "Speaking Club"
                          : "Oyun Alanı"}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 p-3.5">
                    <div className="min-w-0">
                      <div className="mb-1 flex items-center gap-1.5 flex-wrap">
                        <Badge variant="default">{TOPIC_LABELS[event.topic] || event.topic}</Badge>
                        <span className="text-[11px] text-slate-500">Eğitmen: {event.creatorName}</span>
                        {event.attended ? <Badge variant="success">Katıldın</Badge> : null}
                      </div>
                      <p className="truncate text-sm font-bold text-slate-900 dark:text-white">{event.title}</p>
                      <p className="truncate text-xs text-slate-500">{event.description}</p>
                    </div>
                    {expanded ? <ChevronUp className="h-4 w-4 shrink-0 text-slate-400" /> : <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />}
                  </div>
                </button>

                {expanded ? (
                  <div className="space-y-3 border-t border-slate-100 px-3.5 pb-4 pt-3 dark:border-slate-800">
                    <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      {event.description}
                    </p>

                    <p className="flex items-center gap-1.5 text-[11px] font-medium text-indigo-600 dark:text-indigo-300">
                      <Users className="h-3.5 w-3.5" />
                      Hedef Kitle:{" "}
                      {event.audienceScope === "ALL"
                        ? "Tüm Platform"
                        : event.audienceScope === "CLASS"
                          ? "Sınıf Etkinliği"
                          : event.audienceScope === "GROUP"
                            ? "Özel Grup Etkinliği"
                            : `Seçilmiş ${event.audienceStudentIds.length} Öğrenci`}
                    </p>

                    {/* Homework PDF Mini Section inside Event Card */}
                    {event.homework ? (
                      <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2.5 dark:border-amber-900 dark:bg-amber-950/30">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-rose-100 text-rose-600 dark:bg-rose-950 dark:text-rose-300">
                            <FileText className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-[10px] font-extrabold uppercase tracking-wide text-amber-700 dark:text-amber-400">
                              ÖDEV / HOMEWORK
                            </p>
                            <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                              {event.homework.title}
                            </p>
                          </div>
                        </div>
                        {event.homework.pdfUrl ? (
                          <a
                            href={event.homework.pdfUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-700"
                          >
                            <Download className="h-3.5 w-3.5" />
                            PDF İndir
                          </a>
                        ) : null}
                      </div>
                    ) : null}

                    {isStaff && data.permissions.canSendPdf ? (
                      <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300">
                        <Upload className="h-3.5 w-3.5 text-rose-500" />
                        Bu Etkinliğe Ödev PDF Ekle / Güncelle
                        <input
                          type="file"
                          accept="application/pdf,.pdf"
                          className="hidden"
                          onChange={(e) => void handleAttachPdf(event.id, e.target.files?.[0] ?? null)}
                        />
                      </label>
                    ) : null}

                    <Button variant="accent" className="w-full gap-1.5" onClick={() => void handleJoin(event)}>
                      <ExternalLink className="h-4 w-4" />
                      {event.delivery === "GOOGLE_MEET"
                        ? "Google Meet'e Katıl"
                        : event.delivery === "SPEAKING_ROOM"
                          ? "Speaking Odasına Gir"
                          : "Oyun Etkinliğine Başla"}
                    </Button>
                  </div>
                ) : null}
              </Card>
            );
          })}
        </div>
      )}

      <EventCreateModal open={createOpen} onClose={() => setCreateOpen(false)} />
    </div>
  );
}
