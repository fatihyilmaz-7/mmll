import type { EventStatus, LinkKind, TopicType } from "@/types/database.types";

export interface EventDTO {
  id: string;
  title: string;
  topic_type: TopicType;
  link_kind: LinkKind;
  link_target: string;
  cover_image_url: string | null;
  description: string | null;
  starts_at: string;
  ends_at: string | null;
  status: EventStatus;
  created_by: string | null;
  max_participants: number | null;
  created_at: string;
  updated_at: string;
  participant_count: number;
}

export interface EventParticipantDTO {
  id: string;
  display_name: string;
  joined_at: string;
}

export interface EventDetailDTO extends EventDTO {
  participants: EventParticipantDTO[];
}
