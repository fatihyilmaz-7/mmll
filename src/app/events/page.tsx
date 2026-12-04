"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Award,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  FileText,
  Pencil,
  Plus,
  Send,
  Trash2,
  Upload,
  Users,
} from "lucide-react";
import { Badge, Button, Card, Modal, PasscodeCopyBox, detectMeetingProvider, useToast } from "@/components/ui";
import { EventCreateModal } from "@/components/events/event-create-modal";
import {
  usePlatform,
  type EventDTO,
  type HomeworkSubmissionDTO,
} from "@/lib/platform/platform-context";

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

const STATUS_LABELS: Record<string, { label: string; variant: "default" | "success" | "warning" | "danger" | "outline" }> = {
  scheduled: { label: "Planlandı", variant: "default" },
  live: { label: "CANLI", variant: "success" },
  ended: { label: "Tamamlandı", variant: "outline" },
  cancelled: { label: "İptal", variant: "danger" },
  draft: { label: "Taslak", variant: "warning" },
};

export default function EventsPage() {
  const router = useRouter();
  const { addToast } = useToast();
  const {
    data,
    loading,
    isStaff,
    isSuperAdmin,
    refresh,
    setSpeakingSheetOpen,
    preJoinMicMuted,
  } = usePlatform();

  const [expandedId, setExpandedId] = React.useState<string | null>(null);
  const [createOpen, setCreateOpen] = React.useState(false);
  const [editingEvent, setEditingEvent] = React.useState<EventDTO | null>(null);
  const [deletingEvent, setDeletingEvent] = React.useState<EventDTO | null>(null);
  const [deletingBusy, setDeletingBusy] = React.useState(false);

  // Student homework submission state
  const [hwAnswers, setHwAnswers] = React.useState<Record<string, string>>({});
  const [hwSubmittingId, setHwSubmittingId] = React.useState<string | null>(null);

  // Teacher grading modal state
  const [gradingSub, setGradingSub] = React.useState<HomeworkSubmissionDTO | null>(null);
  const [gradeVal, setGradeVal] = React.useState(90);
  const [feedbackVal, setFeedbackVal] = React.useState("");
  const [gradingBusy, setGradingBusy] = React.useState(false);

  if (loading || !data) {
    return <div className="h-48 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />;
  }

  const handleJoin = (event: EventDTO) => {
    // Open external live link synchronously in click gesture so Safari/iOS never blocks it
    if (event.delivery === "GOOGLE_MEET") {
      window.open(event.targetLink, "_blank", "noopener,noreferrer");
    }

    void (async () => {
      await fetch("/api/platform/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "join", eventId: event.id }),
      }).catch(() => null);

      if (event.delivery === "SPEAKING_ROOM") {
        const roomId = event.targetLink.startsWith("room:")
          ? event.targetLink.replace("room:", "")
          : event.targetLink;
        if (roomId) {
          await fetch("/api/platform/speaking", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "join", roomId, isMuted: preJoinMicMuted }),
          }).catch(() => null);
        }
        await refresh();
        setSpeakingSheetOpen(true);
      } else if (event.delivery !== "GOOGLE_MEET") {
        await refresh();
        router.push(`/games?play=${encodeURIComponent(event.targetLink)}`);
      } else {
        void refresh();
      }
    })();
  };

  const handleDeleteConfirmed = async () => {
    if (!deletingEvent) return;
    setDeletingBusy(true);
    try {
      const res = await fetch("/api/platform/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete", eventId: deletingEvent.id }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        addToast(json.error || "Etkinlik silinemedi.", "error");
        return;
      }
      addToast(`"${deletingEvent.title}" etkinliği silindi.`, "success");
      setDeletingEvent(null);
      await refresh();
    } finally {
      setDeletingBusy(false);
    }
  };

  const handleQuickStatus = async (eventId: string, status: string) => {
    const res = await fetch("/api/platform/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "update_status", eventId, status }),
    });
    if (res.ok) {
      addToast("Etkinlik durumu güncellendi.", "success");
      await refresh();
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
    const pdfName = upData.originalName || upData.fileName || file.name;
    const res = await fetch("/api/platform/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "attach_homework",
        eventId,
        homeworkTitle: pdfName,
        homeworkPdfUrl: upData.url,
        homeworkPdfName: pdfName,
      }),
    });
    if (res.ok) {
      addToast("Etkinliğe ödev PDF eklendi.", "success");
      await refresh();
    }
  };

  const handleSubmitHomework = async (eventId: string, file?: File | null) => {
    const answerText = (hwAnswers[eventId] || "").trim();
    if (!answerText && !file) {
      addToast("Lütfen ödev yanıtınızı yazın veya PDF yükleyin.", "error");
      return;
    }
    setHwSubmittingId(eventId);
    try {
      let attachmentUrl: string | null = null;
      let attachmentName: string | null = null;
      if (file) {
        const fd = new FormData();
        fd.append("file", file);
        fd.append("kind", "pdf");
        const up = await fetch("/api/uploads", { method: "POST", body: fd });
        const upJson = await up.json().catch(() => ({}));
        if (!up.ok) {
          addToast(upJson.error || "PDF yüklenemedi.", "error");
          return;
        }
        attachmentUrl = upJson.url;
        attachmentName = upJson.originalName || file.name;
      }

      const res = await fetch("/api/platform/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "submit_homework",
          eventId,
          answerText: answerText || `${attachmentName} dosyası ile teslim edildi.`,
          attachmentUrl,
          attachmentName,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        addToast(json.error || "Ödev gönderilemedi.", "error");
        return;
      }
      addToast("Ödeviniz başarıyla teslim edildi!", "success");
      setHwAnswers((prev) => ({ ...prev, [eventId]: "" }));
      await refresh();
    } finally {
      setHwSubmittingId(null);
    }
  };

  const handleGradeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gradingSub) return;
    setGradingBusy(true);
    try {
      const res = await fetch("/api/platform/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "grade_homework",
          submissionId: gradingSub.id,
          grade: Number(gradeVal),
          teacherFeedback: feedbackVal,
        }),
      });
      if (res.ok) {
        addToast("Ödev puanlandı ve öğrenciye bildirim gönderildi.", "success");
        setGradingSub(null);
        await refresh();
      }
    } finally {
      setGradingBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">Etkinlikler</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isSuperAdmin
              ? "SuperAdmin yetkisiyle sistemdeki tüm etkinlikleri düzenleyebilir, durumunu değiştirebilir veya silebilirsiniz."
              : "Sınıfına, gruplarına veya sana özel atanmış canlı ders, film, oyun ve Speaking Club etkinlikleri"}
          </p>
        </div>
        {isStaff ? (
          <Button size="sm" onClick={() => setCreateOpen(true)} className="shrink-0 gap-1.5">
            <Plus className="h-4 w-4" />
            Etkinlik Oluştur
          </Button>
        ) : null}
      </div>

      {data.events.length === 0 ? (
        <Card className="space-y-2 border-dashed p-10 text-center">
          <CalendarDays className="mx-auto h-8 w-8 text-slate-300" />
          <p className="text-xs text-slate-500">
            Henüz oluşturulmuş bir etkinlik bulunmuyor.
            {isStaff ? " Sağ üstteki 'Etkinlik Oluştur' butonuyla ilk etkinliği açabilirsiniz." : ""}
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
          {data.events.map((event) => {
            const expanded = expandedId === event.id;
            const cover = event.coverImageUrl || DEFAULT_SVG[event.topic] || DEFAULT_SVG.LESSON;
            const statusMeta = STATUS_LABELS[event.status] || STATUS_LABELS.scheduled;
            const canManage = isSuperAdmin || event.canManage;
            const mySubmission = event.submissions.find((s) => s.studentId === data.user.id);

            return (
              <Card key={event.id} className="self-start overflow-hidden p-0">
                <div className="relative h-36 w-full">
                  <button
                    type="button"
                    onClick={() => setExpandedId((cur) => (cur === event.id ? null : event.id))}
                    className="h-full w-full text-left"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={cover} alt={event.title} className="h-full w-full object-cover" />
                  </button>

                  <span className="pointer-events-none absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-slate-900/80 px-2.5 py-1 text-[10px] font-semibold text-white">
                    <CalendarDays className="h-3 w-3" />
                    {new Date(event.startsAt).toLocaleString("tr-TR", {
                      day: "2-digit",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>

                  <span className="pointer-events-none absolute bottom-2.5 left-2.5 rounded-lg bg-[#FFEFC4] px-2.5 py-0.5 text-[10px] font-extrabold text-[#086288] shadow-sm">
                    {event.delivery === "GOOGLE_MEET"
                      ? detectMeetingProvider(event.targetLink)
                      : event.delivery === "SPEAKING_ROOM"
                        ? "Speaking Club"
                        : "2D / Platform Oyunu"}
                  </span>

                  {/* Quick Edit / Delete Overlay for SuperAdmin & Event Creator */}
                  {canManage ? (
                    <div className="absolute left-2.5 top-2.5 flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setEditingEvent(event)}
                        className="inline-flex items-center gap-1 rounded-lg bg-white/95 px-2 py-1 text-[11px] font-bold text-slate-800 shadow hover:bg-primary-50 hover:text-primary-700 dark:bg-slate-900/95 dark:text-white"
                        title="Etkinliği Düzenle"
                      >
                        <Pencil className="h-3 w-3" />
                        Düzenle
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingEvent(event)}
                        className="inline-flex items-center gap-1 rounded-lg bg-rose-600/95 px-2 py-1 text-[11px] font-bold text-white shadow hover:bg-rose-700"
                        title="Etkinliği Sil"
                      >
                        <Trash2 className="h-3 w-3" />
                        Sil
                      </button>
                    </div>
                  ) : null}
                </div>

                <button
                  type="button"
                  onClick={() => setExpandedId((cur) => (cur === event.id ? null : event.id))}
                  className="flex w-full items-center justify-between gap-2 p-3.5 text-left"
                >
                  <div className="min-w-0">
                    <div className="mb-1 flex flex-wrap items-center gap-1.5">
                      <Badge variant="default">{TOPIC_LABELS[event.topic] || event.topic}</Badge>
                      <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
                      <span className="text-[11px] text-slate-500">Eğitmen: {event.creatorName}</span>
                      {event.attended ? <Badge variant="success">Katıldın</Badge> : null}
                    </div>
                    <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                      {event.title}
                    </p>
                    <p className="truncate text-xs text-slate-500">{event.description}</p>
                  </div>
                  {expanded ? (
                    <ChevronUp className="h-4 w-4 shrink-0 text-slate-400" />
                  ) : (
                    <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
                  )}
                </button>

                {expanded ? (
                  <div className="space-y-3 border-t border-slate-100 px-3.5 pb-4 pt-3 dark:border-slate-800">
                    <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      {event.description}
                    </p>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="flex items-center gap-1.5 text-[11px] font-medium text-[#086288] dark:text-[#97D7FF]">
                        <Users className="h-3.5 w-3.5" />
                        Hedef Kitle:{" "}
                        {event.audienceScope === "ALL"
                          ? "Tüm Platform"
                          : event.audienceScope === "CLASS"
                            ? "Sınıf Etkinliği"
                            : event.audienceScope === "GROUP"
                              ? "Özel Grup Etkinliği"
                              : `Seçilmiş ${event.audienceStudentIds.length} Öğrenci`}{" "}
                        · {event.participantCount} katılımcı
                      </p>

                      {canManage ? (
                        <select
                          aria-label="Hızlı durum değiştir"
                          value={event.status}
                          onChange={(e) => void handleQuickStatus(event.id, e.target.value)}
                          className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold dark:border-slate-700 dark:bg-slate-800"
                        >
                          <option value="scheduled">Durum: Planlandı</option>
                          <option value="live">Durum: CANLI</option>
                          <option value="ended">Durum: Tamamlandı</option>
                          <option value="cancelled">Durum: İptal</option>
                        </select>
                      ) : null}
                    </div>

                    {event.delivery === "GOOGLE_MEET" && event.meetingPasscode ? (
                      <PasscodeCopyBox
                        passcode={event.meetingPasscode}
                        label="Canlı ders şifresi / katılım kodu"
                      />
                    ) : null}

                    {/* Homework PDF & Interactive Submission Section */}
                    {event.homework ? (
                      <div className="space-y-2.5 rounded-xl border border-amber-200 bg-amber-50/70 p-3 dark:border-amber-900 dark:bg-amber-950/30">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-rose-100 text-rose-600 dark:bg-rose-950 dark:text-rose-300">
                              <FileText className="h-4 w-4" />
                            </span>
                            <div className="min-w-0">
                              <p className="text-[10px] font-extrabold uppercase tracking-wide text-amber-700 dark:text-amber-400">
                                ETKİNLİK ÖDEVİ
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

                        {/* Student Homework Submission */}
                        {!isStaff ? (
                          mySubmission ? (
                            <div className="rounded-xl bg-white p-2.5 text-xs dark:bg-slate-900">
                              <div className="flex items-center justify-between gap-2">
                                <span className="inline-flex items-center gap-1 font-bold text-emerald-700 dark:text-emerald-400">
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  Ödeviniz Teslim Edildi
                                </span>
                                {mySubmission.grade !== null ? (
                                  <Badge variant="success">Puan: {mySubmission.grade}/100</Badge>
                                ) : (
                                  <Badge variant="outline">Değerlendirme Bekleniyor</Badge>
                                )}
                              </div>
                              <p className="mt-1 text-slate-600 dark:text-slate-300">
                                {mySubmission.answerText}
                              </p>
                              {mySubmission.teacherFeedback ? (
                                <p className="mt-1.5 rounded-lg bg-primary-50 p-2 text-[11px] font-medium text-primary-800 dark:bg-primary-950/60 dark:text-primary-200">
                                  <strong>Eğitmen Geri Bildirimi:</strong> {mySubmission.teacherFeedback}
                                </p>
                              ) : null}
                            </div>
                          ) : (
                            <div className="space-y-2 rounded-xl bg-white p-2.5 dark:bg-slate-900">
                              <textarea
                                rows={2}
                                value={hwAnswers[event.id] || ""}
                                onChange={(e) =>
                                  setHwAnswers((prev) => ({ ...prev, [event.id]: e.target.value }))
                                }
                                placeholder="Ödev yanıtınızı İngilizce olarak yazın..."
                                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                              />
                              <div className="flex items-center justify-between gap-2">
                                <label className="cursor-pointer text-[11px] font-semibold text-primary-600 hover:underline">
                                  + PDF İle Teslim Et
                                  <input
                                    type="file"
                                    accept="application/pdf,.pdf"
                                    className="hidden"
                                    onChange={(e) =>
                                      void handleSubmitHomework(event.id, e.target.files?.[0] ?? null)
                                    }
                                  />
                                </label>
                                <Button
                                  size="sm"
                                  disabled={hwSubmittingId === event.id}
                                  onClick={() => void handleSubmitHomework(event.id)}
                                  className="h-7 gap-1 px-2.5 text-[11px]"
                                >
                                  <Send className="h-3 w-3" />
                                  Ödevi Gönder
                                </Button>
                              </div>
                            </div>
                          )
                        ) : event.submissions.length > 0 ? (
                          <div className="space-y-1.5 rounded-xl bg-white p-2.5 dark:bg-slate-900">
                            <p className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                              Öğrenci Ödev Teslimleri ({event.submissions.length})
                            </p>
                            {event.submissions.map((sub) => (
                              <div
                                key={sub.id}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 p-2 text-xs dark:border-slate-800"
                              >
                                <div className="min-w-0 flex-1">
                                  <p className="font-bold text-slate-900 dark:text-white">
                                    {sub.studentName}
                                  </p>
                                  <p className="truncate text-[11px] text-slate-600 dark:text-slate-300">
                                    {sub.answerText}
                                  </p>
                                  {sub.attachmentUrl ? (
                                    <a
                                      href={sub.attachmentUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="text-[11px] font-semibold text-primary-600 hover:underline"
                                    >
                                      Ek PDF: {sub.attachmentName || "İndir"}
                                    </a>
                                  ) : null}
                                </div>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => {
                                    setGradingSub(sub);
                                    setGradeVal(sub.grade ?? 90);
                                    setFeedbackVal(sub.teacherFeedback || "");
                                  }}
                                  className="h-7 gap-1 px-2 text-[11px]"
                                >
                                  <Award className="h-3 w-3 text-amber-500" />
                                  {sub.grade !== null ? `${sub.grade}/100` : "Puanla"}
                                </Button>
                              </div>
                            ))}
                          </div>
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

                    <Button
                      variant="primary"
                      className="w-full gap-1.5"
                      disabled={event.status === "cancelled"}
                      onClick={() => handleJoin(event)}
                    >
                      <ExternalLink className="h-4 w-4" />
                      {event.delivery === "GOOGLE_MEET"
                        ? `${detectMeetingProvider(event.targetLink)} ile Katıl`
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

      {/* Create Modal */}
      <EventCreateModal open={createOpen} onClose={() => setCreateOpen(false)} />

      {/* Edit Modal (SuperAdmin / Creator) */}
      <EventCreateModal
        open={Boolean(editingEvent)}
        editEvent={editingEvent}
        onClose={() => setEditingEvent(null)}
      />

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={Boolean(deletingEvent)}
        onClose={() => setDeletingEvent(null)}
        title="Etkinliği Sil"
        description={
          deletingEvent
            ? `"${deletingEvent.title}" etkinliğini kalıcı olarak silmek istediğinize emin misiniz?`
            : undefined
        }
      >
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={() => setDeletingEvent(null)}>
            Vazgeç
          </Button>
          <Button
            variant="danger"
            isLoading={deletingBusy}
            onClick={() => void handleDeleteConfirmed()}
          >
            <Trash2 className="mr-1.5 h-4 w-4" />
            Evet, Etkinliği Sil
          </Button>
        </div>
      </Modal>

      {/* Teacher Homework Grading Modal */}
      <Modal
        isOpen={Boolean(gradingSub)}
        onClose={() => setGradingSub(null)}
        title={gradingSub ? `${gradingSub.studentName} — Ödev Değerlendirmesi` : ""}
      >
        <form onSubmit={handleGradeSubmit} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-bold">Puan (0 - 100)</label>
            <input
              type="number"
              min={0}
              max={100}
              value={gradeVal}
              onChange={(e) => setGradeVal(Number(e.target.value))}
              className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold dark:border-slate-700 dark:bg-slate-900"
              required
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">Dilbilgisi & Kelime Geri Bildirimi</label>
            <textarea
              rows={3}
              value={feedbackVal}
              onChange={(e) => setFeedbackVal(e.target.value)}
              placeholder="Öğrencinin güçlü yönleri ve düzeltme önerileri..."
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setGradingSub(null)}>
              İptal
            </Button>
            <Button type="submit" isLoading={gradingBusy}>
              Puanı Kaydet
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
