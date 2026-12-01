import { createAdminClient } from "@/lib/supabase/admin";
import { resolveAudienceUserIds } from "@/lib/events/audience";
import { createNotifications } from "@/lib/notifications/service";

export const DEFAULT_REMINDER_MINUTES = [60, 15] as const;

/**
 * Etkinlik için zamanlanmış hatırlatma kayıtları oluşturur (T-0077).
 */
export async function scheduleEventReminders(
  eventId: string,
  startsAtIso: string,
  minutesBefore: number[] = [...DEFAULT_REMINDER_MINUTES]
): Promise<number> {
  const startMs = new Date(startsAtIso).getTime();
  if (Number.isNaN(startMs)) return 0;

  const now = Date.now();
  const rows = minutesBefore
    .filter((m) => m > 0)
    .map((minutes) => {
      const scheduledMs = startMs - minutes * 60_000;
      return {
        event_id: eventId,
        remind_before_minutes: minutes,
        scheduled_for: new Date(scheduledMs).toISOString(),
      };
    })
    .filter((row) => new Date(row.scheduled_for).getTime() > now);

  if (rows.length === 0) return 0;

  const admin = createAdminClient() as any;
  const { error } = await admin.from("event_reminders").insert(rows);
  if (error) {
    throw new Error(`Hatırlatmalar planlanamadı: ${error.message}`);
  }
  return rows.length;
}

/**
 * Zamanı gelmiş ve gönderilmemiş hatırlatmaları işler ve bildirim/Web Push gönderir.
 */
export async function dispatchDueEventReminders(): Promise<{
  processed: number;
  notifiedUsers: number;
}> {
  const admin = createAdminClient() as any;
  const nowIso = new Date().toISOString();

  const { data: dueReminders, error } = await admin
    .from("event_reminders")
    .select("id, event_id, remind_before_minutes, events!inner(id, title, starts_at, status)")
    .is("sent_at", null)
    .lte("scheduled_for", nowIso)
    .limit(50);

  if (error || !dueReminders) {
    return { processed: 0, notifiedUsers: 0 };
  }

  let processed = 0;
  let notifiedUsers = 0;

  for (const reminder of dueReminders as Array<{
    id: string;
    event_id: string;
    remind_before_minutes: number;
    events: { id: string; title: string; starts_at: string; status: string };
  }>) {
    if (reminder.events.status === "cancelled" || reminder.events.status === "ended") {
      await admin
        .from("event_reminders")
        .update({ sent_at: nowIso, recipient_count: 0 })
        .eq("id", reminder.id);
      continue;
    }

    const recipients = await resolveAudienceUserIds(reminder.event_id);
    if (recipients.length > 0) {
      await createNotifications({
        userIds: recipients,
        type: "event_reminder",
        payload: {
          event_id: reminder.event_id,
          title: reminder.events.title,
          starts_at: reminder.events.starts_at,
          remind_before_minutes: reminder.remind_before_minutes,
        },
        push: {
          title: `Etkinlik ${reminder.remind_before_minutes} dk içinde başlıyor`,
          body: reminder.events.title,
          data: { event_id: reminder.event_id, url: `/events/${reminder.event_id}` },
        },
      });
    }

    await admin
      .from("event_reminders")
      .update({ sent_at: nowIso, recipient_count: recipients.length })
      .eq("id", reminder.id);

    processed += 1;
    notifiedUsers += recipients.length;
  }

  return { processed, notifiedUsers };
}
