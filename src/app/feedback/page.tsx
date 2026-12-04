"use client";

import * as React from "react";
import { CheckCircle2, MessageSquareHeart, Send, Star } from "lucide-react";
import { Button, Card, useToast } from "@/components/ui";
import { track } from "@/lib/telemetry/client";

type FeedbackCategory = "ux" | "bug" | "feature" | "content";

const CATEGORIES: Array<{ id: FeedbackCategory; label: string }> = [
  { id: "ux", label: "Kullanıcı Deneyimi" },
  { id: "bug", label: "Hata Bildirimi" },
  { id: "feature", label: "Özellik Önerisi" },
  { id: "content", label: "Ders / Oyun İçeriği" },
];

export default function FeedbackPage() {
  const { addToast } = useToast();
  const [category, setCategory] = React.useState<FeedbackCategory>("ux");
  const [rating, setRating] = React.useState(5);
  const [message, setMessage] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [submitted, setSubmitted] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (message.trim().length < 5) {
      addToast("Lütfen en az 5 karakterlik bir geri bildirim yazın.", "error");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category,
          rating,
          message: message.trim(),
          pagePath: "/feedback",
        }),
      });
      track("FEEDBACK_SUBMITTED", { category, rating });
      if (res.ok || res.status === 401) {
        setSubmitted(true);
        addToast("Değerli geri bildiriminiz için teşekkürler!", "success");
      } else {
        const data = await res.json().catch(() => ({}));
        addToast(data.error || "Gönderim başarısız.", "error");
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <Card className="p-8 text-center space-y-3">
        <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-500" />
        <h1 className="text-base font-bold text-slate-900 dark:text-white">Geri Bildiriminiz Alındı!</h1>
        <p className="text-xs text-slate-500">
          Pilot geliştirme ekibimiz önerinizi inceleyip MyMultiLangLab deneyimini daha da iyileştirecek.
        </p>
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            setSubmitted(false);
            setMessage("");
          }}
        >
          Yeni Geri Bildirim Gönder
        </Button>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="flex items-center gap-1.5 text-lg font-bold text-slate-900 dark:text-white">
          <MessageSquareHeart className="h-5 w-5 text-primary-600" />
          Pilot Geri Bildirim Formu
        </h1>
        <p className="text-[11px] text-slate-500">
          Speaking Club, oyunlar veya ders deneyiminiz hakkındaki görüşlerinizi paylaşın.
        </p>
      </div>

      <Card className="p-4">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <p className="mb-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">Kategori</p>
            <div className="grid grid-cols-2 gap-2">
              {CATEGORIES.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCategory(c.id)}
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                    category === c.id
                      ? "border-primary-500 bg-primary-50 text-primary-700 dark:bg-primary-950 dark:text-primary-300"
                      : "border-slate-200 text-slate-600 dark:border-slate-800 dark:text-slate-300"
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
              Genel Memnuniyet ({rating}/5)
            </p>
            <div className="flex gap-1.5">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  aria-label={`${star} yıldız`}
                  className="p-1"
                >
                  <Star
                    className={`h-6 w-6 ${
                      star <= rating ? "fill-amber-400 text-amber-400" : "text-slate-300 dark:text-slate-700"
                    }`}
                  />
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
              Mesajınız
            </label>
            <textarea
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Karşılaştığınız bir durumu veya önerinizi detaylıca paylaşın..."
              required
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <Button type="submit" className="w-full gap-1.5" disabled={submitting}>
            <Send className="h-4 w-4" />
            {submitting ? "Gönderiliyor..." : "Geri Bildirimi Gönder"}
          </Button>
        </form>
      </Card>
    </div>
  );
}
