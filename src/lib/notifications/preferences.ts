import { createAdminClient } from "@/lib/supabase/admin";
import type { ScopeContext } from "@/lib/auth/scope";
import type { Json } from "@/types/database.types";
import type { NotificationTypeInput } from "@/lib/notifications/constants";

export type NotificationChannel = "in_app" | "push" | "email";

export interface NotificationTypePreference {
  in_app?: boolean;
  push?: boolean;
  email?: boolean;
}

export interface NotificationPreferences {
  in_app: boolean;
  push: boolean;
  email: boolean;
  types: Partial<Record<NotificationTypeInput, NotificationTypePreference>>;
}

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  in_app: true,
  push: true,
  email: false,
  types: {},
};

function normalizePreferences(raw: Json | null | undefined): NotificationPreferences {
  const source = (raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {}) as Record<
    string,
    Json | undefined
  >;

  const typesSource = (source.types && typeof source.types === "object" && !Array.isArray(source.types)
    ? source.types
    : {}) as Record<string, Json | undefined>;

  const types: NotificationPreferences["types"] = {};
  for (const [key, value] of Object.entries(typesSource)) {
    if (value && typeof value === "object" && !Array.isArray(value)) {
      types[key as NotificationTypeInput] = value as NotificationTypePreference;
    }
  }

  return {
    in_app: typeof source.in_app === "boolean" ? source.in_app : true,
    push: typeof source.push === "boolean" ? source.push : true,
    email: typeof source.email === "boolean" ? source.email : false,
    types,
  };
}

/**
 * Kullanıcının tercihlerini döndürür; kayıt yoksa varsayılanlar.
 */
export async function getNotificationPreferences(
  actor: ScopeContext
): Promise<NotificationPreferences> {
  const admin = createAdminClient() as any;
  const { data } = await admin
    .from("notification_preferences")
    .select("preferences")
    .eq("user_id", actor.userId)
    .maybeSingle();

  return normalizePreferences(data?.preferences);
}

export async function updateNotificationPreferences(
  actor: ScopeContext,
  input: Partial<Omit<NotificationPreferences, "types">> & {
    types?: NotificationPreferences["types"];
  }
): Promise<NotificationPreferences> {
  const current = await getNotificationPreferences(actor);

  const merged: NotificationPreferences = {
    in_app: input.in_app ?? current.in_app,
    push: input.push ?? current.push,
    email: input.email ?? current.email,
    types: { ...current.types, ...(input.types || {}) },
  };

  const admin = createAdminClient() as any;
  const { error } = await admin.from("notification_preferences").upsert(
    {
      user_id: actor.userId,
      preferences: merged as unknown as Json,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" }
  );

  if (error) {
    throw new Error(`Bildirim tercihleri kaydedilemedi: ${error.message}`);
  }

  return merged;
}

/**
 * Toplu tercih okuma (bildirim gönderiminde alıcı filtreleme için).
 */
export async function getPreferencesForUsers(
  userIds: string[]
): Promise<Map<string, NotificationPreferences>> {
  const result = new Map<string, NotificationPreferences>();
  if (userIds.length === 0) return result;

  const admin = createAdminClient() as any;
  const { data } = await admin
    .from("notification_preferences")
    .select("user_id, preferences")
    .in("user_id", userIds);

  (data || []).forEach((row: { user_id: string; preferences: Json }) => {
    result.set(row.user_id, normalizePreferences(row.preferences));
  });

  return result;
}

/**
 * Kanal + tip bazlı izin kontrolü.
 * Tip bazlı ayar kanal ayarını ezer; aksi halde genel kanal ayarı geçerlidir.
 */
export function allowsNotification(
  preferences: NotificationPreferences | undefined,
  type: NotificationTypeInput,
  channel: NotificationChannel
): boolean {
  const prefs = preferences || DEFAULT_NOTIFICATION_PREFERENCES;
  const typePref = prefs.types[type];
  const channelValue = typePref?.[channel];
  if (typeof channelValue === "boolean") {
    return channelValue;
  }
  return prefs[channel];
}
