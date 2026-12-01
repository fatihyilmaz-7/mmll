import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getUserProfile } from "@/lib/db/profiles";
import { AssignmentNotFoundError, createAssignment, listAssignments } from "@/lib/db/assignments";
import { EventNotFoundError } from "@/lib/db/events";
import { createAssignmentSchema } from "@/lib/assignments/validation";
import { ForbiddenError } from "@/lib/auth/rbac";
import { recordAuditLog } from "@/lib/audit/logger";

interface RouteParams {
  params: {
    id: string;
  };
}

function errorResponse(err: unknown, fallback: string) {
  if (err instanceof AssignmentNotFoundError || err instanceof EventNotFoundError) {
    return NextResponse.json({ error: err.message }, { status: 404 });
  }
  if (err instanceof ForbiddenError) {
    return NextResponse.json({ error: err.message }, { status: 403 });
  }
  const msg = err instanceof Error ? err.message : fallback;
  console.error("[Assignments] request failed:", msg);
  return NextResponse.json({ error: msg }, { status: 400 });
}

/**
 * GET /api/events/[id]/assignments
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
    const assignments = await listAssignments({ userId: user.id, roles: profile.roles }, params.id);
    return NextResponse.json({ assignments });
  } catch (err: unknown) {
    return errorResponse(err, "Ödevler getirilemedi.");
  }
}

/**
 * POST /api/events/[id]/assignments
 * Gövde: { title, description?, dueAt?, pdfFileId? }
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

  const parsed = createAssignmentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Doğrulama hatası", details: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  try {
    const assignment = await createAssignment(
      { userId: user.id, roles: profile.roles },
      params.id,
      parsed.data
    );

    await recordAuditLog({
      actorId: user.id,
      actorRole: profile.roles[0],
      action: "ASSIGNMENT_CREATED",
      targetType: "ASSIGNMENT",
      targetId: assignment.id,
      metadata: {
        event_id: assignment.event_id,
        title: assignment.title,
        has_pdf: Boolean(assignment.pdf_file_id),
        due_at: assignment.due_at,
      },
    });

    return NextResponse.json({ assignment }, { status: 201 });
  } catch (err: unknown) {
    return errorResponse(err, "Ödev oluşturulamadı.");
  }
}
