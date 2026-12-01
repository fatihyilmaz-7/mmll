/**
 * Tekrarlayan etkinlik (Recurring Event) kuralı ayrıştırıcı ve örnek üretici (T-0078).
 * Desteklenen frekanslar: DAILY, WEEKLY, BIWEEKLY, MONTHLY.
 */

export type RecurrenceFrequency = "DAILY" | "WEEKLY" | "BIWEEKLY" | "MONTHLY";

export interface RecurrenceRule {
  frequency: RecurrenceFrequency;
  count: number;
  intervalDays?: number;
  byWeekDays?: number[]; // 0=Sun..6=Sat
  until?: string;
}

export function serializeRecurrenceRule(rule: RecurrenceRule): string {
  const parts = [`FREQ=${rule.frequency}`, `COUNT=${Math.min(Math.max(1, rule.count), 52)}`];
  if (rule.byWeekDays?.length) {
    parts.push(`BYDAY=${rule.byWeekDays.join(",")}`);
  }
  if (rule.until) {
    parts.push(`UNTIL=${rule.until}`);
  }
  return parts.join(";");
}

export function parseRecurrenceRule(raw: string | null | undefined): RecurrenceRule | null {
  if (!raw || !raw.trim()) return null;
  const entries = new Map<string, string>();
  raw.split(";").forEach((segment) => {
    const [k, v] = segment.split("=");
    if (k && v) entries.set(k.trim().toUpperCase(), v.trim());
  });

  const freq = entries.get("FREQ") as RecurrenceFrequency | undefined;
  if (!freq || !["DAILY", "WEEKLY", "BIWEEKLY", "MONTHLY"].includes(freq)) {
    return null;
  }

  const count = Math.min(Math.max(1, Number(entries.get("COUNT") || 4)), 52);
  const byDayRaw = entries.get("BYDAY");
  const byWeekDays = byDayRaw
    ? byDayRaw
        .split(",")
        .map((n) => Number(n))
        .filter((n) => !Number.isNaN(n) && n >= 0 && n <= 6)
    : undefined;

  return {
    frequency: freq,
    count,
    byWeekDays,
    until: entries.get("UNTIL"),
  };
}

/**
 * Verilen başlangıç zamanından itibaren tekrarlayan etkinlik tarihlerini üretir.
 */
export function expandOccurrences(startsAtIso: string, rule: RecurrenceRule): string[] {
  const start = new Date(startsAtIso);
  if (Number.isNaN(start.getTime())) return [];

  const untilDate = rule.until ? new Date(rule.until) : null;
  const results: string[] = [];

  for (let i = 0; i < Math.min(rule.count, 52); i++) {
    const current = new Date(start.getTime());
    if (rule.frequency === "DAILY") {
      current.setUTCDate(current.getUTCDate() + i);
    } else if (rule.frequency === "WEEKLY") {
      current.setUTCDate(current.getUTCDate() + i * 7);
    } else if (rule.frequency === "BIWEEKLY") {
      current.setUTCDate(current.getUTCDate() + i * 14);
    } else if (rule.frequency === "MONTHLY") {
      current.setUTCMonth(current.getUTCMonth() + i);
    }

    if (untilDate && current > untilDate) break;
    results.push(current.toISOString());
  }

  return results;
}
