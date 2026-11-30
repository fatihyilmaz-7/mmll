import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getUserProfile } from "@/lib/db/profiles";
import { createConversation, listConversations } from "@/lib/db/conversations";
import { ConversationNotFoundError } from "@/lib/db/messages";
import { createConversationSchema } from "@/lib/conversations/validation";
import { ForbiddenError } from "@/lib/auth/rbac";
import { recordAuditLog } from "@/lib/audit/logger";
import { ACTIVITY_EVENT_TYPES, trackActivityEvent } from "@/lib/telemetry/events";

function errorResponse(err: unknown, fallback: string) {
  if (err instanceof ConversationNotFoundError) {
    return NextResponse.json({ error: err.message }, { status: 404 });
  }
  if (err instanceof ForbiddenError) {
    return NextResponse.json({ error: err.message }, { status: 403 });
  }
  const msg = err instanceof Error ? err.message : fallback;
  console.error("[Conversations] request failed:", msg);
  return NextResponse.json({ error: msg }, { status: 400 });
}

/**
 * GET /api/conversations — kullanıcının konuşmaları.
 */
export async function GET(req: NextRequest) {
  const supabase = createServerSupabaseClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  const profile = await getUserProfile(user.id);
  if (!profile) {
    return NextResponse.json({ error: "Kullanıcı profili bulunamadı." }, { status: 403 });
  }

  try {
    const conversations = await listConversations({ userId: user.id, roles: profile.roles });
    return NextResponse.json({ conversations });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Konuşmalar getirilemedi.";
    console.error("[Conversations] GET failed:", msg);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

/**
 * POST /api/conversations
 * DM başlatır veya sınıf/grup/etkinlik kanalını açar (idempotent).
 * Gövde: { type, refId?, memberIds? }
 */
export async function POST(req: NextRequest) {
  const supabase = createServerSupabaseClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  const profile = await getUserProfile(user.id);
  if (!profile) {
    return NextResponse.json({ error: "Kullanıcı profili bulunamadı." }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz istek gövdesi." }, { status: 400 });
  }

  const parsed = createConversationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Doğrulama hatası", details: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  try {
    const conversationId = await createConversation(
      { userId: user.id, roles: profile.roles },
      parsed.data
    );

    await recordAuditLog({
      actorId: user.id,
      actorRole: profile.roles[0],
      action: "CONVERSATION_CREATED",
      targetType: "CONVERSATION",
      targetId: conversationId,
      metadata: { type: parsed.data.type, ref_id: parsed.data.refId ?? null },
    });

    await trackActivityEvent({
      userId: user.id,
      eventType: ACTIVITY_EVENT_TYPES.CONVERSATION_OPENED,
      entityType: "CONVERSATION",
      entityId: conversationId,
      payload: { type: parsed.data.type },
    });

    return NextResponse.json({ id: conversationId, conversationId }, { status: 201 });
  } catch (err: unknown) {
    return errorResponse(err, "Konuşma oluşturulamadı.");
  }
}
