"use client";

import * as React from "react";
import { Upload, FileText, Image as ImageIcon } from "lucide-react";
import { Button, Input, Modal, useToast } from "@/components/ui";
import { usePlatform } from "@/lib/platform/platform-context";

type TopicType = "GAME" | "FILM" | "SPEAKING_CLUB" | "LESSON";
type DeliveryType = "INTERNAL_GAME" | "SPEAKING_ROOM" | "GOOGLE_MEET";
type AudienceScope = "ALL" | "CLASS" | "GROUP" | "CUSTOM";

const TOPIC_META: Record<TopicType, { label: string; svg: string }> = {
  LESSON: { label: "Ders", svg: "/assets/event-defaults/lesson.svg" },
  SPEAKING_CLUB: { label: "Speaking Club", svg: "/assets/event-defaults/speaking.svg" },
  GAME: { label: "Oyun", svg: "/assets/event-defaults/game.svg" },
  FILM: { label: "Film", svg: "/assets/event-defaults/film.svg" },
};

interface EventCreateModalProps {
  open: boolean;
  onClose: () => void;
}

export function EventCreateModal({ open, onClose }: EventCreateModalProps) {
  const { addToast } = useToast();
  const { data, isSuperAdmin, refresh } = usePlatform();

  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [topic, setTopic] = React.useState<TopicType>("LESSON");
  const [delivery, setDelivery] = React.useState<DeliveryType>("GOOGLE_MEET");
  const [targetLink, setTargetLink] = React.useState("https://meet.google.com/");
  const [startsAt, setStartsAt] = React.useState(() =>
    new Date(Date.now() + 2 * 3600_000).toISOString().slice(0, 16)
  );
  const [audienceScope, setAudienceScope] = React.useState<AudienceScope>("CLASS");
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

  React.useEffect(() => {
    if (!selectedClassId && classes[0]) setSelectedClassId(classes[0].id);
    if (!selectedGroupId && groups[0]) setSelectedGroupId(groups[0].id);
  }, [classes, groups, selectedClassId, selectedGroupId]);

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
    if (kind === "image") {
      setCoverUrl(json.url);
      addToast("Kapak fotoğrafı yüklendi.", "success");
    } else {
      setHomeworkPdf({ url: json.url, name: json.fileName });
      if (!homeworkTitle) setHomeworkTitle(json.fileName);
      addToast("Ödev PDF dosyası eklendi.", "success");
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
          ? targetLink || rooms[0]?.id || "room-coffee"
          : delivery === "INTERNAL_GAME"
            ? targetLink || "quiz-battle"
            : targetLink.trim();

      const res = await fetch("/api/platform/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create",
          title: title.trim(),
          description: description.trim(),
          topic,
          delivery,
          targetLink: resolvedTarget,
          coverImageUrl: coverUrl,
          startsAt,
          audienceScope,
          audienceClassId: audienceScope === "CLASS" ? selectedClassId : null,
          audienceGroupId: audienceScope === "GROUP" ? selectedGroupId : null,
          audienceStudentIds: audienceScope === "CUSTOM" ? selectedStudents : [],
          homeworkTitle: homeworkTitle.trim() || null,
          homeworkPdfUrl: homeworkPdf?.url || null,
          homeworkPdfName: homeworkPdf?.name || null,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        addToast(json.error || "Etkinlik oluşturulamadı.", "error");
        return;
      }
      addToast("Etkinlik başarıyla oluşturuldu!", "success");
      setTitle("");
      setDescription("");
      setCoverUrl(null);
      setHomeworkTitle("");
      setHomeworkPdf(null);
      setSelectedStudents([]);
      await refresh();
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal isOpen={open} onClose={onClose} title="Yeni Etkinlik Oluştur">
      <form onSubmit={handleSubmit} className="space-y-3.5 max-h-[75vh] overflow-y-auto pr-1">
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
                <img src={TOPIC_META[key].svg} alt={TOPIC_META[key].label} className="h-14 w-full object-cover" />
                <p className="px-2 py-1 text-[11px] font-bold text-slate-800 dark:text-slate-100">
                  {TOPIC_META[key].label}
                </p>
              </button>
            ))}
          </div>
        </div>

        <Input label="Etkinlik Başlığı" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="B1 Speaking & Grammar Workshop" required />

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Açıklama</label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
            placeholder="Ders içeriği ve hedefleri..."
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
          />
        </div>

        {/* Delivery & Required Link */}
        <div className="grid grid-cols-3 gap-1.5">
          {([
            ["GOOGLE_MEET", "Google Meet"],
            ["SPEAKING_ROOM", "Speaking Odası"],
            ["INTERNAL_GAME", "Uygulama Oyunu"],
          ] as const).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => {
                setDelivery(val);
                if (val === "GOOGLE_MEET") setTargetLink("https://meet.google.com/");
                else if (val === "SPEAKING_ROOM") setTargetLink(rooms[0]?.id || "room-coffee");
                else setTargetLink("quiz-battle");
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
          <Input
            label="Google Meet Linki (Zorunlu)"
            value={targetLink}
            onChange={(e) => setTargetLink(e.target.value)}
            placeholder="https://meet.google.com/abc-defg-hij"
            required
          />
        ) : delivery === "SPEAKING_ROOM" ? (
          <div>
            <label className="mb-1 block text-xs font-semibold">Hedef Speaking Odası</label>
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
          </div>
        ) : (
          <div>
            <label className="mb-1 block text-xs font-semibold">Hedef Oyun</label>
            <select
              value={targetLink}
              onChange={(e) => setTargetLink(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="quiz-battle">Quiz Battle — Simple Past</option>
              <option value="word-match">Word Match — Phrasal Verbs</option>
              <option value="sentence-builder">Sentence Builder</option>
              <option value="listening-challenge">Listening Challenge</option>
              <option value="speed-spelling">Speed Spelling</option>
            </select>
          </div>
        )}

        <Input label="Başlangıç Zamanı" type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} required />

        {/* Audience Targeting: Class / Group / Specific Hand-Picked Students / All */}
        <div className="space-y-2 rounded-2xl border border-slate-200 p-3 dark:border-slate-800">
          <label className="block text-xs font-bold text-slate-800 dark:text-slate-100">
            Hedef Kitle (Sınıf, Grup veya Özel Öğrenci Seçimi)
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            {([
              ["CLASS", "Sınıf"],
              ["GROUP", "Grup"],
              ["CUSTOM", "Özel Öğrenciler"],
              ...(isSuperAdmin ? ([["ALL", "Tüm Öğrenciler"]] as const) : []),
            ] as const).map(([val, label]) => (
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
          ) : audienceScope === "GROUP" ? (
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
          ) : audienceScope === "CUSTOM" ? (
            <div className="max-h-32 space-y-1 overflow-y-auto rounded-xl bg-slate-50 p-2 dark:bg-slate-950">
              {students.map((st) => (
                <label key={st.id} className="flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={selectedStudents.includes(st.id)}
                    onChange={() => toggleStudent(st.id)}
                  />
                  <span>{st.name}</span>
                  <span className="text-[10px] text-slate-400">({st.targetLevel})</span>
                </label>
              ))}
            </div>
          ) : null}
        </div>

        {/* Optional Cover Image & Optional Homework PDF */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 px-3 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300">
            <ImageIcon className="h-4 w-4 text-primary-500" />
            <span>{coverUrl ? "Kapak Yüklendi ✓" : "Kapak Fotoğrafı (Opsiyonel)"}</span>
            <input type="file" accept="image/*" className="hidden" onChange={(e) => void handleUpload(e.target.files?.[0] ?? null, "image")} />
          </label>

          <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 px-3 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300">
            <FileText className="h-4 w-4 text-rose-500" />
            <span>{homeworkPdf ? homeworkPdf.name : "Ödev PDF Ekle (Opsiyonel)"}</span>
            <input type="file" accept="application/pdf,.pdf" className="hidden" onChange={(e) => void handleUpload(e.target.files?.[0] ?? null, "pdf")} />
          </label>
        </div>

        {homeworkPdf ? (
          <Input
            label="Ödev Başlığı"
            value={homeworkTitle}
            onChange={(e) => setHomeworkTitle(e.target.value)}
            placeholder="Ders Ödevi PDF"
          />
        ) : null}

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            İptal
          </Button>
          <Button type="submit" size="sm" disabled={submitting} className="gap-1">
            <Upload className="h-3.5 w-3.5" />
            {submitting ? "Oluşturuluyor..." : "Etkinliği Yayınla"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
