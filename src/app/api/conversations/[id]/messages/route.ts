import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getUserProfile } from "@/lib/db/profiles";
import { listMessages, sendMessage, ConversationNotFoundError } from "@/lib/db/messages";
import { listMessagesQuerySchema, sendMessageSchema } from "@/lib/conversations/validation";
import { ForbiddenError } from "@/lib/auth/rbac";
import { ACTIVITY_EVENT_TYPES, trackActivityEvent } from "@/lib/telemetry/events";
import { notifyNewMessage } from "@/lib/notifications/service";

interface RouteParams {
  params: {
    id: string;
  };
}

function errorResponse(err: unknown, fallback: string) {
  if (err instanceof ConversationNotFoundError) {
    return NextResponse.json({ error: err.message }, { status: 404 });
  }
  if (err instanceof ForbiddenError) {
    return NextResponse.json({ error: err.message }, { status: 403 });
  }
  const msg = err instanceof Error ? err.message : fallback;
  console.error("[Messages] request failed:", msg);
  return NextResponse.json({ error: msg }, { status: 400 });
}

/**
 * GET /api/conversations/[id]/messages?limit=50&before=<ISO>
 * Kronolojik (eski → yeni) mesaj sayfası; `next_cursor` ile daha eskiler alınır.
 */
export async function GET(req: NextRequest, { params }: RouteParams) {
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

  const parsed = listMessagesQuerySchema.safeParse(
    Object.fromEntries(req.nextUrl.searchParams.entries())
  );
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Doğrulama hatası", details: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  try {
    const page = await listMessages({ userId: user.id, roles: profile.roles }, params.id, parsed.data);
    return NextResponse.json(page);
  } catch (err: unknown) {
    return errorResponse(err, "Mesajlar getirilemedi.");
  }
}

/**
 * POST /api/conversations/[id]/messages
 * Gövde: { body, kind?: "TEXT" | "PDF", fileId? }
 */
export async function POST(req: NextRequest, { params }: RouteParams) {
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

  const parsed = sendMessageSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Doğrulama hatası", details: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  try {
    const message = await sendMessage(
      { userId: user.id, roles: profile.roles },
      params.id,
      parsed.data
    );

    await trackActivityEvent({
      userId: user.id,
      eventType: ACTIVITY_EVENT_TYPES.MESSAGE_SENT,
      entityType: "CONVERSATION",
      entityId: params.id,
      payload: { kind: message.kind, message_id: message.id },
    });

    // Gönderen hariç üyelere uygulama içi bildirim (fail-safe).
    await notifyNewMessage({
      conversationId: params.id,
      senderId: user.id,
      senderName: profile.display_name,
      messageId: message.id,
      preview: message.body || (message.kind === "PDF" ? "PDF paylaşımı" : "Yeni mesaj"),
    });

    return NextResponse.json({ message }, { status: 201 });
  } catch (err: unknown) {
    return errorResponse(err, "Mesaj gönderilemedi.");
  }
}
