import type { MessageKind } from "@/types/database.types";

export interface MessageDTO {
  id: string;
  conversation_id: string;
  sender_id: string | null;
  sender_name: string | null;
  kind: MessageKind;
  body: string | null;
  file_id: string | null;
  call_id: string | null;
  created_at: string;
  edited_at: string | null;
  deleted_at: string | null;
}

export interface MessagePageDTO {
  messages: MessageDTO[];
  /** Bir sonraki (daha eski) sayfa için imleç; yoksa null. */
  next_cursor: string | null;
  has_more: boolean;
}
