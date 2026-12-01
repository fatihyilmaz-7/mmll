"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, CalendarDays, Check, Repeat, Sparkles } from "lucide-react";
import { Badge, Button, Card, Input, useToast } from "@/components/ui";
import { serializeRecurrenceRule, type RecurrenceFrequency } from "@/lib/events/recurrence";

type TopicType = "GAME" | "FILM" | "SPEAKING_CLUB" | "LESSON";
type LinkKind = "INTERNAL_GAME" | "SPEAKING_ROOM" | "GOOGLE_MEET";

const TOPIC_SVG_MAP: Record<TopicType, { label: string; svg: string }> = {
  LESSON: { label: "Ders / Lesson", svg: "/assets/event-defaults/lesson.svg" },
  SPEAKING_CLUB: { label: "Speaking Club", svg: "/assets/event-defaults/speaking.svg" },
  GAME: { label: "Oyun / Game", svg: "/assets/event-defaults/game.svg" },
  FILM: { label: "Film & Analiz", svg: "/assets/event-defaults/film.svg" },
};

export default function EventCreateWizardPage() {
  const router = useRouter();
  const { addToast } = useToast();

  const [step, setStep] = React.useState(1);
  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [topicType, setTopicType] = React.useState<TopicType>("LESSON");
  const [linkKind, setLinkKind] = React.useState<LinkKind>("SPEAKING_ROOM");
  const [linkTarget, setLinkTarget] = React.useState("");
  const [startsAt, setStartsAt] = React.useState(() => {
    const d = new Date(Date.now() + 2 * 3600_000);
    return d.toISOString().slice(0, 16);
  });
  const [maxParticipants, setMaxParticipants] = React.useState("30");
  const [recurring, setRecurring] = React.useState(false);
  const [frequency, setFrequency] = React.useState<RecurrenceFrequency>("WEEKLY");
  const [recurrenceCount, setRecurrenceCount] = React.useState("4");
  const [submitting, setSubmitting] = React.useState(false);

  const handlePublish = async (status: "draft" | "scheduled") => {
    setSubmitting(true);
    try {
      const recurrenceRule = recurring
        ? serializeRecurrenceRule({ frequency, count: Number(recurrenceCount) || 4 })
        : undefined;

      const res = await fetch("/api/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim() || undefined,
          topicType,
          linkKind,
          linkTarget:
            linkTarget.trim() ||
            (linkKind === "GOOGLE_MEET"
              ? "https://meet.google.com/new"
              : linkKind === "INTERNAL_GAME"
                ? "/games"
                : "room-main"),
          coverImageUrl: TOPIC_SVG_MAP[topicType].svg,
          startsAt: new Date(startsAt).toISOString(),
          maxParticipants: Number(maxParticipants) || 30,
          status,
          recurrenceRule,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        addToast(data.error || "Etkinlik oluşturulamadı.", "error");
        return;
      }

      addToast(
        status === "draft" ? "Taslak olarak kaydedildi." : "Etkinlik planlandı ve yayınlandı!",
        "success"
      );
      router.push(data.event?.id ? `/events/${data.event.id}` : "/events");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="icon" onClick={() => router.back()} aria-label="Geri">
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <h1 className="text-lg font-bold text-slate-900 dark:text-white">Etkinlik Oluşturma Sihirbazı</h1>
          <p className="text-[11px] text-slate-500">Adım {step} / 4</p>
        </div>
      </div>

      {/* Stepper */}
      <div className="grid grid-cols-4 gap-1.5">
        {[1, 2, 3, 4].map((num) => (
          <div
            key={num}
            className={`h-1.5 rounded-full transition-colors ${
              num <= step ? "bg-primary-600" : "bg-slate-200 dark:bg-slate-800"
            }`}
          />
        ))}
      </div>

      <Card className="p-4 space-y-4">
        {step === 1 ? (
          <>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">1. Konu Tipi & Temel Bilgiler</h2>
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(TOPIC_SVG_MAP) as TopicType[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTopicType(key)}
                  className={`overflow-hidden rounded-xl border text-left transition ${
                    topicType === key
                      ? "border-primary-500 ring-2 ring-primary-500/20"
                      : "border-slate-200 dark:border-slate-800"
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={TOPIC_SVG_MAP[key].svg}
                    alt={TOPIC_SVG_MAP[key].label}
                    className="h-16 w-full object-cover"
                  />
                  <p className="p-2 text-[11px] font-semibold text-slate-800 dark:text-slate-100">
                    {TOPIC_SVG_MAP[key].label}
                  </p>
                </button>
              ))}
            </div>
            <Input
              label="Etkinlik Başlığı"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="B1 Haftalık Speaking & Film Tartışması"
              required
            />
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Açıklama
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                placeholder="Etkinlik hedefleri, hazırlık materyalleri..."
              />
            </div>
          </>
        ) : null}

        {step === 2 ? (
          <>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">2. Bağlantı Türü & Tarih</h2>
            <div className="grid grid-cols-3 gap-2">
              {(["SPEAKING_ROOM", "GOOGLE_MEET", "INTERNAL_GAME"] as LinkKind[]).map((kind) => (
                <button
                  key={kind}
                  type="button"
                  onClick={() => setLinkKind(kind)}
                  className={`rounded-xl border px-2 py-2.5 text-[11px] font-semibold ${
                    linkKind === kind
                      ? "border-primary-500 bg-primary-50 text-primary-700 dark:bg-primary-950 dark:text-primary-300"
                      : "border-slate-200 text-slate-600 dark:border-slate-800 dark:text-slate-300"
                  }`}
                >
                  {kind === "SPEAKING_ROOM"
                    ? "Sesli Oda"
                    : kind === "GOOGLE_MEET"
                      ? "Google Meet"
                      : "Oyun Alanı"}
                </button>
              ))}
            </div>
            <Input
              label={linkKind === "GOOGLE_MEET" ? "Google Meet URL" : "Hedef Oda / Oyun Slug"}
              value={linkTarget}
              onChange={(e) => setLinkTarget(e.target.value)}
              placeholder={linkKind === "GOOGLE_MEET" ? "https://meet.google.com/abc-defg-hij" : "room-b1-travel"}
            />
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Başlangıç Zamanı"
                type="datetime-local"
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
              />
              <Input
                label="Kapasite"
                type="number"
                value={maxParticipants}
                onChange={(e) => setMaxParticipants(e.target.value)}
              />
            </div>
          </>
        ) : null}

        {step === 3 ? (
          <>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">3. Tekrar & Hatırlatmalar</h2>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200">
              <input
                type="checkbox"
                checked={recurring}
                onChange={(e) => setRecurring(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-primary-600"
              />
              <Repeat className="h-3.5 w-3.5 text-primary-600" />
              Tekrarlayan Etkinlik (RRULE)
            </label>

            {recurring ? (
              <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                <div>
                  <label className="mb-1 block text-xs font-semibold">Sıklık</label>
                  <select
                    value={frequency}
                    onChange={(e) => setFrequency(e.target.value as RecurrenceFrequency)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                  >
                    <option value="DAILY">Günlük</option>
                    <option value="WEEKLY">Haftalık</option>
                    <option value="BIWEEKLY">2 Haftada Bir</option>
                    <option value="MONTHLY">Aylık</option>
                  </select>
                </div>
                <Input
                  label="Tekrar Sayısı"
                  type="number"
                  min={2}
                  max={24}
                  value={recurrenceCount}
                  onChange={(e) => setRecurrenceCount(e.target.value)}
                />
              </div>
            ) : null}

            <div className="rounded-xl bg-slate-50 p-3 text-[11px] text-slate-600 dark:bg-slate-800/50 dark:text-slate-300">
              <Sparkles className="inline h-3.5 w-3.5 mr-1 text-amber-500" />
              Etkinlik başlangıcından 60 dk ve 15 dk önce hedef kitleye otomatik Push & uygulama içi hatırlatma planlanır.
            </div>
          </>
        ) : null}

        {step === 4 ? (
          <>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">4. Önizleme ve Yayınla</h2>
            <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={TOPIC_SVG_MAP[topicType].svg}
                alt={title}
                className="h-28 w-full object-cover"
              />
              <div className="p-3 space-y-1.5">
                <div className="flex items-center gap-1.5">
                  <Badge variant="default">{topicType}</Badge>
                  <Badge variant="outline">{linkKind}</Badge>
                  {recurring ? <Badge variant="success">{frequency} × {recurrenceCount}</Badge> : null}
                </div>
                <p className="text-sm font-bold text-slate-900 dark:text-white">{title || "Adsız Etkinlik"}</p>
                <p className="text-xs text-slate-500">{description || "Açıklama belirtilmedi."}</p>
                <p className="flex items-center gap-1 text-[11px] text-slate-500">
                  <CalendarDays className="h-3.5 w-3.5" />
                  {new Date(startsAt).toLocaleString("tr-TR")} · Maks. {maxParticipants} katılımcı
                </p>
              </div>
            </div>
          </>
        ) : null}

        <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={step === 1}
            onClick={() => setStep((s) => Math.max(1, s - 1))}
          >
            Önceki
          </Button>
          {step < 4 ? (
            <Button
              type="button"
              size="sm"
              disabled={step === 1 && !title.trim()}
              onClick={() => setStep((s) => Math.min(4, s + 1))}
              className="gap-1"
            >
              İleri
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          ) : (
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={submitting}
                onClick={() => void handlePublish("draft")}
              >
                Taslak Kaydet
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={submitting}
                onClick={() => void handlePublish("scheduled")}
                className="gap-1"
              >
                <Check className="h-3.5 w-3.5" />
                Yayınla
              </Button>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
