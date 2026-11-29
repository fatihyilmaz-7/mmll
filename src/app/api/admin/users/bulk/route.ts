import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getUserProfile } from "@/lib/db/profiles";
import { bulkUserOperationSchema } from "@/lib/users/validation";
import { runBulkUserOperation } from "@/lib/users/bulk";
import { recordAuditLog } from "@/lib/audit/logger";

/**
 * POST /api/admin/users/bulk
 * Toplu rol atama/kaldırma ve askıya alma/aktifleştirme (SUPER_ADMIN).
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

  const profile = await getUserProfile(user.id);
  if (!profile || !profile.roles.includes("SUPER_ADMIN")) {
    return NextResponse.json(
      { error: "Bu işlem için SUPER_ADMIN yetkisi gereklidir." },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz istek gövdesi." }, { status: 400 });
  }

  const parsed = bulkUserOperationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Doğrulama hatası", details: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  try {
    const summary = await runBulkUserOperation(user.id, parsed.data);

    for (const item of summary.results) {
      if (!item.success) continue;
      const action =
        parsed.data.action === "ASSIGN_ROLE"
          ? "ROLE_ASSIGNED"
          : parsed.data.action === "REMOVE_ROLE"
            ? "ROLE_REMOVED"
            : parsed.data.action === "SUSPEND"
              ? "USER_SUSPENDED"
              : "USER_ACTIVATED";

      await recordAuditLog({
        actorId: user.id,
        actorRole: profile.roles[0],
        action,
        targetType: "USER",
        targetId: item.userId,
        metadata: { bulk: true, role: parsed.data.role ?? null },
      });
    }

    return NextResponse.json(summary);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Toplu işlem başarısız.";
    console.error("[AdminUsersBulk] POST failed:", msg);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
