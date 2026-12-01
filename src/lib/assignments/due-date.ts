export type AssignmentDueState = "no_due_date" | "upcoming" | "due_soon" | "overdue";

export const DUE_SOON_THRESHOLD_HOURS = 48;

/**
 * Teslim tarihi zorunlu değildir; verildiyse gelecekte olmalıdır.
 */
export function isValidDueDate(dueAt: string | null | undefined, now: Date = new Date()): boolean {
  if (!dueAt) return true;
  const due = new Date(dueAt);
  if (Number.isNaN(due.getTime())) return false;
  return due.getTime() > now.getTime();
}

/**
 * Öğrenci görünümü için teslim durumu.
 * - no_due_date: teslim tarihi yok
 * - upcoming: teslim tarihi gelecekte (48 saatten uzak)
 * - due_soon: 48 saat içinde
 * - overdue: teslim tarihi geçmiş
 */
export function getAssignmentDueState(
  dueAt: string | null | undefined,
  now: Date = new Date()
): AssignmentDueState {
  if (!dueAt) return "no_due_date";

  const due = new Date(dueAt);
  if (Number.isNaN(due.getTime())) return "no_due_date";

  const diffMs = due.getTime() - now.getTime();
  if (diffMs < 0) return "overdue";
  if (diffMs <= DUE_SOON_THRESHOLD_HOURS * 60 * 60 * 1000) return "due_soon";
  return "upcoming";
}

export const DUE_STATE_LABELS: Record<AssignmentDueState, string> = {
  no_due_date: "Teslim tarihi yok",
  upcoming: "Teslim bekleniyor",
  due_soon: "Teslim yaklaşıyor",
  overdue: "Teslim tarihi geçti",
};
