import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getUserProfile } from "@/lib/db/profiles";

/**
 * POST /api/admin/analytics/aggregate
 * Runs PostgreSQL `refresh_analytics_aggregates()` job (T-0124/T-0125).
 */
export async function POST(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const isCron = Boolean(cronSecret && req.headers.get("authorization") === `Bearer ${cronSecret}`);

  if (!isCron) {
    const supabase = createServerSupabaseClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();
    if (error || !user) return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
    const profile = await getUserProfile(user.id);
    if (!profile?.roles.includes("SUPER_ADMIN")) {
      return NextResponse.json({ error: "SUPER_ADMIN yetkisi gereklidir." }, { status: 403 });
    }
  }

  const admin = createAdminClient() as any;
  const { error: rpcError } = await admin.rpc("refresh_analytics_aggregates");
  if (rpcError) {
    return NextResponse.json({ error: rpcError.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, refreshedAt: new Date().toISOString() });
}
