"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, CalendarDays, ExternalLink, Play, Square, Users } from "lucide-react";
import { Badge, Button, Card, useToast } from "@/components/ui";
import { AssignmentPanel } from "@/components/events/assignment-panel";
import { usePlatformStore } from "@/stores/platform-store";

interface EventDetailData {
  id: string;
  title: string;
  description: string | null;
  topic_type: string;
  link_kind: string;
  link_target: string;
  cover_image_url: string | null;
  starts_at: string;
  ends_at: string | null;
  status: "draft" | "scheduled" | "live" | "ended" | "cancelled";
  max_participants: number | null;
  participant_count?: number;
}

const DEFAULT_SVG: Record<string, string> = {
  GAME: "/assets/event-defaults/game.svg",
  FILM: "/assets/event-defaults/film.svg",
  SPEAKING_CLUB: "/assets/event-defaults/speaking.svg",
  LESSON: "/assets/event-defaults/lesson.svg",
};

export default function EventDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { addToast } = useToast();
  const currentUser = usePlatformStore((s) => s.currentUser);
  const canManage = currentUser.role === "TEACHER" || currentUser.role === "SUPER_ADMIN";

  const [event, setEvent] = React.useState<EventDetailData | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [mutating, setMutating] = React.useState(false);

  const loadEvent = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/events/${params.id}`);
      if (res.ok) {
        const data = await res.json();
        setEvent(data.event || data);
      }
    } finally {
      setLoading(false);
    }
  }, [params.id]);

  React.useEffect(() => {
    void loadEvent();
  }, [loadEvent]);

  const updateStatus = async (status: "scheduled" | "live" | "ended" | "cancelled") => {
    setMutating(true);
    try {
      const res = await fetch(`/api/events/${params.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (res.ok) {
        addToast(`Etkinlik durumu '${status}' olarak güncellendi.`, "success");
        void loadEvent();
      } else {
        const data = await res.json().catch(() => ({}));
        addToast(data.error || "Durum değiştirilemedi.", "error");
      }
    } finally {
      setMutating(false);
    }
  };

  const handleJoin = async () => {
    await fetch(`/api/events/${params.id}/join`, { method: "POST" });
    addToast("Etkinliğe katılımınız kaydedildi.", "success");
    if (event?.link_kind === "GOOGLE_MEET" && event.link_target.startsWith("http")) {
      window.open(event.link_target, "_blank", "noopener,noreferrer");
    } else if (event?.link_kind === "INTERNAL_GAME") {
      router.push("/games");
    } else {
      router.push("/speaking");
    }
  };

  if (loading) {
    return <Card className="p-8 text-center text-xs text-slate-400">Etkinlik yükleniyor...</Card>;
  }

  if (!event) {
    return (
      <Card className="p-8 text-center space-y-3">
        <p className="text-sm font-bold text-slate-900 dark:text-white">Etkinlik bulunamadı</p>
        <Link href="/events">
          <Button size="sm" variant="outline">
            Etkinliklere Dön
          </Button>
        </Link>
      </Card>
    );
  }

  const cover = event.cover_image_url || DEFAULT_SVG[event.topic_type] || DEFAULT_SVG.LESSON;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="icon" onClick={() => router.push("/events")} aria-label="Geri">
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <h1 className="truncate text-base font-bold text-slate-900 dark:text-white">{event.title}</h1>
      </div>

      <Card className="overflow-hidden p-0">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={cover} alt={event.title} className="h-40 w-full object-cover" />
        <div className="p-4 space-y-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant={event.status === "live" ? "live" : event.status === "scheduled" ? "success" : "outline"}>
              {event.status.toUpperCase()}
            </Badge>
            <Badge variant="outline">{event.topic_type}</Badge>
            <Badge variant="outline">{event.link_kind}</Badge>
          </div>

          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            {event.description || "Etkinlik açıklaması bulunmamaktadır."}
          </p>

          <div className="flex flex-wrap gap-4 text-[11px] text-slate-500">
            <span className="flex items-center gap-1">
              <CalendarDays className="h-3.5 w-3.5" />
              {new Date(event.starts_at).toLocaleString("tr-TR")}
            </span>
            <span className="flex items-center gap-1">
              <Users className="h-3.5 w-3.5" />
              {event.participant_count ?? 0} / {event.max_participants ?? "∞"} katılımcı
            </span>
          </div>

          <div className="flex flex-wrap gap-2 pt-2">
            <Button variant="accent" className="flex-1 gap-1.5" onClick={() => void handleJoin()}>
              <ExternalLink className="h-4 w-4" />
              Etkinliğe Katıl
            </Button>

            {canManage && event.status === "draft" ? (
              <Button size="sm" variant="outline" disabled={mutating} onClick={() => void updateStatus("scheduled")}>
                Planla
              </Button>
            ) : null}
            {canManage && event.status === "scheduled" ? (
              <Button size="sm" variant="primary" disabled={mutating} onClick={() => void updateStatus("live")} className="gap-1">
                <Play className="h-3.5 w-3.5" />
                Canlı Başlat
              </Button>
            ) : null}
            {canManage && event.status === "live" ? (
              <Button size="sm" variant="danger" disabled={mutating} onClick={() => void updateStatus("ended")} className="gap-1">
                <Square className="h-3.5 w-3.5" />
                Sonlandır
              </Button>
            ) : null}
          </div>
        </div>
      </Card>

      <AssignmentPanel eventId={event.id} canManage={canManage} />
    </div>
  );
}
