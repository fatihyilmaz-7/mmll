import * as webpush from "web-push";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ScopeContext } from "@/lib/auth/scope";
import type { Json } from "@/types/database.types";
import type { PushSubscriptionInput } from "@/lib/notifications/validation";

export interface PushPayload {
  title: string;
  body: string;
  data?: Json;
}

export function getVapidPublicKey(): string | null {
  return process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || null;
}

let vapidConfigured = false;

/**
 * VAPID anahtarları yoksa push sessizce devre dışı kalır (yerel geliştirme dostu).
 */
function ensureVapidDetails(): boolean {
  const publicKey = getVapidPublicKey();
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey) return false;

  if (!vapidConfigured) {
    webpush.setVapidDetails(
      process.env.VAPID_SUBJECT || "mailto:admin@langroom.app",
      publicKey,
      privateKey
    );
    vapidConfigured = true;
  }
  return true;
}

export async function savePushSubscription(
  actor: ScopeContext,
  input: PushSubscriptionInput
): Promise<void> {
  const admin = createAdminClient() as any;
  const { error } = await admin.from("push_subscriptions").upsert(
    {
      user_id: actor.userId,
      endpoint: input.endpoint,
      keys: input.keys,
      platform: input.platform,
    },
    { onConflict: "endpoint" }
  );

  if (error) {
    throw new Error(`Push aboneliği kaydedilemedi: ${error.message}`);
  }
}

export async function removePushSubscription(
  actor: ScopeContext,
  endpoint: string
): Promise<void> {
  const admin = createAdminClient() as any;
  const { error } = await admin
    .from("push_subscriptions")
    .delete()
    .eq("endpoint", endpoint)
    .eq("user_id", actor.userId);

  if (error) {
    throw new Error(`Push aboneliği silinemedi: ${error.message}`);
  }
}

/**
 * Kullanıcıların tüm aboneliklerine web push gönderir.
 * Süresi geçmiş (404/410) abonelikleri temizler.
 * @returns Push'un ulaştığı kullanıcı ID'leri.
 */
export async function sendPushToUsers(userIds: string[], payload: PushPayload): Promise<string[]> {
  if (userIds.length === 0 || !ensureVapidDetails()) {
    return [];
  }

  const admin = createAdminClient() as any;
  const { data: subscriptions } = await admin
    .from("push_subscriptions")
    .select("id, user_id, endpoint, keys")
    .in("user_id", userIds);

  const delivered = new Set<string>();

  await Promise.all(
    (subscriptions || []).map(
      async (subscription: { id: string; user_id: string; endpoint: string; keys: Json }) => {
        try {
          await webpush.sendNotification(
            {
              endpoint: subscription.endpoint,
              keys: subscription.keys as { p256dh: string; auth: string },
            },
            JSON.stringify(payload),
            { TTL: 120 }
          );
          delivered.add(subscription.user_id);
        } catch (err: unknown) {
          const statusCode = (err as { statusCode?: number })?.statusCode;
          if (statusCode === 404 || statusCode === 410) {
            await admin.from("push_subscriptions").delete().eq("id", subscription.id);
          } else {
            console.warn("[Push] send failed:", (err as Error)?.message || err);
          }
        }
      }
    )
  );

  return Array.from(delivered);
}
