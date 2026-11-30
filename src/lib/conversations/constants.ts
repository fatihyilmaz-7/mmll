export const CONVERSATION_TYPES = ["DIRECT", "GROUP", "CLASS", "EVENT"] as const;

export type ConversationTypeInput = (typeof CONVERSATION_TYPES)[number];

export const CONVERSATION_TYPE_LABELS: Record<ConversationTypeInput, string> = {
  DIRECT: "Direkt Mesaj",
  GROUP: "Grup",
  CLASS: "Sınıf",
  EVENT: "Etkinlik",
};
