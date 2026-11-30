import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getUserProfile } from "@/lib/db/profiles";
import { getConversationDetail } from "@/lib/db/conversations";
import { ConversationNotFoundError } from "@/lib/db/messages";
import { ForbiddenError } from "@/lib/auth/rbac";

interface RouteParams {
  params: {
    id: string;
  };
}

/**
 * GET /api/conversations/[id]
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

  try {
    const conversation = await getConversationDetail(
      { userId: user.id, roles: profile.roles },
      params.id
    );
    return NextResponse.json({ conversation });
  } catch (err: unknown) {
    if (err instanceof ConversationNotFoundError) {
      return NextResponse.json({ error: err.message }, { status: 404 });
    }
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const msg = err instanceof Error ? err.message : "Konuşma getirilemedi.";
    console.error("[Conversations] GET detail failed:", msg);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
