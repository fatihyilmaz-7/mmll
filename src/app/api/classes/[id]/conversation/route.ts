import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getUserProfile } from "@/lib/db/profiles";
import { createConversation, getRefConversationId } from "@/lib/db/conversations";
import { canAccessClass } from "@/lib/auth/scope";
import { ForbiddenError } from "@/lib/auth/rbac";
import { recordAuditLog } from "@/lib/audit/logger";

interface RouteParams {
  params: {
    id: string;
  };
}

/**
 * GET /api/classes/[id]/conversation
 * Sınıfın konuşma kanalını döndürür; henüz açılmadıysa `conversationId: null`.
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

  const actor = { userId: user.id, roles: profile.roles };
  const allowed = await canAccessClass(actor, params.id);
  if (!allowed) {
    return NextResponse.json({ error: "Bu sınıfa erişim yetkiniz yok." }, { status: 403 });
  }

  try {
    const conversationId = await getRefConversationId("CLASS", params.id);
    return NextResponse.json({ classId: params.id, conversationId });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Kanal getirilemedi.";
    console.error("[ClassConversation] GET failed:", msg);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

/**
 * POST /api/classes/[id]/conversation
 * Sınıf konuşma kanalını açar (veya var olanı döndürür) ve üyeleri senkronlar.
 * Öğretmen/sınıf sahibi veya SUPER_ADMIN.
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

  try {
    const conversationId = await createConversation(
      { userId: user.id, roles: profile.roles },
      { type: "CLASS", refId: params.id, memberIds: [] }
    );

    await recordAuditLog({
      actorId: user.id,
      actorRole: profile.roles[0],
      action: "CONVERSATION_CREATED",
      targetType: "CONVERSATION",
      targetId: conversationId,
      metadata: { type: "CLASS", ref_id: params.id, source: "class-detail" },
    });

    return NextResponse.json(
      { classId: params.id, conversationId, url: `/messages/${conversationId}` },
      { status: 201 }
    );
  } catch (err: unknown) {
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const msg = err instanceof Error ? err.message : "Sınıf kanalı açılamadı.";
    console.error("[ClassConversation] POST failed:", msg);
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
