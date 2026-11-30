import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getUserProfile } from "@/lib/db/profiles";
import {
  ConversationNotFoundError,
  MessageNotFoundError,
  markConversationRead,
} from "@/lib/db/messages";
import { markReadSchema } from "@/lib/conversations/validation";
import { ForbiddenError } from "@/lib/auth/rbac";

interface RouteParams {
  params: {
    id: string;
  };
}

/**
 * POST /api/conversations/[id]/read
 * Okuma imini belirtilen mesaja taşır. Gövde: { messageId }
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

  const parsed = markReadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Doğrulama hatası", details: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  try {
    await markConversationRead(
      { userId: user.id, roles: profile.roles },
      params.id,
      parsed.data.messageId
    );
    return NextResponse.json({ message: "Okundu olarak işaretlendi." });
  } catch (err: unknown) {
    if (err instanceof ConversationNotFoundError || err instanceof MessageNotFoundError) {
      return NextResponse.json({ error: err.message }, { status: 404 });
    }
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const msg = err instanceof Error ? err.message : "Okuma imi güncellenemedi.";
    console.error("[Conversations] read failed:", msg);
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
