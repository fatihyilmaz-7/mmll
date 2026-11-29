export const CLASS_LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;
export const CLASS_STATUSES = ["active", "archived"] as const;

export type ClassLevelInput = (typeof CLASS_LEVELS)[number];
export type ClassStatusInput = (typeof CLASS_STATUSES)[number];

export const CLASS_LEVEL_LABELS: Record<ClassLevelInput, string> = {
  A1: "A1 — Başlangıç",
  A2: "A2 — Temel",
  B1: "B1 — Orta",
  B2: "B2 — Orta Üstü",
  C1: "C1 — İleri",
  C2: "C2 — Ustalık",
};
