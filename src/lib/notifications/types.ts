import type { Json } from "@/types/database.types";
import type { NotificationTypeInput } from "@/lib/notifications/constants";

export interface NotificationDTO {
  id: string;
  user_id: string;
  type: NotificationTypeInput;
  payload: Json;
  delivered_at: string | null;
  read_at: string | null;
  created_at: string;
}
