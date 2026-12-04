import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getUserProfile } from "@/lib/db/profiles";

interface UnifiedLogRow {
  id: string;
  source: "audit" | "activity" | "auth";
  user_id: string | null;
  action: string;
  details: string;
  ip: string | null;
  created_at: string;
}

function escapeCsv(value: string | null | undefined): string {
  const str = String(value ?? "");
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * GET /api/admin/logs?source=all|audit|activity|auth&format=json|csv
 * Unified Activity + Auth + Audit log view with CSV export (T-0133 & T-0134).
 */
export async function GET(req: NextRequest) {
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

  const { searchParams } = new URL(req.url);
  const source = searchParams.get("source") || "all";
  const format = searchParams.get("format") || "json";
  const userId = searchParams.get("user_id");

  const admin = createAdminClient() as any;
  const combined: UnifiedLogRow[] = [];

  if (source === "all" || source === "audit") {
    let q = admin
      .from("audit_logs")
      .select("id, actor_id, action, target_type, ip, metadata, created_at")
      .order("created_at", { ascending: false })
      .limit(100);
    if (userId) q = q.eq("actor_id", userId);
    const { data } = await q;
    (data || []).forEach((row: any) => {
      combined.push({
        id: row.id,
        source: "audit",
        user_id: row.actor_id,
        action: row.action,
        details: `${row.target_type || "SYSTEM"} ${JSON.stringify(row.metadata || {})}`,
        ip: row.ip,
        created_at: row.created_at,
      });
    });
  }

  if (source === "all" || source === "activity") {
    let q = admin
      .from("activity_events")
      .select("id, user_id, event_type, entity_type, payload, created_at")
      .order("created_at", { ascending: false })
      .limit(100);
    if (userId) q = q.eq("user_id", userId);
    const { data } = await q;
    (data || []).forEach((row: any) => {
      combined.push({
        id: row.id,
        source: "activity",
        user_id: row.user_id,
        action: row.event_type,
        details: `${row.entity_type || "APP"} ${JSON.stringify(row.payload || {})}`,
        ip: null,
        created_at: row.created_at,
      });
    });
  }

  if (source === "all" || source === "auth") {
    let q = admin
      .from("auth_sessions")
      .select("id, user_id, ip, user_agent, is_revoked, created_at")
      .order("created_at", { ascending: false })
      .limit(100);
    if (userId) q = q.eq("user_id", userId);
    const { data } = await q;
    (data || []).forEach((row: any) => {
      combined.push({
        id: row.id,
        source: "auth",
        user_id: row.user_id,
        action: row.is_revoked ? "SESSION_REVOKED" : "SESSION_CREATED",
        details: row.user_agent || "Web session",
        ip: row.ip,
        created_at: row.created_at,
      });
    });
  }

  combined.sort((a, b) => b.created_at.localeCompare(a.created_at));

  if (format === "csv") {
    const header = "id,source,user_id,action,details,ip,created_at";
    const lines = combined.map((r) =>
      [r.id, r.source, r.user_id, r.action, r.details, r.ip, r.created_at].map(escapeCsv).join(",")
    );
    const csv = [header, ...lines].join("\n");
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="mymultilanglab-logs-${new Date().toISOString().slice(0, 10)}.csv"`,
      },
    });
  }

  return NextResponse.json({ logs: combined, total: combined.length });
}
