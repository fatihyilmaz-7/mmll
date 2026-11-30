import { createAdminClient } from "@/lib/supabase/admin";
import type { ScopeContext } from "@/lib/auth/scope";
import type { Json } from "@/types/database.types";
import type { NotificationTypeInput } from "@/lib/notifications/constants";
import type { NotificationDTO } from "@/lib/notifications/types";
import { sendPushToUsers, type PushPayload } from "@/lib/notifications/push";
import { allowsNotification, getPreferencesForUsers } from "@/lib/notifications/preferences";

/**
 * Bildirim oluşturur (servis katmanı) ve isteğe bağlı web push gönderir.
 */
export async function createNotifications(params: {
  userIds: string[];
  type: NotificationTypeInput;
  payload?: Json;
  deliveredAt?: string | null;
  push?: PushPayload;
}): Promise<number> {
  const userIds = Array.from(new Set(params.userIds)).filter(Boolean);
  if (userIds.length === 0) return 0;

  const insertedAt = new Date().toISOString();
  const admin = createAdminClient() as any;

  // Kullanıcı tercihleri: kanal + tip bazlı alıcı filtreleme (T-0065).
  const preferences = await getPreferencesForUsers(userIds);
  const inAppUserIds = userIds.filter((userId) =>
    allowsNotification(preferences.get(userId), params.type, "in_app")
  );

  if (inAppUserIds.length > 0) {
    const { error } = await admin.from("notifications").insert(
      inAppUserIds.map((userId) => ({
        user_id: userId,
        type: params.type,
        payload: params.payload ?? {},
        delivered_at: params.deliveredAt ?? null,
        created_at: insertedAt,
      }))
    );

    if (error) {
      console.error("[Notifications] create failed:", error.message);
      return 0;
    }
  }

  if (params.push) {
    const pushUserIds = userIds.filter((userId) =>
      allowsNotification(preferences.get(userId), params.type, "push")
    );
    const deliveredUserIds = await sendPushToUsers(pushUserIds, params.push);
    if (deliveredUserIds.length > 0) {
      await admin
        .from("notifications")
        .update({ delivered_at: new Date().toISOString() })
        .in("user_id", deliveredUserIds)
        .eq("created_at", insertedAt)
        .is("delivered_at", null);
    }
  }

  return inAppUserIds.length;
}

/**
 * Yeni mesaj bildirimi: gönderen hariç konuşma üyelerine.
 * Sessize alınmış (muted_until gelecekte) üyeler atlanır.
 */
export async function notifyNewMessage(params: {
  conversationId: string;
  senderId: string;
  senderName: string;
  messageId: string;
  preview: string;
}): Promise<void> {
  try {
    const admin = createAdminClient() as any;
    const now = new Date().toISOString();

    const { data: members } = await admin
      .from("conversation_members")
      .select("user_id, muted_until")
      .eq("conversation_id", params.conversationId)
      .neq("user_id", params.senderId);

    const recipients = (members || [])
      .filter((member: { muted_until: string | null }) => {
        return !member.muted_until || member.muted_until <= now;
      })
      .map((member: { user_id: string }) => member.user_id);

    await createNotifications({
      userIds: recipients,
      type: "new_message",
      payload: {
        conversation_id: params.conversationId,
        message_id: params.messageId,
        sender_name: params.senderName,
        preview: params.preview.slice(0, 140),
      },
      push: {
        title: `Yeni mesaj: ${params.senderName}`,
        body: params.preview.slice(0, 140),
        data: {
          conversation_id: params.conversationId,
          url: `/messages/${params.conversationId}`,
        },
      },
    });
  } catch (err: unknown) {
    console.warn("[Notifications] new message notify failed:", err);
  }
}

export async function listNotifications(
  actor: ScopeContext,
  options: { unreadOnly: boolean; limit: number; offset: number }
): Promise<{ notifications: NotificationDTO[]; total: number; unread_count: number }> {
  const admin = createAdminClient() as any;

  let query = admin
    .from("notifications")
    .select("id, user_id, type, payload, delivered_at, read_at, created_at", { count: "exact" })
    .eq("user_id", actor.userId)
    .order("created_at", { ascending: false })
    .range(options.offset, options.offset + options.limit - 1);

  if (options.unreadOnly) {
    query = query.is("read_at", null);
  }

  const [{ data, count, error }, { count: unreadCount }] = await Promise.all([
    query,
    admin
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", actor.userId)
      .is("read_at", null),
  ]);

  if (error) {
    throw new Error(`Bildirimler listelenemedi: ${error.message}`);
  }

  return {
    notifications: (data || []) as NotificationDTO[],
    total: count ?? 0,
    unread_count: unreadCount ?? 0,
  };
}

export async function markNotificationRead(actor: ScopeContext, id: string): Promise<void> {
  const admin = createAdminClient() as any;
  const { error } = await admin
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", actor.userId)
    .is("read_at", null);

  if (error) {
    throw new Error(`Bildirim güncellenemedi: ${error.message}`);
  }
}

export async function markAllNotificationsRead(actor: ScopeContext): Promise<void> {
  const admin = createAdminClient() as any;
  const { error } = await admin
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("user_id", actor.userId)
    .is("read_at", null);

  if (error) {
    throw new Error(`Bildirimler güncellenemedi: ${error.message}`);
  }
}
