import { createAdminClient } from "@/lib/supabase/admin";
import type { Json } from "@/types/database.types";

export const ACTIVITY_EVENT_TYPES = {
  // Navigation & Session
  PAGE_VIEW: "PAGE_VIEW",
  SESSION_START: "SESSION_START",
  SESSION_END: "SESSION_END",

  // Speaking Club (§7)
  SPEAKING_ROOM_JOINED: "SPEAKING_ROOM_JOINED",
  SPEAKING_ROOM_LEFT: "SPEAKING_ROOM_LEFT",
  SPEAKING_MIC_MUTED: "SPEAKING_MIC_MUTED",
  SPEAKING_MIC_UNMUTED: "SPEAKING_MIC_UNMUTED",
  SPEAKING_HAND_RAISED: "SPEAKING_HAND_RAISED",

  // Games & Learning (§8)
  GAME_STARTED: "GAME_STARTED",
  GAME_COMPLETED: "GAME_COMPLETED",
  GAME_ABANDONED: "GAME_ABANDONED",
  VOCABULARY_PRACTICED: "VOCABULARY_PRACTICED",
  VOCABULARY_MASTERED: "VOCABULARY_MASTERED",

  // Messaging (P3)
  MESSAGE_SENT: "MESSAGE_SENT",
  CONVERSATION_OPENED: "CONVERSATION_OPENED",

  // Events & Lessons (§6)
  EVENT_REGISTERED: "EVENT_REGISTERED",
  EVENT_ATTENDED: "EVENT_ATTENDED",
  LESSON_CALL_RECEIVED: "LESSON_CALL_RECEIVED",
  LESSON_CALL_ANSWERED: "LESSON_CALL_ANSWERED",
  LESSON_CALL_DECLINED: "LESSON_CALL_DECLINED",
  PDF_DOWNLOADED: "PDF_DOWNLOADED",
} as const;

export type ActivityEventType =
  (typeof ACTIVITY_EVENT_TYPES)[keyof typeof ACTIVITY_EVENT_TYPES];

export interface TrackActivityParams {
  userId: string;
  eventType: ActivityEventType | string;
  sessionId?: string;
  entityType?: string;
  entityId?: string;
  payload?: Json;
  clientTimestamp?: string;
}

/**
 * Server-side telemetry recorder
 */
export async function trackActivityEvent(params: TrackActivityParams): Promise<boolean> {
  try {
    const admin = createAdminClient() as any;
    const { error } = await admin.from("activity_events").insert({
      user_id: params.userId,
      event_type: params.eventType,
      session_id: params.sessionId || null,
      entity_type: params.entityType || null,
      entity_id: params.entityId || null,
      payload: params.payload || {},
      client_timestamp: params.clientTimestamp || new Date().toISOString(),
    });

    if (error) {
      console.warn("[Telemetry] Failed to record event:", error.message);
      return false;
    }
    return true;
  } catch (err: unknown) {
    console.warn("[Telemetry] Unexpected error recording event:", err);
    return false;
  }
}
