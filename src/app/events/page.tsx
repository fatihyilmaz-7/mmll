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
  Users,
} from "lucide-react";
import { Badge, Button, Card } from "@/components/ui";
import { EventCreateModal } from "@/components/events/event-create-modal";
import { TopicCover, TopicPill } from "@/components/events/topic-cover";
import { useI18n } from "@/lib/i18n";
import { usePlatformStore } from "@/stores/platform-store";
import { isEventVisibleTo } from "@/lib/platform/selectors";
import type { EventItem } from "@/types/platform";

export default function EventsPage() {
  const { t } = useI18n();
  const router = useRouter();

  const currentUser = usePlatformStore((state) => state.currentUser);
  const users = usePlatformStore((state) => state.users);
  const events = usePlatformStore((state) => state.events);
  const joinRoom = usePlatformStore((state) => state.joinSpeakingRoom);
  const openLobby = usePlatformStore((state) => state.setSpeakingSheetOpen);

  const [expandedId, setExpandedId] = React.useState<string | null>(null);
  const [createOpen, setCreateOpen] = React.useState(false);

  const visible = events.filter((event) => isEventVisibleTo(currentUser, event));
  const canCreate = currentUser.role === "TEACHER" || currentUser.role === "SUPER_ADMIN";

  const join = (event: EventItem) => {
    if (event.delivery === "GOOGLE_MEET" && event.meetLink) {
      window.open(event.meetLink, "_blank", "noopener,noreferrer");
    } else if (event.delivery === "SPEAKING_ROOM" && event.speakingRoomId) {
      joinRoom(event.speakingRoomId);
      openLobby(true);
    } else {
      router.push("/games");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h1 className="text-lg font-bold text-slate-900 dark:text-white">{t("events.title")}</h1>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">{t("events.subtitle")}</p>
        </div>
        {canCreate ? (
          <Button size="sm" className="gap-1" onClick={() => setCreateOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            {t("events.create")}
          </Button>
        ) : null}
      </div>

      {visible.length === 0 ? (
        <Card className="border-dashed p-6 text-center">
          <CalendarDays className="mx-auto mb-2 h-7 w-7 text-slate-300 dark:text-slate-600" />
          <p className="text-xs text-slate-500 dark:text-slate-400">{t("events.empty")}</p>
        </Card>
      ) : (
        <div className="space-y-3">
          {visible.map((event) => {
            const expanded = expandedId === event.id;
            const creator = users.find((user) => user.id === event.createdBy);

            return (
              <Card key={event.id} className="overflow-hidden p-0">
                <button
                  type="button"
                  onClick={() => setExpandedId((current) => (current === event.id ? null : event.id))}
                  className="w-full text-left"
                >
                  <div className="relative h-28 w-full">
                    {event.coverImage ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={event.coverImage} alt={event.title} className="h-full w-full object-cover" />
                    ) : (
                      <TopicCover topic={event.topic} className="h-full w-full" />
                    )}
                    <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-full bg-slate-900/80 px-2 py-0.5 text-[10px] font-semibold text-white">
                      <CalendarDays className="h-3 w-3" />
                      {event.startTime}
                    </span>
                    <span className="absolute bottom-2 left-2 rounded-lg bg-white/90 px-2 py-0.5 text-[10px] font-bold text-slate-800 dark:bg-slate-900/90 dark:text-slate-100">
                      {t(`events.deliveryShort.${event.delivery}`)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 p-3">
                    <div className="min-w-0">
                      <div className="mb-1 flex items-center gap-1.5">
                        <TopicPill topic={event.topic} />
                        <span className="text-[10px] text-slate-400">
                          {t("home.byTeacher", { name: creator?.name ?? "—" })}
                        </span>
                      </div>
                      <p className="truncate text-xs font-bold text-slate-900 dark:text-white">{event.title}</p>
                      <p className="truncate text-[10px] text-slate-500 dark:text-slate-400">{event.description}</p>
                    </div>
                    {expanded ? (
                      <ChevronUp className="h-4 w-4 shrink-0 text-slate-400" />
                    ) : (
                      <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
                    )}
                  </div>
                </button>

                {expanded ? (
                  <div className="space-y-2.5 border-t border-slate-100 px-3 pb-3 pt-2.5 dark:border-slate-800">
                    <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                      {event.description}
                    </p>

                    {event.allowedStudentIds?.length ? (
                      <p className="flex items-center gap-1 text-[10px] font-medium text-indigo-600 dark:text-indigo-300">
                        <Users className="h-3 w-3" />
                        {t("events.specialAudience", { count: event.allowedStudentIds.length })}
                      </p>
                    ) : null}

                    {event.homework ? (
                      <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 dark:border-slate-700 dark:bg-slate-800/60">
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600 dark:bg-rose-950 dark:text-rose-300">
                            <FileText className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-[9px] font-bold uppercase tracking-wide text-amber-600 dark:text-amber-400">
                              {t("events.homework")}
                            </p>
                            <p className="truncate text-[11px] font-semibold text-slate-800 dark:text-slate-100">
                              {event.homework.name}
                            </p>
                          </div>
                        </div>
                        <a
                          href={event.homework.url}
                          onClick={(clickEvent) => clickEvent.preventDefault()}
                          className="shrink-0 rounded-lg bg-white p-1.5 text-emerald-600 dark:bg-slate-900 dark:text-emerald-400"
                          title={t("events.downloadHomework")}
                        >
                          <Download className="h-4 w-4" />
                        </a>
                      </div>
                    ) : null}

                    <Button variant="accent" className="w-full gap-1.5" onClick={() => join(event)}>
                      {event.delivery === "GOOGLE_MEET" ? (
                        <>
                          <ExternalLink className="h-4 w-4" />
                          {t("events.openMeet")}
                        </>
                      ) : event.delivery === "SPEAKING_ROOM" ? (
                        t("events.joinSpeaking")
                      ) : (
                        t("events.enterGame")
                      )}
                    </Button>
                  </div>
                ) : null}
              </Card>
            );
          })}
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[10px] text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
        <Badge variant="outline" className="mr-1">
          RBAC
        </Badge>
        {t("events.scopeNote")}
      </div>

      <EventCreateModal open={createOpen} onClose={() => setCreateOpen(false)} />
    </div>
  );
}
