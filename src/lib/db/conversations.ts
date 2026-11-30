import { createAdminClient } from "@/lib/supabase/admin";
import { ForbiddenError } from "@/lib/auth/rbac";
import { canAccessClass, type ScopeContext } from "@/lib/auth/scope";
import { canAccessGroup } from "@/lib/db/groups";
import {
  ConversationNotFoundError,
  assertConversationMember,
} from "@/lib/db/messages";
import type { ConversationType, MessageKind } from "@/types/database.types";
import type {
  ConversationDetailDTO,
  ConversationLastMessageDTO,
  ConversationMemberDTO,
  ConversationSummaryDTO,
} from "@/lib/conversations/types";
import type { CreateConversationInput } from "@/lib/conversations/validation";

interface ConversationRow {
  id: string;
  type: ConversationType;
  ref_id: string | null;
  created_at: string;
  updated_at: string;
}

/**
 * Sınıf/grup/etkinlik kanalı için üye listesini kaynaktan türetir.
 */
async function resolveRefMemberIds(
  type: ConversationType,
  refId: string
): Promise<string[]> {
  const admin = createAdminClient() as any;
  const ids = new Set<string>();

  if (type === "CLASS") {
    const [{ data: teachers }, { data: students }] = await Promise.all([
      admin.from("class_teachers").select("teacher_id").eq("class_id", refId),
      admin
        .from("class_students")
        .select("student_id")
        .eq("class_id", refId)
        .is("left_at", null),
    ]);
    (teachers || []).forEach((row: { teacher_id: string }) => ids.add(row.teacher_id));
    (students || []).forEach((row: { student_id: string }) => ids.add(row.student_id));
  } else if (type === "GROUP") {
    const [{ data: group }, { data: members }] = await Promise.all([
      admin.from("groups").select("created_by").eq("id", refId).maybeSingle(),
      admin.from("group_members").select("user_id").eq("group_id", refId).is("left_at", null),
    ]);
    if (group?.created_by) ids.add(group.created_by);
    (members || []).forEach((row: { user_id: string }) => ids.add(row.user_id));
  } else if (type === "EVENT") {
    const [{ data: event }, { data: participants }] = await Promise.all([
      admin.from("events").select("created_by").eq("id", refId).maybeSingle(),
      admin
        .from("event_participants")
        .select("user_id")
        .eq("event_id", refId)
        .is("left_at", null),
    ]);
    if (event?.created_by) ids.add(event.created_by);
    (participants || []).forEach((row: { user_id: string }) => ids.add(row.user_id));
  }

  return Array.from(ids);
}

/**
 * `(type, ref_id)` ile tanımlı kanalın ID'sini döndürür; yoksa null.
 */
export async function getRefConversationId(
  type: ConversationType,
  refId: string
): Promise<string | null> {
  const admin = createAdminClient() as any;
  const { data } = await admin
    .from("conversations")
    .select("id")
    .eq("type", type)
    .eq("ref_id", refId)
    .limit(1);
  return data && data.length > 0 ? data[0].id : null;
}

async function findExistingDirectConversation(
  actorId: string,
  targetId: string
): Promise<string | null> {
  const admin = createAdminClient() as any;

  const { data: mine } = await admin
    .from("conversation_members")
    .select("conversation_id")
    .eq("user_id", actorId);
  const myIds = (mine || []).map((row: { conversation_id: string }) => row.conversation_id);
  if (myIds.length === 0) return null;

  const { data: directConversations } = await admin
    .from("conversations")
    .select("id")
    .in("id", myIds)
    .eq("type", "DIRECT");
  const directIds = (directConversations || []).map((row: { id: string }) => row.id);
  if (directIds.length === 0) return null;

  const { data: shared } = await admin
    .from("conversation_members")
    .select("conversation_id")
    .in("conversation_id", directIds)
    .eq("user_id", targetId)
    .limit(1);

  return shared && shared.length > 0 ? shared[0].conversation_id : null;
}

async function insertMembers(conversationId: string, userIds: string[]): Promise<void> {
  if (userIds.length === 0) return;
  const admin = createAdminClient() as any;
  const { error } = await admin.from("conversation_members").upsert(
    userIds.map((userId) => ({ conversation_id: conversationId, user_id: userId })),
    { onConflict: "conversation_id,user_id", ignoreDuplicates: true }
  );

  if (error) {
    throw new Error(`Konuşma üyeleri eklenemedi: ${error.message}`);
  }
}

/**
 * Konuşma oluşturur veya mevcut olanı döndürür (idempotent).
 * - DIRECT: iki kullanıcı arasındaki mevcut DM yeniden kullanılır.
 * - CLASS/GROUP/EVENT: `(type, ref_id)` tekildir; üyeler kaynaktan türetilir.
 */
export async function createConversation(
  actor: ScopeContext,
  input: CreateConversationInput
): Promise<string> {
  const admin = createAdminClient() as any;

  if (input.type === "DIRECT") {
    const targetId = input.memberIds[0];
    if (targetId === actor.userId) {
      throw new Error("Kendinizle direkt mesaj başlatamazsınız.");
    }

    const { data: target } = await admin
      .from("users")
      .select("id, status")
      .eq("id", targetId)
      .is("deleted_at", null)
      .maybeSingle();
    if (!target) {
      throw new ConversationNotFoundError("Alıcı kullanıcı bulunamadı.");
    }
    if (target.status !== "active") {
      throw new Error("Yalnızca aktif kullanıcılarla mesajlaşılabilir.");
    }

    const existing = await findExistingDirectConversation(actor.userId, targetId);
    if (existing) return existing;

    const { data: created, error } = await admin
      .from("conversations")
      .insert({ type: "DIRECT", ref_id: null })
      .select("id")
      .single();

    if (error || !created) {
      throw new Error(`Konuşma oluşturulamadı: ${error?.message ?? "bilinmeyen hata"}`);
    }

    await insertMembers(created.id, [actor.userId, targetId]);
    return created.id;
  }

  // CLASS / GROUP / EVENT kanalları
  if (!actor.roles.includes("TEACHER") && !actor.roles.includes("SUPER_ADMIN")) {
    throw new ForbiddenError("Kanal oluşturma yalnızca öğretmen ve yöneticilere açıktır.");
  }

  const refId = input.refId as string;

  if (input.type === "CLASS") {
    const allowed = await canAccessClass(actor, refId);
    if (!allowed) throw new ForbiddenError("Bu sınıf için kanal oluşturma yetkiniz yok.");
  } else if (input.type === "GROUP") {
    const allowed = await canAccessGroup(actor, refId);
    if (!allowed) throw new ForbiddenError("Bu grup için kanal oluşturma yetkiniz yok.");
  } else if (input.type === "EVENT") {
    const { data: event } = await admin
      .from("events")
      .select("created_by")
      .eq("id", refId)
      .maybeSingle();
    if (!event) throw new ConversationNotFoundError("Etkinlik bulunamadı.");
    if (!actor.roles.includes("SUPER_ADMIN") && event.created_by !== actor.userId) {
      throw new ForbiddenError("Bu etkinlik için kanal oluşturma yetkiniz yok.");
    }
  }

  const existing = await getRefConversationId(input.type, refId);
  if (existing) {
    // Üyelikler kaynaktan güncel tutulur (yeni katılanlar kanala eklenir).
    const memberIds = await resolveRefMemberIds(input.type, refId);
    await insertMembers(existing, memberIds);
    return existing;
  }

  const { data: created, error } = await admin
    .from("conversations")
    .insert({ type: input.type, ref_id: refId })
    .select("id")
    .single();

  if (error || !created) {
    throw new Error(`Konuşma oluşturulamadı: ${error?.message ?? "bilinmeyen hata"}`);
  }

  const memberIds = await resolveRefMemberIds(input.type, refId);
  memberIds.push(actor.userId);
  await insertMembers(created.id, Array.from(new Set(memberIds)));

  return created.id;
}

async function buildTitles(
  conversations: ConversationRow[],
  actor: ScopeContext
): Promise<Map<string, string>> {
  const admin = createAdminClient() as any;
  const titles = new Map<string, string>();

  const classIds = conversations.filter((c) => c.type === "CLASS" && c.ref_id).map((c) => c.ref_id);
  const groupIds = conversations.filter((c) => c.type === "GROUP" && c.ref_id).map((c) => c.ref_id);
  const eventIds = conversations.filter((c) => c.type === "EVENT" && c.ref_id).map((c) => c.ref_id);

  if (classIds.length > 0) {
    const { data } = await admin.from("classes").select("id, name").in("id", classIds);
    (data || []).forEach((row: { id: string; name: string }) => titles.set(`CLASS:${row.id}`, row.name));
  }
  if (groupIds.length > 0) {
    const { data } = await admin.from("groups").select("id, name").in("id", groupIds);
    (data || []).forEach((row: { id: string; name: string }) => titles.set(`GROUP:${row.id}`, row.name));
  }
  if (eventIds.length > 0) {
    const { data } = await admin.from("events").select("id, title").in("id", eventIds);
    (data || []).forEach((row: { id: string; title: string }) => titles.set(`EVENT:${row.id}`, row.title));
  }

  // DIRECT: karşı tarafın adı
  const directIds = conversations.filter((c) => c.type === "DIRECT").map((c) => c.id);
  if (directIds.length > 0) {
    const { data: members } = await admin
      .from("conversation_members")
      .select("conversation_id, user_id")
      .in("conversation_id", directIds)
      .neq("user_id", actor.userId);

    const otherIds = Array.from(
      new Set((members || []).map((row: { user_id: string }) => row.user_id))
    );
    const { data: users } = otherIds.length
      ? await admin.from("users").select("id, display_name").in("id", otherIds)
      : { data: [] as { id: string; display_name: string }[] };

    const nameMap = new Map<string, string>(
      (users || []).map((u: { id: string; display_name: string }) => [u.id, u.display_name])
    );
    (members || []).forEach((row: { conversation_id: string; user_id: string }) => {
      titles.set(row.conversation_id, nameMap.get(row.user_id) || "Bilinmeyen Kullanıcı");
    });
  }

  return titles;
}

async function buildLastMessages(
  conversationIds: string[]
): Promise<Map<string, ConversationLastMessageDTO>> {
  const result = new Map<string, ConversationLastMessageDTO>();
  if (conversationIds.length === 0) return result;

  const admin = createAdminClient() as any;
  const { data } = await admin
    .from("messages")
    .select("id, conversation_id, sender_id, kind, body, created_at, deleted_at")
    .in("conversation_id", conversationIds)
    .order("created_at", { ascending: false })
    .limit(500);

  (data || []).forEach(
    (row: {
      id: string;
      conversation_id: string;
      sender_id: string | null;
      kind: MessageKind;
      body: string | null;
      created_at: string;
      deleted_at: string | null;
    }) => {
      if (!result.has(row.conversation_id)) {
        result.set(row.conversation_id, {
          id: row.id,
          sender_id: row.sender_id || "",
          kind: row.kind,
          body: row.deleted_at ? null : row.body,
          created_at: row.created_at,
        });
      }
    }
  );

  return result;
}

async function buildUnreadCounts(
  conversations: ConversationRow[],
  actor: ScopeContext,
  lastReadMap: Map<string, string | null>
): Promise<Map<string, number>> {
  const admin = createAdminClient() as any;
  const counts = new Map<string, number>();

  const lastReadIds = Array.from(lastReadMap.values()).filter((id): id is string => Boolean(id));
  const lastReadAtMap = new Map<string, string>();
  if (lastReadIds.length > 0) {
    const { data } = await admin.from("messages").select("id, created_at").in("id", lastReadIds);
    (data || []).forEach((row: { id: string; created_at: string }) => {
      lastReadAtMap.set(row.id, row.created_at);
    });
  }

  await Promise.all(
    conversations.map(async (conversation) => {
      const lastReadId = lastReadMap.get(conversation.id) || null;
      const lastReadAt = lastReadId ? lastReadAtMap.get(lastReadId) : null;

      let query = admin
        .from("messages")
        .select("id", { count: "exact", head: true })
        .eq("conversation_id", conversation.id)
        .is("deleted_at", null)
        .neq("sender_id", actor.userId);

      if (lastReadAt) {
        query = query.gt("created_at", lastReadAt);
      }

      const { count } = await query;
      counts.set(conversation.id, count || 0);
    })
  );

  return counts;
}

/**
 * GET /api/conversations — kullanıcının konuşmaları (son mesaj + okunmamış sayısı).
 */
export async function listConversations(
  actor: ScopeContext
): Promise<ConversationSummaryDTO[]> {
  const admin = createAdminClient() as any;

  const { data: memberships, error } = await admin
    .from("conversation_members")
    .select("conversation_id, last_read_message_id")
    .eq("user_id", actor.userId);

  if (error) {
    throw new Error(`Konuşmalar listelenemedi: ${error.message}`);
  }

  const rows = memberships || [];
  if (rows.length === 0) return [];

  const ids = rows.map((row: { conversation_id: string }) => row.conversation_id);
  const lastReadMap = new Map<string, string | null>(
    rows.map((row: { conversation_id: string; last_read_message_id: string | null }) => [
      row.conversation_id,
      row.last_read_message_id,
    ])
  );

  const { data: conversations, error: convError } = await admin
    .from("conversations")
    .select("id, type, ref_id, created_at, updated_at")
    .in("id", ids)
    .order("updated_at", { ascending: false });

  if (convError) {
    throw new Error(`Konuşmalar getirilemedi: ${convError.message}`);
  }

  const convRows = (conversations || []) as ConversationRow[];
  const convIds = convRows.map((c) => c.id);

  const [titles, lastMessages, unreadCounts, { data: memberRows }] = await Promise.all([
    buildTitles(convRows, actor),
    buildLastMessages(convIds),
    buildUnreadCounts(convRows, actor, lastReadMap),
    admin.from("conversation_members").select("conversation_id").in("conversation_id", convIds),
  ]);

  const memberCounts = new Map<string, number>();
  (memberRows || []).forEach((row: { conversation_id: string }) => {
    memberCounts.set(row.conversation_id, (memberCounts.get(row.conversation_id) || 0) + 1);
  });

  return convRows.map((conversation) => ({
    id: conversation.id,
    type: conversation.type,
    ref_id: conversation.ref_id,
    title:
      conversation.type === "DIRECT"
        ? titles.get(conversation.id) || "Direkt Mesaj"
        : titles.get(`${conversation.type}:${conversation.ref_id}`) || "Konuşma",
    created_at: conversation.created_at,
    updated_at: conversation.updated_at,
    member_count: memberCounts.get(conversation.id) || 0,
    last_message: lastMessages.get(conversation.id) || null,
    unread_count: unreadCounts.get(conversation.id) || 0,
  }));
}

/**
 * GET /api/conversations/[id] — üyelerle birlikte detay.
 */
export async function getConversationDetail(
  actor: ScopeContext,
  conversationId: string
): Promise<ConversationDetailDTO> {
  await assertConversationMember(actor, conversationId);

  const admin = createAdminClient() as any;
  const { data: conversation, error } = await admin
    .from("conversations")
    .select("id, type, ref_id, created_at, updated_at")
    .eq("id", conversationId)
    .single();

  if (error || !conversation) {
    throw new ConversationNotFoundError();
  }

  const { data: memberRows } = await admin
    .from("conversation_members")
    .select("user_id, last_read_message_id, muted_until, joined_at")
    .eq("conversation_id", conversationId);

  const memberIds = (memberRows || []).map((row: { user_id: string }) => row.user_id);
  const { data: users } = memberIds.length
    ? await admin.from("users").select("id, display_name, avatar_url").in("id", memberIds)
    : { data: [] as { id: string; display_name: string; avatar_url: string | null }[] };

  const userMap = new Map<string, { display_name: string; avatar_url: string | null }>(
    (users || []).map((u: { id: string; display_name: string; avatar_url: string | null }) => [
      u.id,
      { display_name: u.display_name, avatar_url: u.avatar_url },
    ])
  );

  const members: ConversationMemberDTO[] = (memberRows || []).map(
    (row: {
      user_id: string;
      last_read_message_id: string | null;
      muted_until: string | null;
      joined_at: string;
    }) => ({
      user_id: row.user_id,
      display_name: userMap.get(row.user_id)?.display_name || "Bilinmeyen Kullanıcı",
      avatar_url: userMap.get(row.user_id)?.avatar_url || null,
      last_read_message_id: row.last_read_message_id,
      muted_until: row.muted_until,
      joined_at: row.joined_at,
    })
  );

  const convRow = conversation as ConversationRow;
  const [titles, lastMessages] = await Promise.all([
    buildTitles([convRow], actor),
    buildLastMessages([conversationId]),
  ]);

  return {
    id: convRow.id,
    type: convRow.type,
    ref_id: convRow.ref_id,
    title:
      convRow.type === "DIRECT"
        ? titles.get(convRow.id) || "Direkt Mesaj"
        : titles.get(`${convRow.type}:${convRow.ref_id}`) || "Konuşma",
    created_at: convRow.created_at,
    updated_at: convRow.updated_at,
    member_count: members.length,
    last_message: lastMessages.get(convRow.id) || null,
    unread_count: 0,
    members,
  };
}
