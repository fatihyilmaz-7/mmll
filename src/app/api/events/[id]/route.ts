import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getUserProfile } from "@/lib/db/profiles";
import { EventNotFoundError, deleteEvent, getEventDetail, updateEvent } from "@/lib/db/events";
import { updateEventSchema } from "@/lib/events/validation";
import { ForbiddenError } from "@/lib/auth/rbac";
import { recordAuditLog } from "@/lib/audit/logger";
import type { Json } from "@/types/database.types";

interface RouteParams {
  params: {
    id: string;
  };
}

function errorResponse(err: unknown, fallback: string) {
  if (err instanceof EventNotFoundError) {
    return NextResponse.json({ error: err.message }, { status: 404 });
  }
  if (err instanceof ForbiddenError) {
    return NextResponse.json({ error: err.message }, { status: 403 });
  }
  const msg = err instanceof Error ? err.message : fallback;
  console.error("[Events] request failed:", msg);
  return NextResponse.json({ error: msg }, { status: 400 });
}

/**
 * GET /api/events/[id]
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
    const event = await getEventDetail({ userId: user.id, roles: profile.roles }, params.id);
    return NextResponse.json({ event });
  } catch (err: unknown) {
    return errorResponse(err, "Etkinlik getirilemedi.");
  }
}

/**
 * PATCH /api/events/[id] — alan güncelleme ve/veya durum geçişi.
 */
export async function PATCH(req: NextRequest, { params }: RouteParams) {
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

  const parsed = updateEventSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Doğrulama hatası", details: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  try {
    const updated = await updateEvent({ userId: user.id, roles: profile.roles }, params.id, parsed.data);

    await recordAuditLog({
      actorId: user.id,
      actorRole: profile.roles[0],
      action: parsed.data.status ? "EVENT_STATUS_CHANGED" : "EVENT_UPDATED",
      targetType: "EVENT",
      targetId: updated.id,
      changes: parsed.data as Json,
      metadata: { status: updated.status, title: updated.title },
    });

    return NextResponse.json({ event: updated });
  } catch (err: unknown) {
    return errorResponse(err, "Etkinlik güncellenemedi.");
  }
}

/**
 * DELETE /api/events/[id] — yalnızca SUPER_ADMIN.
 */
export async function DELETE(req: NextRequest, { params }: RouteParams) {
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
    await deleteEvent({ userId: user.id, roles: profile.roles }, params.id);

    await recordAuditLog({
      actorId: user.id,
      actorRole: profile.roles[0],
      action: "EVENT_DELETED",
      targetType: "EVENT",
      targetId: params.id,
    });

    return NextResponse.json({ message: "Etkinlik silindi." });
  } catch (err: unknown) {
    return errorResponse(err, "Etkinlik silinemedi.");
  }
}
