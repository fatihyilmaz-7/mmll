import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getUserProfile } from "@/lib/db/profiles";

interface RouteParams {
  params: { id: string };
}

/**
 * GET /api/admin/users/[id]/timeline
 * Chronological unified timeline for a single user (T-0132 & T-0135).
 */
export async function GET(req: NextRequest, { params }: RouteParams) {
  const supabase = createServerSupabaseClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  const caller = await getUserProfile(user.id);
  if (!caller?.roles.includes("SUPER_ADMIN")) {
    return NextResponse.json({ error: "SUPER_ADMIN yetkisi gereklidir." }, { status: 403 });
  }

  const admin = createAdminClient() as any;
  const [{ data: targetUser }, { data: activities }, { data: audits }, { data: games }] =
    await Promise.all([
      admin.from("users").select("id, email, display_name, status, created_at, last_seen_at").eq("id", params.id).maybeSingle(),
      admin
        .from("activity_events")
        .select("id, event_type, entity_type, payload, created_at")
        .eq("user_id", params.id)
        .order("created_at", { ascending: false })
        .limit(50),
      admin
        .from("audit_logs")
        .select("id, action, target_type, ip, created_at")
        .eq("actor_id", params.id)
        .order("created_at", { ascending: false })
        .limit(50),
      admin
        .from("game_sessions")
        .select("id, game_slug, score, max_score, accuracy_pct, started_at")
        .eq("user_id", params.id)
        .order("started_at", { ascending: false })
        .limit(20),
    ]);

  if (!targetUser) {
    return NextResponse.json({ error: "Kullanıcı bulunamadı." }, { status: 404 });
  }

  const timeline = [
    ...(activities || []).map((a: any) => ({
      id: `act-${a.id}`,
      category: "activity",
      title: a.event_type,
      detail: JSON.stringify(a.payload || {}),
      timestamp: a.created_at,
    })),
    ...(audits || []).map((a: any) => ({
      id: `aud-${a.id}`,
      category: "audit",
      title: a.action,
      detail: `${a.target_type || "SYSTEM"} (${a.ip || "—"})`,
      timestamp: a.created_at,
    })),
    ...(games || []).map((g: any) => ({
      id: `gam-${g.id}`,
      category: "game",
      title: `Oyun: ${g.game_slug}`,
      detail: `Skor ${g.score}/${g.max_score} (${g.accuracy_pct}%)`,
      timestamp: g.started_at,
    })),
  ].sort((a, b) => b.timestamp.localeCompare(a.timestamp));

  return NextResponse.json({ user: targetUser, timeline });
}
