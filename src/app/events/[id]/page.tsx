"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  ExternalLink,
  FileText,
  Loader2,
  Pencil,
  Trash2,
} from "lucide-react";
import { Badge, Button, Card, CardContent, PasscodeCopyBox, detectMeetingProvider, useToast } from "@/components/ui";
import { EventCreateModal } from "@/components/events/event-create-modal";
import { usePlatform } from "@/lib/platform/platform-context";

export default function EventDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { addToast } = useToast();
  const { data, loading, isSuperAdmin, refresh, setSpeakingSheetOpen, preJoinMicMuted } =
    usePlatform();
  const [editOpen, setEditOpen] = React.useState(false);

  if (loading || !data) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-primary-500" />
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

  const canManage = isSuperAdmin || evt.canManage;

  const handleJoin = () => {
    if (evt.delivery === "GOOGLE_MEET") {
      window.open(evt.targetLink, "_blank", "noopener,noreferrer");
    }

    void (async () => {
      await fetch("/api/platform/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "join", eventId: evt.id }),
      }).catch(() => null);

      if (evt.delivery === "SPEAKING_ROOM") {
        const roomId = evt.targetLink.startsWith("room:")
          ? evt.targetLink.replace("room:", "")
          : evt.targetLink || data.speakingRooms[0]?.id;
        if (roomId) {
          await fetch("/api/platform/speaking", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "join", roomId, isMuted: preJoinMicMuted }),
          }).catch(() => null);
        }
        await refresh();
        setSpeakingSheetOpen(true);
      } else if (evt.delivery !== "GOOGLE_MEET") {
        await refresh();
        router.push(`/games?play=${encodeURIComponent(evt.targetLink)}`);
      } else {
        void refresh();
      }
    })();
  };

  const handleDelete = async () => {
    const res = await fetch("/api/platform/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "delete", eventId: evt.id }),
    });
    if (res.ok) {
      addToast("Etkinlik silindi.", "success");
      await refresh();
      router.push("/events");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Link
          href="/events"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-primary-600"
        >
          <ArrowLeft className="h-4 w-4" />
          Tüm Etkinlikler
        </Link>
        {canManage ? (
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => setEditOpen(true)}>
              <Pencil className="mr-1.5 h-3.5 w-3.5" />
              Düzenle
            </Button>
            <Button size="sm" variant="danger" onClick={() => void handleDelete()}>
              <Trash2 className="mr-1.5 h-3.5 w-3.5" />
              Sil
            </Button>
          </div>
        ) : null}
      </div>

      <Card>
        <CardContent className="space-y-4 p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{evt.title}</h1>
            <div className="flex gap-1.5">
              <Badge variant="default">{evt.topic}</Badge>
              <Badge variant="outline">{evt.status}</Badge>
            </div>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300">{evt.description}</p>
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5" />
              {new Date(evt.startsAt).toLocaleString("tr-TR")}
            </span>
            <span>Eğitmen: {evt.creatorName}</span>
            <span>{evt.participantCount} katılımcı</span>
          </div>

          {evt.homework ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-800/50">
              <p className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
                <FileText className="h-4 w-4 text-primary-500" />
                Etkinlik Ödevi: {evt.homework.title}
              </p>
              {evt.homework.pdfUrl ? (
                <a
                  href={evt.homework.pdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-primary-600 hover:underline"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  {evt.homework.pdfName || "PDF Ödevini Aç"}
                </a>
              ) : null}
            </div>
          ) : null}

          {evt.delivery === "GOOGLE_MEET" && evt.meetingPasscode ? (
            <PasscodeCopyBox passcode={evt.meetingPasscode} label="Canlı ders şifresi / katılım kodu" />
          ) : null}

          <Button variant="primary" onClick={handleJoin}>
            <ExternalLink className="mr-1.5 h-4 w-4" />
            {evt.delivery === "GOOGLE_MEET"
              ? `${detectMeetingProvider(evt.targetLink)} ile Katıl`
              : "Etkinliğe Katıl"}
          </Button>
        </CardContent>
      </Card>

      <EventCreateModal
        open={editOpen}
        editEvent={evt}
        onClose={() => setEditOpen(false)}
      />
    </div>
  );
}
