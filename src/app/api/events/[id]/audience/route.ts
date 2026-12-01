import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getUserProfile } from "@/lib/db/profiles";
import { listEventAudiences, setEventAudiences, syncEventParticipants } from "@/lib/events/audience";
import { EventNotFoundError } from "@/lib/db/events";
import { setEventAudiencesSchema } from "@/lib/events/validation";
import { ForbiddenError } from "@/lib/auth/rbac";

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
  console.error("[EventAudience] request failed:", msg);
  return NextResponse.json({ error: msg }, { status: 400 });
}

/**
 * GET /api/events/[id]/audience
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
    const audiences = await listEventAudiences({ userId: user.id, roles: profile.roles }, params.id);
    return NextResponse.json({ audiences });
  } catch (err: unknown) {
    return errorResponse(err, "Hedef kitle getirilemedi.");
  }
}

/**
 * PUT /api/events/[id]/audience
 * Gövde: { audiences: [{ type: "USER"|"CLASS"|"GROUP"|"ALL", id? }] }
 */
export async function PUT(req: NextRequest, { params }: RouteParams) {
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

  const parsed = setEventAudiencesSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Doğrulama hatası", details: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  try {
    const audiences = await setEventAudiences(
      { userId: user.id, roles: profile.roles },
      params.id,
      parsed.data
    );

    // Hedef kitle değişince katılımcı listesi de senkronlanır.
    const participantCount = await syncEventParticipants(params.id);

    return NextResponse.json({ audiences, participant_count: participantCount });
  } catch (err: unknown) {
    return errorResponse(err, "Hedef kitle kaydedilemedi.");
  }
}
