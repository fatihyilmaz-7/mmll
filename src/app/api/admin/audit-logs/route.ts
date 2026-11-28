import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getUserProfile } from "@/lib/db/profiles";
import { getAuditLogs } from "@/lib/audit/logger";

/**
 * Audit Logs API (GET /api/admin/audit-logs)
 * SuperAdmin only paginated audit log inspection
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
  if (!profile || !profile.roles.includes("SUPER_ADMIN")) {
    return NextResponse.json(
      { error: "Bu işlem için SUPER_ADMIN yetkisi gereklidir." },
      { status: 403 }
    );
  }

  const { searchParams } = new URL(req.url);
  const limit = parseInt(searchParams.get("limit") || "50", 10);
  const offset = parseInt(searchParams.get("offset") || "0", 10);
  const actorId = searchParams.get("actor_id") || undefined;
  const action = searchParams.get("action") || undefined;
  const targetType = searchParams.get("target_type") || undefined;
  const targetId = searchParams.get("target_id") || undefined;

  try {
    const result = await getAuditLogs({
      limit: Math.min(limit, 100),
      offset,
      actorId,
      action,
      targetType,
      targetId,
    });

    return NextResponse.json(result);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Audit logları getirilemedi";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
