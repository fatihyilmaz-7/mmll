"use client";

import * as React from "react";
import { FileText, Image as ImageIcon, Save, Upload } from "lucide-react";
import { Button, Input, Modal, useToast } from "@/components/ui";
import { usePlatform, type EventDTO } from "@/lib/platform/platform-context";

type TopicType = "GAME" | "FILM" | "SPEAKING_CLUB" | "LESSON";
type DeliveryType = "INTERNAL_GAME" | "SPEAKING_ROOM" | "GOOGLE_MEET";
type AudienceScope = "ALL" | "CLASS" | "GROUP" | "CUSTOM";
type EventStatusType = "draft" | "scheduled" | "live" | "ended" | "cancelled";

const TOPIC_META: Record<TopicType, { label: string; svg: string }> = {
  LESSON: { label: "Ders", svg: "/assets/event-defaults/lesson.svg" },
  SPEAKING_CLUB: { label: "Speaking Club", svg: "/assets/event-defaults/speaking.svg" },
  GAME: { label: "Oyun", svg: "/assets/event-defaults/game.svg" },
  FILM: { label: "Film", svg: "/assets/event-defaults/film.svg" },
};

const GAME_OPTIONS = [
  { slug: "super-word-quest", label: "Super Word Quest 2D (Mario Platformer)" },
  { slug: "lexi-blocks", label: "LexiBlocks 2D (Tetris Kelime Blokları)" },
  { slug: "block-blast-edu", label: "Word Block Blast 2D (8x8 Blok Bulmacası)" },
  { slug: "word-invaders", label: "Galactic Word Invaders 2D (Uzay Nişancısı)" },
  { slug: "pac-word-maze", label: "Pac-Word Maze 2D (Labirent)" },
  { slug: "quiz-battle", label: "Quiz Battle Arena" },
  { slug: "word-match", label: "Word Match & Memory" },
  { slug: "sentence-builder", label: "Sentence Builder" },
  { slug: "listening-challenge", label: "Listening Challenge" },
  { slug: "speed-spelling", label: "Speed Spelling Bee" },
];

interface EventCreateModalProps {
  open: boolean;
  onClose: () => void;
  editEvent?: EventDTO | null;
  onSaved?: () => void;
}

function toLocalDateTimeInput(iso: string | undefined): string {
  try {
    const dt = iso ? new Date(iso) : new Date(Date.now() + 2 * 3600_000);
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
  } catch {
    return new Date(Date.now() + 2 * 3600_000).toISOString().slice(0, 16);
  }
}

export function EventCreateModal({ open, onClose, editEvent, onSaved }: EventCreateModalProps) {
  const { addToast } = useToast();
  const { data, isSuperAdmin, refresh } = usePlatform();

  const isEditing = Boolean(editEvent);

  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [topic, setTopic] = React.useState<TopicType>("LESSON");
  const [delivery, setDelivery] = React.useState<DeliveryType>("GOOGLE_MEET");
  const [targetLink, setTargetLink] = React.useState("https://meet.google.com/");
  const [meetingPasscode, setMeetingPasscode] = React.useState("");
  const [startsAt, setStartsAt] = React.useState(() => toLocalDateTimeInput(undefined));
  const [status, setStatus] = React.useState<EventStatusType>("scheduled");
  const [audienceScope, setAudienceScope] = React.useState<AudienceScope>("ALL");
  const [selectedClassId, setSelectedClassId] = React.useState("");
  const [selectedGroupId, setSelectedGroupId] = React.useState("");
  const [selectedStudents, setSelectedStudents] = React.useState<string[]>([]);
  const [coverUrl, setCoverUrl] = React.useState<string | null>(null);
  const [homeworkTitle, setHomeworkTitle] = React.useState("");
  const [homeworkPdf, setHomeworkPdf] = React.useState<{ url: string; name: string } | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const classes = React.useMemo(() => data?.classes ?? [], [data?.classes]);
  const groups = React.useMemo(() => data?.groups ?? [], [data?.groups]);
  const students = data?.visibleStudents || [];
  const rooms = data?.speakingRooms || [];

  // Populate fields strictly once when opening so background refreshes never wipe typed input
  const initSessionRef = React.useRef<string>("");
  React.useEffect(() => {
    if (!open) {
      initSessionRef.current = "";
      return;
    }
    const key = `${editEvent?.id || "new"}`;
    if (initSessionRef.current === key) return;
    initSessionRef.current = key;

    if (editEvent) {
      setTitle(editEvent.title);
      setDescription(editEvent.description);
      setTopic(editEvent.topic);
      setDelivery(editEvent.delivery);
      setTargetLink(editEvent.targetLink);
      setMeetingPasscode(editEvent.meetingPasscode || "");
      setStartsAt(toLocalDateTimeInput(editEvent.startsAt));
      setStatus(
        (["draft", "scheduled", "live", "ended", "cancelled"].includes(editEvent.status)
          ? editEvent.status
          : "scheduled") as EventStatusType
      );
      setAudienceScope(
        (["ALL", "CLASS", "GROUP", "CUSTOM"].includes(editEvent.audienceScope)
          ? editEvent.audienceScope
          : "ALL") as AudienceScope
      );
      setSelectedClassId(editEvent.audienceClassId || classes[0]?.id || "");
      setSelectedGroupId(editEvent.audienceGroupId || groups[0]?.id || "");
      setSelectedStudents(editEvent.audienceStudentIds || []);
      setCoverUrl(editEvent.coverImageUrl);
      setHomeworkTitle(editEvent.homework?.title || "");
      setHomeworkPdf(
        editEvent.homework?.pdfUrl
          ? {
              url: editEvent.homework.pdfUrl,
              name: editEvent.homework.pdfName || editEvent.homework.title,
            }
          : null
      );
    } else {
      setTitle("");
      setDescription("");
      setTopic("LESSON");
      setDelivery("GOOGLE_MEET");
      setTargetLink("https://meet.google.com/");
      setMeetingPasscode("");
      setStartsAt(toLocalDateTimeInput(undefined));
      setStatus("scheduled");
      setAudienceScope(isSuperAdmin ? "ALL" : classes.length > 0 ? "CLASS" : "CUSTOM");
      setSelectedClassId(classes[0]?.id || "");
      setSelectedGroupId(groups[0]?.id || "");
      setSelectedStudents([]);
      setCoverUrl(null);
      setHomeworkTitle("");
      setHomeworkPdf(null);
    }
  }, [open, editEvent, classes, groups, isSuperAdmin]);

  const handleUpload = async (file: File | null, kind: "image" | "pdf") => {
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    fd.append("kind", kind);
    const res = await fetch("/api/uploads", { method: "POST", body: fd });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      addToast(json.error || "Dosya yüklenemedi.", "error");
      return;
    }
    const uploadedName = json.originalName || json.fileName || file.name;
    if (kind === "image") {
      setCoverUrl(json.url);
      addToast("Kapak fotoğrafı Supabase Storage'a yüklendi.", "success");
    } else {
      setHomeworkPdf({ url: json.url, name: uploadedName });
      if (!homeworkTitle) setHomeworkTitle(uploadedName);
      addToast("Ödev PDF dosyası yüklendi.", "success");
    }
  };

  const toggleStudent = (id: string) => {
    setSelectedStudents((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) return;
    setSubmitting(true);
    try {
      const resolvedTarget =
        delivery === "SPEAKING_ROOM"
          ? targetLink || rooms[0]?.id || ""
          : delivery === "INTERNAL_GAME"
            ? targetLink || "super-word-quest"
            : targetLink.trim();

      if (delivery === "SPEAKING_ROOM" && !resolvedTarget) {
        addToast("Önce Speaking Club içinde en az bir oda açın veya Google Meet / Oyun seçin.", "error");
        setSubmitting(false);
        return;
      }

      const payload = {
        action: isEditing ? "update" : "create",
        ...(isEditing && editEvent ? { eventId: editEvent.id } : {}),
        title: title.trim(),
        description: description.trim(),
        topic,
        delivery,
        targetLink: resolvedTarget,
        meetingPasscode: delivery === "GOOGLE_MEET" ? meetingPasscode.trim() || null : null,
        coverImageUrl: coverUrl,
        startsAt,
        status,
        audienceScope,
        audienceClassId: audienceScope === "CLASS" ? selectedClassId || null : null,
        audienceGroupId: audienceScope === "GROUP" ? selectedGroupId || null : null,
        audienceStudentIds: audienceScope === "CUSTOM" ? selectedStudents : [],
        homeworkTitle: homeworkTitle.trim() || null,
        homeworkPdfUrl: homeworkPdf?.url || null,
        homeworkPdfName: homeworkPdf?.name || null,
      };

      const res = await fetch("/api/platform/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        addToast(json.error || "Etkinlik kaydedilemedi.", "error");
        return;
      }

      addToast(
        isEditing ? "Etkinlik başarıyla güncellendi!" : "Etkinlik başarıyla oluşturuldu!",
        "success"
      );
      await refresh();
      onSaved?.();
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={open}
      onClose={onClose}
      title={isEditing ? "Etkinliği Düzenle / Değiştir" : "Yeni Etkinlik Oluştur"}
    >
      <form onSubmit={handleSubmit} className="max-h-[75vh] space-y-3.5 overflow-y-auto pr-1">
        {/* Topic selector with 4 unique default SVGs */}
        <div>
          <label className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200">
            Konu Seçimi (Zorunlu — Varsayılan SVG Kapak)
          </label>
          <div className="grid grid-cols-2 gap-2">
            {(Object.keys(TOPIC_META) as TopicType[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setTopic(key)}
                className={`overflow-hidden rounded-xl border text-left transition ${
                  topic === key
                    ? "border-primary-500 ring-2 ring-primary-500/20"
                    : "border-slate-200 dark:border-slate-700"
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={TOPIC_META[key].svg}
                  alt={TOPIC_META[key].label}
                  className="h-14 w-full object-cover"
                />
                <p className="px-2 py-1 text-[11px] font-bold text-slate-800 dark:text-slate-100">
                  {TOPIC_META[key].label}
                </p>
              </button>
            ))}
          </div>
        </div>

        <Input
          label="Etkinlik Başlığı"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="B1 Speaking & Grammar Workshop"
          required
        />

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Açıklama & Ders Kazanımları
          </label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
            placeholder="Ders içeriği, materyaller ve hedeflenen kazanımlar..."
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
          />
        </div>

        {/* Status selector (especially useful for SuperAdmin editing/changing events) */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Input
            label="Başlangıç Zamanı"
            type="datetime-local"
            value={startsAt}
            onChange={(e) => setStartsAt(e.target.value)}
            required
          />
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Etkinlik Durumu
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as EventStatusType)}
              className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="scheduled">Planlandı (Scheduled)</option>
              <option value="live">Şu An Canlı (Live)</option>
              <option value="ended">Tamamlandı (Ended)</option>
              <option value="cancelled">İptal Edildi (Cancelled)</option>
              <option value="draft">Taslak (Draft)</option>
            </select>
          </div>
        </div>

        {/* Delivery & Required Link */}
        <div className="grid grid-cols-3 gap-1.5">
          {(
            [
              ["GOOGLE_MEET", "Canlı Link (Meet / Zoom)"],
              ["SPEAKING_ROOM", "Speaking Odası"],
              ["INTERNAL_GAME", "2D / Platform Oyunu"],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => {
                setDelivery(val);
                if (val === "GOOGLE_MEET") setTargetLink("https://meet.google.com/");
                else if (val === "SPEAKING_ROOM") setTargetLink(rooms[0]?.id || "");
                else setTargetLink("super-word-quest");
              }}
              className={`rounded-xl border px-2 py-2 text-[11px] font-semibold ${
                delivery === val
                  ? "border-primary-500 bg-primary-50 text-primary-700 dark:bg-primary-950 dark:text-primary-300"
                  : "border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {delivery === "GOOGLE_MEET" ? (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <Input
              label="Canlı Ders Linki (Google Meet / Zoom / Teams)"
              value={targetLink}
              onChange={(e) => setTargetLink(e.target.value)}
              placeholder="https://meet.google.com/... veya https://zoom.us/..."
              required
            />
            <Input
              label="Ders Şifresi / Katılım Kodu (Opsiyonel)"
              value={meetingPasscode}
              onChange={(e) => setMeetingPasscode(e.target.value)}
              placeholder="Örn: 592649 veya PASS24"
              maxLength={64}
            />
          </div>
        ) : delivery === "SPEAKING_ROOM" ? (
          <div>
            <label className="mb-1 block text-xs font-semibold">Hedef Speaking Odası</label>
            {rooms.length === 0 ? (
              <p className="rounded-xl border border-amber-200 bg-amber-50 p-2 text-xs text-amber-700">
                Henüz açık Speaking Club odası yok. Önce Speaking Club içinden bir oda açın.
              </p>
            ) : (
              <select
                value={targetLink}
                onChange={(e) => setTargetLink(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
              >
                {rooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.title} ({r.level})
                  </option>
                ))}
              </select>
            )}
          </div>
        ) : (
          <div>
            <label className="mb-1 block text-xs font-semibold">Hedef Oyun</label>
            <select
              value={targetLink}
              onChange={(e) => setTargetLink(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
            >
              {GAME_OPTIONS.map((g) => (
                <option key={g.slug} value={g.slug}>
                  {g.label}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Audience Targeting */}
        <div className="space-y-2 rounded-2xl border border-slate-200 p-3 dark:border-slate-800">
          <label className="block text-xs font-bold text-slate-800 dark:text-slate-100">
            Hedef Kitle (Tüm Öğrenciler, Sınıf, Grup veya Özel Öğrenci Seçimi)
          </label>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            {(
              [
                ["ALL", "Tüm Öğrenciler"],
                ["CLASS", "Sınıf"],
                ["GROUP", "Özel Grup"],
                ["CUSTOM", "Seçili Öğrenciler"],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setAudienceScope(val)}
                className={`rounded-lg border px-2 py-1.5 text-[11px] font-semibold ${
                  audienceScope === val
                    ? "border-primary-500 bg-primary-50 text-primary-700 dark:bg-primary-950 dark:text-primary-300"
                    : "border-slate-200 text-slate-600 dark:border-slate-700"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {audienceScope === "CLASS" ? (
            classes.length === 0 ? (
              <p className="text-xs text-slate-400">Henüz sınıf oluşturulmamış.</p>
            ) : (
              <select
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.studentIds.length} öğrenci)
                  </option>
                ))}
              </select>
            )
          ) : audienceScope === "GROUP" ? (
            groups.length === 0 ? (
              <p className="text-xs text-slate-400">Henüz özel grup oluşturulmamış.</p>
            ) : (
              <select
                value={selectedGroupId}
                onChange={(e) => setSelectedGroupId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
              >
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name} ({g.memberIds.length} üye)
                  </option>
                ))}
              </select>
            )
          ) : audienceScope === "CUSTOM" ? (
            <div className="max-h-32 space-y-1 overflow-y-auto rounded-xl bg-slate-50 p-2 dark:bg-slate-950">
              {students.length === 0 ? (
                <p className="text-xs text-slate-400">Görünür öğrenci bulunamadı.</p>
              ) : (
                students.map((st) => (
                  <label key={st.id} className="flex items-center gap-2 text-xs">
                    <input
                      type="checkbox"
                      checked={selectedStudents.includes(st.id)}
                      onChange={() => toggleStudent(st.id)}
                    />
                    <span>{st.name}</span>
                    <span className="text-[10px] text-slate-400">({st.targetLevel})</span>
                  </label>
                ))
              )}
            </div>
          ) : null}
        </div>

        {/* Optional Cover Image & Optional Homework PDF */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 px-3 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300">
            <ImageIcon className="h-4 w-4 text-primary-500" />
            <span>{coverUrl ? "Kapak Görseli Seçildi ✓" : "Kapak Fotoğrafı (Opsiyonel)"}</span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => void handleUpload(e.target.files?.[0] ?? null, "image")}
            />
          </label>

          <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 px-3 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300">
            <FileText className="h-4 w-4 text-rose-500" />
            <span className="truncate">
              {homeworkPdf ? homeworkPdf.name : "Ödev PDF Ekle (Opsiyonel)"}
            </span>
            <input
              type="file"
              accept="application/pdf,.pdf"
              className="hidden"
              onChange={(e) => void handleUpload(e.target.files?.[0] ?? null, "pdf")}
            />
          </label>
        </div>

        <Input
          label="Ödev Başlığı / Yönergesi (Opsiyonel)"
          value={homeworkTitle}
          onChange={(e) => setHomeworkTitle(e.target.value)}
          placeholder="Örn: Unit 4 Irregular Verbs Essay & Worksheet"
        />

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            İptal
          </Button>
          <Button type="submit" size="sm" disabled={submitting} className="gap-1.5">
            {isEditing ? <Save className="h-3.5 w-3.5" /> : <Upload className="h-3.5 w-3.5" />}
            {submitting
              ? "Kaydediliyor..."
              : isEditing
                ? "Değişiklikleri Kaydet"
                : "Etkinliği Yayınla"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
