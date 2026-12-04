import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { recordAuditLog } from "@/lib/audit/logger";

/**
 * GET /api/me/export
 * KVKK / GDPR Data Portability Export (Article 20 / KVKK md. 11) (T-0147).
 * Returns a downloadable JSON archive of all personal data belonging to the authenticated user.
 */
export async function GET() {
  const supabase = createServerSupabaseClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  const admin = createAdminClient() as any;

  const [
    { data: profile },
    { data: roles },
    { data: studentProfile },
    { data: gameSessions },
    { data: activityEvents },
    { data: consents },
    { data: badges },
    { data: streak },
  ] = await Promise.all([
    admin
      .from("users")
      .select("id, email, display_name, first_name, last_name, locale, status, created_at, last_seen_at")
      .eq("id", user.id)
      .maybeSingle(),
    admin.from("user_roles").select("role, created_at").eq("user_id", user.id),
    admin.from("student_profiles").select("*").eq("user_id", user.id).maybeSingle(),
    admin.from("game_sessions").select("*").eq("user_id", user.id).order("started_at", { ascending: false }).limit(200),
    admin.from("activity_events").select("event_type, entity_type, created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(500),
    admin.from("user_consents").select("consent_type, granted, version, updated_at").eq("user_id", user.id),
    admin.from("user_badges").select("badge_slug, earned_at").eq("user_id", user.id),
    admin.from("user_streaks").select("*").eq("user_id", user.id).maybeSingle(),
  ]);

  await recordAuditLog({
    actorId: user.id,
    action: "USER_PROFILE_UPDATED",
    targetType: "GDPR_DATA_EXPORT",
    targetId: user.id,
  });

  const payload = {
    exported_at: new Date().toISOString(),
    schema: "mymultilanglab-gdpr-export-v1",
    profile,
    roles: roles || [],
    student_profile: studentProfile || null,
    streak: streak || null,
    badges: badges || [],
    consents: consents || [],
    game_sessions: gameSessions || [],
    recent_activity: activityEvents || [],
  };

  return new NextResponse(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="mymultilanglab-my-data-${new Date().toISOString().slice(0, 10)}.json"`,
    },
  });
}
