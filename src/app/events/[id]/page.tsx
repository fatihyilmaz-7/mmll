"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Calendar, ExternalLink, FileText, Loader2 } from "lucide-react";
import { Badge, Button, Card, CardContent } from "@/components/ui";
import { usePlatform } from "@/lib/platform/platform-context";

export default function EventDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { data, loading, refresh, setSpeakingSheetOpen, preJoinMicMuted } = usePlatform();

  if (loading || !data) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-brand-500" />
      </div>
    );
  }

  const evt = data.events.find((e) => e.id === params.id);
  if (!evt) {
    return (
      <Card>
        <CardContent className="space-y-4 py-12 text-center">
          <p className="text-sm text-slate-500">Etkinlik bulunamadı veya erişim yetkiniz yok.</p>
          <Link href="/events">
            <Button variant="outline" size="sm">
              <ArrowLeft className="mr-1.5 h-4 w-4" />
              Etkinliklere Dön
            </Button>
          </Link>
        </CardContent>
      </Card>
    );
  }

  const handleJoin = async () => {
    await fetch("/api/platform/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "join", eventId: evt.id }),
    }).catch(() => null);

    if (evt.delivery === "GOOGLE_MEET") {
      window.open(evt.targetLink, "_blank", "noopener,noreferrer");
      await refresh();
      return;
    }

    if (evt.delivery === "SPEAKING_ROOM") {
      const roomId = evt.targetLink.startsWith("room:")
        ? evt.targetLink.replace("room:", "")
        : data.speakingRooms[0]?.id;
      if (roomId) {
        await fetch("/api/platform/speaking", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "join", roomId, isMuted: preJoinMicMuted }),
        }).catch(() => null);
      }
      await refresh();
      setSpeakingSheetOpen(true);
      return;
    }

    await refresh();
    router.push("/games");
  };

  return (
    <div className="space-y-4">
      <Link href="/events" className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-600">
        <ArrowLeft className="h-4 w-4" />
        Tüm Etkinlikler
      </Link>

      <Card>
        <CardContent className="space-y-4 p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{evt.title}</h1>
            <Badge variant="default">{evt.topic}</Badge>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300">{evt.description}</p>
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5" />
              {new Date(evt.startsAt).toLocaleString("tr-TR")}
            </span>
            <span>Eğitmen: {evt.creatorName}</span>
          </div>

          {evt.homework && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-800/50">
              <p className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
                <FileText className="h-4 w-4 text-brand-500" />
                Etkinlik Ödevi: {evt.homework.title}
              </p>
              {evt.homework.pdfUrl && (
                <a
                  href={evt.homework.pdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-brand-600 hover:underline"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  {evt.homework.pdfName || "PDF Ödevini Aç"}
                </a>
              )}
            </div>
          )}

          <Button variant="primary" onClick={() => void handleJoin()}>
            <ExternalLink className="mr-1.5 h-4 w-4" />
            Etkinliğe Katıl
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
