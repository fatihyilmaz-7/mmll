export const GROUP_TYPES = ["custom", "class_auto"] as const;

export type GroupTypeInput = (typeof GROUP_TYPES)[number];

export const GROUP_TYPE_LABELS: Record<GroupTypeInput, string> = {
  custom: "Özel Grup",
  class_auto: "Sınıftan Otomatik",
};
