import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * List Active Sessions API (GET /api/auth/sessions)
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

  const admin = createAdminClient() as any;
  const { data: sessions, error } = await admin
    .from("auth_sessions")
    .select("id, family_id, device_info, ip, user_agent, created_at, last_used_at, is_revoked")
    .eq("user_id", user.id)
    .eq("is_revoked", false)
    .order("last_used_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: "Oturumlar getirilemedi: " + error.message }, { status: 500 });
  }

  const currentIp = req.headers.get("x-forwarded-for")?.split(",")[0] || req.ip;
  const currentUserAgent = req.headers.get("user-agent");

  const formatted = (sessions || []).map((s: any) => ({
    id: s.id,
    family_id: s.family_id,
    device_info: s.device_info,
    ip: s.ip,
    user_agent: s.user_agent,
    created_at: s.created_at,
    last_used_at: s.last_used_at,
    is_current: (s.ip === currentIp && s.user_agent === currentUserAgent) || false,
  }));

  return NextResponse.json({ sessions: formatted });
}

const revokeSchema = z.object({
  sessionId: z.string().optional(),
  revokeAllOther: z.boolean().optional(),
});

/**
 * Revoke Session API (POST /api/auth/sessions/revoke)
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

  let body: unknown = {};
  try {
    body = await req.json();
  } catch {
    // empty body ok
  }

  const parsed = revokeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Doğrulama hatası", details: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  const admin = createAdminClient() as any;
  const now = new Date().toISOString();

  if (parsed.data.revokeAllOther) {
    // Revoke all sessions except the one identified as current by session id
    if (parsed.data.sessionId) {
      await admin
        .from("auth_sessions")
        .update({ is_revoked: true, revoked_at: now })
        .eq("user_id", user.id)
        .neq("id", parsed.data.sessionId);
    } else {
      await admin
        .from("auth_sessions")
        .update({ is_revoked: true, revoked_at: now })
        .eq("user_id", user.id);
    }

    return NextResponse.json({ message: "Diğer tüm cihaz oturumları sonlandırıldı." });
  }

  if (parsed.data.sessionId) {
    // Revoke single session
    await admin
      .from("auth_sessions")
      .update({ is_revoked: true, revoked_at: now })
      .eq("user_id", user.id)
      .eq("id", parsed.data.sessionId);

    return NextResponse.json({ message: "Oturum başarıyla sonlandırıldı." });
  }

  return NextResponse.json({ error: "sessionId veya revokeAllOther belirtilmelidir." }, { status: 400 });
}
