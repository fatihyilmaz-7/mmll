import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getUserProfile } from "@/lib/db/profiles";
import { joinEvent, leaveEvent } from "@/lib/events/audience";
import { EventNotFoundError } from "@/lib/db/events";
import { ForbiddenError } from "@/lib/auth/rbac";
import { ACTIVITY_EVENT_TYPES, trackActivityEvent } from "@/lib/telemetry/events";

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
  console.error("[EventJoin] request failed:", msg);
  return NextResponse.json({ error: msg }, { status: 400 });
}

/**
 * POST /api/events/[id]/join — hedef kitle kontrolü + yönlendirme.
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

  try {
    const result = await joinEvent({ userId: user.id, roles: profile.roles }, params.id);

    await trackActivityEvent({
      userId: user.id,
      eventType: ACTIVITY_EVENT_TYPES.EVENT_ATTENDED,
      entityType: "EVENT",
      entityId: params.id,
      payload: { link_kind: result.linkKind },
    });

    return NextResponse.json(result);
  } catch (err: unknown) {
    return errorResponse(err, "Etkinliğe katılım başarısız.");
  }
}

/**
 * DELETE /api/events/[id]/join — etkinlikten ayrıl.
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
    await leaveEvent({ userId: user.id, roles: profile.roles }, params.id);
    return NextResponse.json({ message: "Etkinlikten ayrıldınız." });
  } catch (err: unknown) {
    return errorResponse(err, "Etkinlikten ayrılma başarısız.");
  }
}
