import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getUserProfile } from "@/lib/db/profiles";
import { createEvent, listEvents } from "@/lib/db/events";
import { createEventSchema, listEventsQuerySchema } from "@/lib/events/validation";
import { ForbiddenError } from "@/lib/auth/rbac";
import { recordAuditLog } from "@/lib/audit/logger";

/**
 * GET /api/events?status=upcoming|live|past|all&topicType=&limit=&offset=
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
  if (!profile) {
    return NextResponse.json({ error: "Kullanıcı profili bulunamadı." }, { status: 403 });
  }

  const parsed = listEventsQuerySchema.safeParse(
    Object.fromEntries(req.nextUrl.searchParams.entries())
  );
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Doğrulama hatası", details: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  try {
    const { events, total } = await listEvents(
      { userId: user.id, roles: profile.roles },
      parsed.data
    );
    return NextResponse.json({
      events,
      total,
      limit: parsed.data.limit,
      offset: parsed.data.offset,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Etkinlikler getirilemedi.";
    console.error("[Events] GET failed:", msg);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

/**
 * POST /api/events — wizard'ın son adımı (taslak veya planlı yayın).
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
  if (!profile) {
    return NextResponse.json({ error: "Kullanıcı profili bulunamadı." }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz istek gövdesi." }, { status: 400 });
  }

  const parsed = createEventSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Doğrulama hatası", details: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  try {
    const created = await createEvent({ userId: user.id, roles: profile.roles }, parsed.data);

    await recordAuditLog({
      actorId: user.id,
      actorRole: profile.roles[0],
      action: "EVENT_CREATED",
      targetType: "EVENT",
      targetId: created.id,
      metadata: { title: created.title, topic_type: created.topic_type, status: created.status },
    });

    return NextResponse.json({ event: created }, { status: 201 });
  } catch (err: unknown) {
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const msg = err instanceof Error ? err.message : "Etkinlik oluşturulamadı.";
    console.error("[Events] POST failed:", msg);
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
