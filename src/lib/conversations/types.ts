import type { ConversationType, MessageKind } from "@/types/database.types";

export interface ConversationMemberDTO {
  user_id: string;
  display_name: string;
  avatar_url: string | null;
  last_read_message_id: string | null;
  muted_until: string | null;
  joined_at: string;
}

export interface ConversationSummaryDTO {
  id: string;
  type: ConversationType;
  ref_id: string | null;
  title: string;
  created_at: string;
  updated_at: string;
  member_count: number;
  last_message: ConversationLastMessageDTO | null;
  unread_count: number;
}

export interface ConversationLastMessageDTO {
  id: string;
  sender_id: string;
  kind: MessageKind;
  body: string | null;
  created_at: string;
}

export interface ConversationDetailDTO extends ConversationSummaryDTO {
  members: ConversationMemberDTO[];
}
