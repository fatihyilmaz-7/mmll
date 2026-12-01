import { createAdminClient } from "@/lib/supabase/admin";
import { ForbiddenError } from "@/lib/auth/rbac";
import type { ScopeContext } from "@/lib/auth/scope";
import type { LinkKind } from "@/types/database.types";
import type { EventAudienceType } from "@/lib/events/constants";
import type { SetEventAudiencesInput } from "@/lib/events/validation";
import { EventNotFoundError } from "@/lib/db/events";

export interface AudienceRuleDTO {
  id: string;
  audience_type: EventAudienceType;
  audience_id: string | null;
}

interface EventMeta {
  id: string;
  created_by: string | null;
  status: string;
  link_kind: LinkKind;
  link_target: string;
}

async function getEventMeta(eventId: string): Promise<EventMeta> {
  const admin = createAdminClient() as any;
  const { data, error } = await admin
    .from("events")
    .select("id, created_by, status, link_kind, link_target")
    .eq("id", eventId)
    .maybeSingle();

  if (error) {
    throw new Error(`Etkinlik getirilemedi: ${error.message}`);
  }
  if (!data) {
    throw new EventNotFoundError();
  }
  return data as EventMeta;
}

async function assertEventOwner(actor: ScopeContext, event: EventMeta): Promise<void> {
  if (!actor.roles.includes("SUPER_ADMIN") && event.created_by !== actor.userId) {
    throw new ForbiddenError("Hedef kitleyi yalnızca etkinlik sahibi veya yönetici düzenleyebilir.");
  }
}

export async function listEventAudiences(
  actor: ScopeContext,
  eventId: string
): Promise<AudienceRuleDTO[]> {
  const event = await getEventMeta(eventId);
  await assertEventOwner(actor, event);

  const admin = createAdminClient() as any;
  const { data, error } = await admin
    .from("event_audiences")
    .select("id, audience_type, audience_id")
    .eq("event_id", eventId);

  if (error) {
    throw new Error(`Hedef kitle getirilemedi: ${error.message}`);
  }
  return (data || []) as AudienceRuleDTO[];
}

/**
 * PUT /api/events/[id]/audience — kuralları toplu değiştirir.
 */
export async function setEventAudiences(
  actor: ScopeContext,
  eventId: string,
  input: SetEventAudiencesInput
): Promise<AudienceRuleDTO[]> {
  const event = await getEventMeta(eventId);
  await assertEventOwner(actor, event);

  const admin = createAdminClient() as any;

  // Hedeflerin varlığını doğrula.
  for (const rule of input.audiences) {
    if (rule.type === "ALL") continue;
    const table = rule.type === "USER" ? "users" : rule.type === "CLASS" ? "classes" : "groups";
    const { data } = await admin.from(table).select("id").eq("id", rule.id).maybeSingle();
    if (!data) {
      throw new Error(`Hedef bulunamadı (${rule.type}: ${rule.id}).`);
    }
  }

  const { error: deleteError } = await admin
    .from("event_audiences")
    .delete()
    .eq("event_id", eventId);

  if (deleteError) {
    throw new Error(`Hedef kitle temizlenemedi: ${deleteError.message}`);
  }

  if (input.audiences.length > 0) {
    const { error: insertError } = await admin.from("event_audiences").insert(
      input.audiences.map((rule) => ({
        event_id: eventId,
        audience_type: rule.type,
        audience_id: rule.type === "ALL" ? null : rule.id,
      }))
    );

    if (insertError) {
      throw new Error(`Hedef kitle kaydedilemedi: ${insertError.message}`);
    }
  }

  return listEventAudiences(actor, eventId);
}

/**
 * Hedef kitle kurallarını kullanıcı ID'lerine çözer.
 * ALL → tüm aktif öğrenciler; CLASS → aktif sınıf öğrencileri;
 * GROUP → aktif grup üyeleri; USER → doğrudan kullanıcı.
 */
export async function resolveAudienceUserIds(eventId: string): Promise<string[]> {
  const admin = createAdminClient() as any;
  const { data: rules } = await admin
    .from("event_audiences")
    .select("audience_type, audience_id")
    .eq("event_id", eventId);

  const ids = new Set<string>();

  for (const rule of (rules || []) as { audience_type: EventAudienceType; audience_id: string | null }[]) {
    if (rule.audience_type === "ALL") {
      const { data: students } = await admin
        .from("user_roles")
        .select("user_id, users!inner(status)")
        .eq("role", "STUDENT")
        .eq("users.status", "active");
      (students || []).forEach((row: { user_id: string }) => ids.add(row.user_id));
    } else if (rule.audience_type === "USER" && rule.audience_id) {
      ids.add(rule.audience_id);
    } else if (rule.audience_type === "CLASS" && rule.audience_id) {
      const { data: students } = await admin
        .from("class_students")
        .select("student_id")
        .eq("class_id", rule.audience_id)
        .is("left_at", null);
      (students || []).forEach((row: { student_id: string }) => ids.add(row.student_id));
    } else if (rule.audience_type === "GROUP" && rule.audience_id) {
      const { data: members } = await admin
        .from("group_members")
        .select("user_id")
        .eq("group_id", rule.audience_id)
        .is("left_at", null);
      (members || []).forEach((row: { user_id: string }) => ids.add(row.user_id));
    }
  }

  return Array.from(ids);
}

/**
 * Katılımcı tablosunu hedef kitleyle senkronlar (yeni üyeleri ekler).
 */
export async function syncEventParticipants(eventId: string): Promise<number> {
  const userIds = await resolveAudienceUserIds(eventId);
  if (userIds.length === 0) return 0;

  const admin = createAdminClient() as any;
  const { error } = await admin.from("event_participants").upsert(
    userIds.map((userId) => ({ event_id: eventId, user_id: userId, left_at: null })),
    { onConflict: "event_id,user_id" }
  );

  if (error) {
    throw new Error(`Katılımcılar senkronlanamadı: ${error.message}`);
  }

  return userIds.length;
}

/**
 * Kullanıcının etkinliğe katılıp katılamayacağını hedef kitleye göre kontrol eder.
 */
export async function canUserJoinEvent(actor: ScopeContext, eventId: string): Promise<boolean> {
  const event = await getEventMeta(eventId);

  if (actor.roles.includes("SUPER_ADMIN") || event.created_by === actor.userId) {
    return true;
  }

  const admin = createAdminClient() as any;

  const { data: rules } = await admin
    .from("event_audiences")
    .select("audience_type, audience_id")
    .eq("event_id", eventId);

  const ruleList = (rules || []) as { audience_type: EventAudienceType; audience_id: string | null }[];
  if (ruleList.length === 0) return false;

  if (ruleList.some((rule) => rule.audience_type === "ALL")) return true;
  if (ruleList.some((rule) => rule.audience_type === "USER" && rule.audience_id === actor.userId)) {
    return true;
  }

  const classIds = ruleList
    .filter((rule) => rule.audience_type === "CLASS" && rule.audience_id)
    .map((rule) => rule.audience_id as string);
  if (classIds.length > 0) {
    const { data } = await admin
      .from("class_students")
      .select("class_id")
      .in("class_id", classIds)
      .eq("student_id", actor.userId)
      .is("left_at", null)
      .limit(1);
    if (data && data.length > 0) return true;
  }

  const groupIds = ruleList
    .filter((rule) => rule.audience_type === "GROUP" && rule.audience_id)
    .map((rule) => rule.audience_id as string);
  if (groupIds.length > 0) {
    const { data } = await admin
      .from("group_members")
      .select("group_id")
      .in("group_id", groupIds)
      .eq("user_id", actor.userId)
      .is("left_at", null)
      .limit(1);
    if (data && data.length > 0) return true;
  }

  return false;
}

function resolveJoinUrl(linkKind: LinkKind, linkTarget: string): string {
  if (linkKind === "GOOGLE_MEET") return linkTarget;
  if (linkKind === "INTERNAL_GAME") return `/games/${linkTarget}`;
  if (linkKind === "SPEAKING_ROOM") return `/speaking/${linkTarget}`;
  return linkTarget;
}

/**
 * POST /api/events/[id]/join — hedef kitle kontrolü + katılım + yönlendirme.
 */
export async function joinEvent(
  actor: ScopeContext,
  eventId: string
): Promise<{ eventId: string; redirectUrl: string; linkKind: LinkKind }> {
  const event = await getEventMeta(eventId);

  if (event.status !== "scheduled" && event.status !== "live") {
    throw new Error("Bu etkinliğe şu anda katılım yapılamaz.");
  }

  const allowed = await canUserJoinEvent(actor, eventId);
  if (!allowed) {
    throw new ForbiddenError("Bu etkinliğin hedef kitlesinde yer almıyorsunuz.");
  }

  const admin = createAdminClient() as any;
  const { error } = await admin.from("event_participants").upsert(
    { event_id: eventId, user_id: actor.userId, left_at: null },
    { onConflict: "event_id,user_id" }
  );

  if (error) {
    throw new Error(`Etkinliğe katılım başarısız: ${error.message}`);
  }

  return {
    eventId,
    redirectUrl: resolveJoinUrl(event.link_kind, event.link_target),
    linkKind: event.link_kind,
  };
}

/**
 * POST /api/events/[id]/leave — katılımdan ayrılma (soft leave).
 */
export async function leaveEvent(actor: ScopeContext, eventId: string): Promise<void> {
  const admin = createAdminClient() as any;
  const { error } = await admin
    .from("event_participants")
    .update({ left_at: new Date().toISOString() })
    .eq("event_id", eventId)
    .eq("user_id", actor.userId)
    .is("left_at", null);

  if (error) {
    throw new Error(`Etkinlikten ayrılma başarısız: ${error.message}`);
  }
}
