export const NOTIFICATION_TYPES = [
  "new_message",
  "event_reminder",
  "lesson_call",
  "pdf_shared",
  "class_announcement",
  "system",
] as const;

export type NotificationTypeInput = (typeof NOTIFICATION_TYPES)[number];

export const NOTIFICATION_TYPE_LABELS: Record<NotificationTypeInput, string> = {
  new_message: "Yeni Mesaj",
  event_reminder: "Etkinlik Hatırlatması",
  lesson_call: "Ders Çağrısı",
  pdf_shared: "PDF Paylaşımı",
  class_announcement: "Sınıf Duyurusu",
  system: "Sistem",
};
