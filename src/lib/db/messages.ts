import { createAdminClient } from "@/lib/supabase/admin";
import { ForbiddenError } from "@/lib/auth/rbac";
import type { ScopeContext } from "@/lib/auth/scope";
import type { MessageKind } from "@/types/database.types";
import type { MessageDTO, MessagePageDTO } from "@/lib/messages/types";
import type { EditMessageInput, SendMessageInput } from "@/lib/conversations/validation";

export class ConversationNotFoundError extends Error {
  constructor(message = "Konuşma bulunamadı.") {
    super(message);
    this.name = "ConversationNotFoundError";
  }
}

export class MessageNotFoundError extends Error {
  constructor(message = "Mesaj bulunamadı.") {
    super(message);
    this.name = "MessageNotFoundError";
  }
}

interface MessageRow {
  id: string;
  conversation_id: string;
  sender_id: string | null;
  kind: MessageKind;
  body: string | null;
  file_id: string | null;
  call_id: string | null;
  created_at: string;
  edited_at: string | null;
  deleted_at: string | null;
}

const MESSAGE_COLUMNS =
  "id, conversation_id, sender_id, kind, body, file_id, call_id, created_at, edited_at, deleted_at";

/** Konuşma üyeliğini doğrular; üye değilse 403, konuşma yoksa 404 fırlatır. */
export async function assertConversationMember(
  actor: ScopeContext,
  conversationId: string
): Promise<void> {
  const admin = createAdminClient() as any;

  const { data: conversation, error } = await admin
    .from("conversations")
    .select("id")
    .eq("id", conversationId)
    .maybeSingle();

  if (error) {
    throw new Error(`Konuşma getirilemedi: ${error.message}`);
  }
  if (!conversation) {
    throw new ConversationNotFoundError();
  }

  if (actor.roles.includes("SUPER_ADMIN")) return;

  const { data: membership } = await admin
    .from("conversation_members")
    .select("user_id")
    .eq("conversation_id", conversationId)
    .eq("user_id", actor.userId)
    .maybeSingle();

  if (!membership) {
    throw new ForbiddenError("Bu konuşmaya erişim yetkiniz bulunmamaktadır.");
  }
}

async function hydrateSenders(rows: MessageRow[]): Promise<Map<string, string>> {
  const ids = Array.from(
    new Set(rows.map((row) => row.sender_id).filter((id): id is string => Boolean(id)))
  );
  const map = new Map<string, string>();
  if (ids.length === 0) return map;

  const admin = createAdminClient() as any;
  const { data } = await admin.from("users").select("id, display_name").in("id", ids);
  (data || []).forEach((user: { id: string; display_name: string }) => {
    map.set(user.id, user.display_name);
  });
  return map;
}

export function toMessageDTO(row: MessageRow, senders?: Map<string, string>): MessageDTO {
  return {
    ...row,
    sender_name: row.sender_id ? (senders?.get(row.sender_id) ?? null) : null,
    // Soft delete: içerik maskelenir, kayıt "mesaj silindi" olarak korunur.
    body: row.deleted_at ? null : row.body,
  };
}

/**
 * GET /api/conversations/[id]/messages
 * İmleç (before) ile geriye dönük sayfalama; yanıt kronolojik (eski → yeni) döner.
 */
export async function listMessages(
  actor: ScopeContext,
  conversationId: string,
  options: { limit: number; before?: string }
): Promise<MessagePageDTO> {
  await assertConversationMember(actor, conversationId);

  const admin = createAdminClient() as any;
  let query = admin
    .from("messages")
    .select(MESSAGE_COLUMNS)
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: false })
    .limit(options.limit + 1);

  if (options.before) {
    query = query.lt("created_at", options.before);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(`Mesajlar listelenemedi: ${error.message}`);
  }

  const rows = (data || []) as MessageRow[];
  const hasMore = rows.length > options.limit;
  const page = rows.slice(0, options.limit);
  const senders = await hydrateSenders(page);

  const chronological = [...page].reverse();

  return {
    messages: chronological.map((row) => toMessageDTO(row, senders)),
    next_cursor: hasMore && page.length > 0 ? page[page.length - 1].created_at : null,
    has_more: hasMore,
  };
}

/**
 * POST /api/conversations/[id]/messages
 */
export async function sendMessage(
  actor: ScopeContext,
  conversationId: string,
  input: SendMessageInput
): Promise<MessageDTO> {
  await assertConversationMember(actor, conversationId);

  const admin = createAdminClient() as any;
  const { data: created, error } = await admin
    .from("messages")
    .insert({
      conversation_id: conversationId,
      sender_id: actor.userId,
      kind: input.kind,
      body: input.body,
      file_id: input.fileId ?? null,
    })
    .select(MESSAGE_COLUMNS)
    .single();

  if (error || !created) {
    throw new Error(`Mesaj gönderilemedi: ${error?.message ?? "bilinmeyen hata"}`);
  }

  await admin
    .from("conversations")
    .update({ updated_at: new Date().toISOString() })
    .eq("id", conversationId);

  const senders = await hydrateSenders([created as MessageRow]);
  return toMessageDTO(created as MessageRow, senders);
}

async function getMessageOrThrow(messageId: string): Promise<MessageRow> {
  const admin = createAdminClient() as any;
  const { data, error } = await admin
    .from("messages")
    .select(MESSAGE_COLUMNS)
    .eq("id", messageId)
    .maybeSingle();

  if (error) {
    throw new Error(`Mesaj getirilemedi: ${error.message}`);
  }
  if (!data) {
    throw new MessageNotFoundError();
  }
  return data as MessageRow;
}

function assertCanMutateMessage(actor: ScopeContext, row: MessageRow): void {
  if (actor.roles.includes("SUPER_ADMIN")) return;
  if (row.sender_id !== actor.userId) {
    throw new ForbiddenError("Yalnızca kendi mesajınızı düzenleyebilir veya silebilirsiniz.");
  }
}

/**
 * PATCH /api/messages/[id]
 */
export async function editMessage(
  actor: ScopeContext,
  messageId: string,
  input: EditMessageInput
): Promise<MessageDTO> {
  const row = await getMessageOrThrow(messageId);
  assertCanMutateMessage(actor, row);

  if (row.deleted_at) {
    throw new Error("Silinmiş mesaj düzenlenemez.");
  }
  if (row.kind !== "TEXT") {
    throw new Error("Yalnızca metin mesajları düzenlenebilir.");
  }

  const admin = createAdminClient() as any;
  const { data: updated, error } = await admin
    .from("messages")
    .update({ body: input.body, edited_at: new Date().toISOString() })
    .eq("id", messageId)
    .select(MESSAGE_COLUMNS)
    .single();

  if (error || !updated) {
    throw new Error(`Mesaj düzenlenemedi: ${error?.message ?? "bilinmeyen hata"}`);
  }

  const senders = await hydrateSenders([updated as MessageRow]);
  return toMessageDTO(updated as MessageRow, senders);
}

/**
 * DELETE /api/messages/[id] — soft delete.
 */
export async function deleteMessage(actor: ScopeContext, messageId: string): Promise<MessageDTO> {
  const row = await getMessageOrThrow(messageId);
  assertCanMutateMessage(actor, row);

  if (row.deleted_at) {
    return toMessageDTO(row);
  }

  const admin = createAdminClient() as any;
  const { data: updated, error } = await admin
    .from("messages")
    .update({ deleted_at: new Date().toISOString(), body: null })
    .eq("id", messageId)
    .select(MESSAGE_COLUMNS)
    .single();

  if (error || !updated) {
    throw new Error(`Mesaj silinemedi: ${error?.message ?? "bilinmeyen hata"}`);
  }

  return toMessageDTO(updated as MessageRow);
}

/**
 * POST /api/conversations/[id]/read — okuma imini günceller.
 */
export async function markConversationRead(
  actor: ScopeContext,
  conversationId: string,
  messageId: string
): Promise<void> {
  await assertConversationMember(actor, conversationId);

  const row = await getMessageOrThrow(messageId);
  if (row.conversation_id !== conversationId) {
    throw new Error("Mesaj bu konuşmaya ait değil.");
  }

  const admin = createAdminClient() as any;
  const { error } = await admin
    .from("conversation_members")
    .update({ last_read_message_id: messageId })
    .eq("conversation_id", conversationId)
    .eq("user_id", actor.userId);

  if (error) {
    throw new Error(`Okuma imi güncellenemedi: ${error.message}`);
  }
}
