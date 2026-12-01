import type { EventStatus, LinkKind, TopicType } from "@/types/database.types";

export const EVENT_TOPIC_TYPES: TopicType[] = ["GAME", "FILM", "SPEAKING_CLUB", "LESSON"];
export const EVENT_LINK_KINDS: LinkKind[] = ["INTERNAL_GAME", "SPEAKING_ROOM", "GOOGLE_MEET"];
export const EVENT_STATUSES: EventStatus[] = ["draft", "scheduled", "live", "ended", "cancelled"];

export const EVENT_TOPIC_LABELS: Record<TopicType, string> = {
  GAME: "Oyun",
  FILM: "Film",
  SPEAKING_CLUB: "Konuşma Kulübü",
  LESSON: "Ders",
};

export const EVENT_LINK_LABELS: Record<LinkKind, string> = {
  INTERNAL_GAME: "Uygulama İçi Oyun",
  SPEAKING_ROOM: "Konuşma Odası",
  GOOGLE_MEET: "Google Meet",
};

export const EVENT_STATUS_LABELS: Record<EventStatus, string> = {
  draft: "Taslak",
  scheduled: "Planlandı",
  live: "Canlı",
  ended: "Bitti",
  cancelled: "İptal",
};

/** Yaşam döngüsü: draft → scheduled → live → ended (+ iptal). */
export const EVENT_ALLOWED_TRANSITIONS: Record<EventStatus, EventStatus[]> = {
  draft: ["scheduled", "cancelled"],
  scheduled: ["live", "cancelled"],
  live: ["ended"],
  ended: [],
  cancelled: [],
};

export function canTransitionEvent(from: EventStatus, to: EventStatus): boolean {
  if (from === to) return true;
  return EVENT_ALLOWED_TRANSITIONS[from].includes(to);
}

export type EventAudienceType = "USER" | "GROUP" | "CLASS" | "ALL";
export const EVENT_AUDIENCE_TYPES: EventAudienceType[] = ["USER", "GROUP", "CLASS", "ALL"];
