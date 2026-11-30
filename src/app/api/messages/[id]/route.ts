import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getUserProfile } from "@/lib/db/profiles";
import { MessageNotFoundError, deleteMessage, editMessage } from "@/lib/db/messages";
import { editMessageSchema } from "@/lib/conversations/validation";
import { ForbiddenError } from "@/lib/auth/rbac";
import { recordAuditLog } from "@/lib/audit/logger";

interface RouteParams {
  params: {
    id: string;
  };
}

function errorResponse(err: unknown, fallback: string) {
  if (err instanceof MessageNotFoundError) {
    return NextResponse.json({ error: err.message }, { status: 404 });
  }
  if (err instanceof ForbiddenError) {
    return NextResponse.json({ error: err.message }, { status: 403 });
  }
  const msg = err instanceof Error ? err.message : fallback;
  console.error("[Messages] mutation failed:", msg);
  return NextResponse.json({ error: msg }, { status: 400 });
}

/**
 * PATCH /api/messages/[id] — metin mesajını düzenler (yalnızca gönderen).
 */
export async function PATCH(req: NextRequest, { params }: RouteParams) {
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

  const parsed = editMessageSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Doğrulama hatası", details: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  try {
    const message = await editMessage(
      { userId: user.id, roles: profile.roles },
      params.id,
      parsed.data
    );

    await recordAuditLog({
      actorId: user.id,
      actorRole: profile.roles[0],
      action: "MESSAGE_EDITED",
      targetType: "MESSAGE",
      targetId: params.id,
      metadata: { conversation_id: message.conversation_id },
    });

    return NextResponse.json({ message });
  } catch (err: unknown) {
    return errorResponse(err, "Mesaj düzenlenemedi.");
  }
}

/**
 * DELETE /api/messages/[id] — soft delete (gönderen veya SUPER_ADMIN).
 */
export async function DELETE(req: NextRequest, { params }: RouteParams) {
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
    const message = await deleteMessage({ userId: user.id, roles: profile.roles }, params.id);

    await recordAuditLog({
      actorId: user.id,
      actorRole: profile.roles[0],
      action: "MESSAGE_DELETED",
      targetType: "MESSAGE",
      targetId: params.id,
      metadata: { conversation_id: message.conversation_id },
    });

    return NextResponse.json({ message });
  } catch (err: unknown) {
    return errorResponse(err, "Mesaj silinemedi.");
  }
}
