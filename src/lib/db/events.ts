import { createAdminClient } from "@/lib/supabase/admin";
import { ForbiddenError } from "@/lib/auth/rbac";
import { assertTeacherPermission } from "@/lib/permissions/service";
import { canTransitionEvent } from "@/lib/events/constants";
import type { ScopeContext } from "@/lib/auth/scope";
import type { EventStatus, LinkKind, TopicType } from "@/types/database.types";
import type { EventDTO, EventDetailDTO, EventParticipantDTO } from "@/lib/events/types";
import type { CreateEventInput, ListEventsQuery, UpdateEventInput } from "@/lib/events/validation";

export class EventNotFoundError extends Error {
  constructor(message = "Etkinlik bulunamadı.") {
    super(message);
    this.name = "EventNotFoundError";
  }
}

interface EventRow {
  id: string;
  title: string;
  topic_type: TopicType;
  link_kind: LinkKind;
  link_target: string;
  cover_image_url: string | null;
  description: string | null;
  starts_at: string;
  ends_at: string | null;
  status: EventStatus;
  created_by: string | null;
  max_participants: number | null;
  created_at: string;
  updated_at: string;
}

const EVENT_COLUMNS =
  "id, title, topic_type, link_kind, link_target, cover_image_url, description, starts_at, ends_at, status, created_by, max_participants, created_at, updated_at";

/**
 * Uygulama katmanındaki görünürlük kuralı (DB can_view_event ile uyumlu).
 */
export function canViewEvent(actor: ScopeContext, event: EventRow): boolean {
  if (actor.roles.includes("SUPER_ADMIN")) return true;
  if (event.created_by === actor.userId) return true;
  if (event.status === "draft") return false;
  return actor.roles.includes("TEACHER");
}

async function getParticipantCounts(eventIds: string[]): Promise<Record<string, number>> {
  const counts: Record<string, number> = {};
  if (eventIds.length === 0) return counts;

  const admin = createAdminClient() as any;
  const { data } = await admin
    .from("event_participants")
    .select("event_id")
    .in("event_id", eventIds)
    .is("left_at", null);

  (data || []).forEach((row: { event_id: string }) => {
    counts[row.event_id] = (counts[row.event_id] || 0) + 1;
  });

  return counts;
}

/**
 * GET /api/events — rol ve durum filtresine göre etkinlik listesi.
 */
export async function listEvents(
  actor: ScopeContext,
  filters: ListEventsQuery
): Promise<{ events: EventDTO[]; total: number }> {
  const admin = createAdminClient() as any;
  const now = new Date().toISOString();

  let query = admin
    .from("events")
    .select(EVENT_COLUMNS, { count: "exact" })
    .order("starts_at", { ascending: filters.status === "past" ? false : true })
    .range(filters.offset, filters.offset + filters.limit - 1);

  if (!actor.roles.includes("SUPER_ADMIN")) {
    if (actor.roles.includes("TEACHER")) {
      query = query.or(`created_by.eq.${actor.userId},status.neq.draft`);
    } else {
      const { data: participations } = await admin
        .from("event_participants")
        .select("event_id")
        .eq("user_id", actor.userId)
        .is("left_at", null);

      const ids = (participations || []).map((row: { event_id: string }) => row.event_id);
      if (ids.length === 0) return { events: [], total: 0 };
      query = query.in("id", ids).neq("status", "draft");
    }
  }

  if (filters.status === "upcoming") {
    query = query.gte("starts_at", now).in("status", ["scheduled", "live"]);
  } else if (filters.status === "live") {
    query = query.eq("status", "live");
  } else if (filters.status === "past") {
    query = query.or(`status.in.(ended,cancelled),ends_at.lt.${now}`);
  }

  if (filters.topicType) {
    query = query.eq("topic_type", filters.topicType);
  }

  const { data, count, error } = await query;
  if (error) {
    throw new Error(`Etkinlikler listelenemedi: ${error.message}`);
  }

  const rows = (data || []) as EventRow[];
  const counts = await getParticipantCounts(rows.map((row) => row.id));

  return {
    events: rows.map((row) => ({ ...row, participant_count: counts[row.id] || 0 })),
    total: count ?? rows.length,
  };
}

async function getEventOrThrow(eventId: string): Promise<EventRow> {
  const admin = createAdminClient() as any;
  const { data, error } = await admin
    .from("events")
    .select(EVENT_COLUMNS)
    .eq("id", eventId)
    .maybeSingle();

  if (error) {
    throw new Error(`Etkinlik getirilemedi: ${error.message}`);
  }
  if (!data) {
    throw new EventNotFoundError();
  }
  return data as EventRow;
}

export async function getEventDetail(
  actor: ScopeContext,
  eventId: string
): Promise<EventDetailDTO> {
  const event = await getEventOrThrow(eventId);
  const admin = createAdminClient() as any;

  const isParticipant = await (async () => {
    const { data } = await admin
      .from("event_participants")
      .select("user_id")
      .eq("event_id", eventId)
      .eq("user_id", actor.userId)
      .is("left_at", null)
      .maybeSingle();
    return Boolean(data);
  })();

  if (!canViewEvent(actor, event) && !isParticipant) {
    throw new ForbiddenError("Bu etkinliğe erişim yetkiniz bulunmamaktadır.");
  }

  const { data: participantRows } = await admin
    .from("event_participants")
    .select("user_id, joined_at")
    .eq("event_id", eventId)
    .is("left_at", null);

  const participantIds = (participantRows || []).map((row: { user_id: string }) => row.user_id);
  const { data: users } = participantIds.length
    ? await admin.from("users").select("id, display_name").in("id", participantIds)
    : { data: [] as { id: string; display_name: string }[] };

  const nameMap = new Map<string, string>(
    (users || []).map((u: { id: string; display_name: string }) => [u.id, u.display_name])
  );

  const participants: EventParticipantDTO[] = (participantRows || []).map(
    (row: { user_id: string; joined_at: string }) => ({
      id: row.user_id,
      display_name: nameMap.get(row.user_id) || "Bilinmeyen Kullanıcı",
      joined_at: row.joined_at,
    })
  );

  return {
    ...event,
    participant_count: participants.length,
    participants,
  };
}

/**
 * POST /api/events — wizard'ın son adımında çağrılır.
 */
export async function createEvent(
  actor: ScopeContext,
  input: CreateEventInput
): Promise<EventDTO> {
  if (!actor.roles.includes("TEACHER") && !actor.roles.includes("SUPER_ADMIN")) {
    throw new ForbiddenError("Etkinlik oluşturma yalnızca öğretmen ve yöneticilere açıktır.");
  }

  await assertTeacherPermission(
    actor,
    "can_create_events",
    "Etkinlik oluşturma izniniz profilinizde kapalıdır."
  );

  const admin = createAdminClient() as any;
  const { data: created, error } = await admin
    .from("events")
    .insert({
      title: input.title,
      topic_type: input.topicType,
      link_kind: input.linkKind,
      link_target: input.linkTarget,
      cover_image_url: input.coverImageUrl ?? null,
      description: input.description ?? null,
      starts_at: input.startsAt,
      ends_at: input.endsAt ?? null,
      max_participants: input.maxParticipants ?? null,
      status: input.status,
      created_by: actor.userId,
    })
    .select(EVENT_COLUMNS)
    .single();

  if (error || !created) {
    throw new Error(`Etkinlik oluşturulamadı: ${error?.message ?? "bilinmeyen hata"}`);
  }

  return { ...(created as EventRow), participant_count: 0 };
}

/**
 * PATCH /api/events/[id] — alan güncelleme ve/veya durum geçişi.
 */
export async function updateEvent(
  actor: ScopeContext,
  eventId: string,
  input: UpdateEventInput
): Promise<EventDTO> {
  const existing = await getEventOrThrow(eventId);

  if (!actor.roles.includes("SUPER_ADMIN") && existing.created_by !== actor.userId) {
    throw new ForbiddenError("Yalnızca etkinlik sahibi veya yönetici güncelleyebilir.");
  }

  if (input.status && input.status !== existing.status) {
    if (!canTransitionEvent(existing.status, input.status)) {
      throw new Error(`Geçersiz durum geçişi: ${existing.status} → ${input.status}`);
    }
  } else if (existing.status === "ended" || existing.status === "cancelled") {
    throw new Error("Sona eren veya iptal edilen etkinlik düzenlenemez.");
  }

  const startsAt = input.startsAt ?? existing.starts_at;
  const endsAt = input.endsAt === undefined ? existing.ends_at : input.endsAt;
  if (endsAt && new Date(endsAt) <= new Date(startsAt)) {
    throw new Error("Bitiş tarihi başlangıçtan sonra olmalıdır.");
  }

  const updates: Record<string, unknown> = {};
  if (input.title !== undefined) updates.title = input.title;
  if (input.topicType !== undefined) updates.topic_type = input.topicType;
  if (input.linkKind !== undefined) updates.link_kind = input.linkKind;
  if (input.linkTarget !== undefined) updates.link_target = input.linkTarget;
  if (input.coverImageUrl !== undefined) updates.cover_image_url = input.coverImageUrl;
  if (input.description !== undefined) updates.description = input.description;
  if (input.startsAt !== undefined) updates.starts_at = input.startsAt;
  if (input.endsAt !== undefined) updates.ends_at = input.endsAt;
  if (input.maxParticipants !== undefined) updates.max_participants = input.maxParticipants;
  if (input.status !== undefined) updates.status = input.status;

  const admin = createAdminClient() as any;
  const { data: updated, error } = await admin
    .from("events")
    .update(updates)
    .eq("id", eventId)
    .select(EVENT_COLUMNS)
    .single();

  if (error || !updated) {
    throw new Error(`Etkinlik güncellenemedi: ${error?.message ?? "bilinmeyen hata"}`);
  }

  const counts = await getParticipantCounts([eventId]);
  return { ...(updated as EventRow), participant_count: counts[eventId] || 0 };
}

export async function deleteEvent(actor: ScopeContext, eventId: string): Promise<void> {
  if (!actor.roles.includes("SUPER_ADMIN")) {
    throw new ForbiddenError("Etkinlik silme yalnızca yöneticilere açıktır.");
  }

  await getEventOrThrow(eventId);

  const admin = createAdminClient() as any;
  const { error } = await admin.from("events").delete().eq("id", eventId);
  if (error) {
    throw new Error(`Etkinlik silinemedi: ${error.message}`);
  }
}
