import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const consentSchema = z.object({
  consents: z.array(
    z.object({
      consentType: z.enum(["essential", "analytics", "marketing", "audio_recording"]),
      granted: z.boolean(),
    })
  ),
});

/**
 * GET /api/me/consents
 */
export async function GET() {
  const supabase = createServerSupabaseClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });

  const admin = createAdminClient() as any;
  const { data } = await admin.from("user_consents").select("*").eq("user_id", user.id);
  return NextResponse.json({ consents: data || [] });
}

/**
 * POST /api/me/consents
 * Saves KVKK/GDPR consent choices (T-0149).
 */
export async function POST(req: NextRequest) {
  const supabase = createServerSupabaseClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz JSON." }, { status: 400 });
  }

  const parsed = consentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Doğrulama hatası" }, { status: 422 });
  }

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0] || req.ip || null;
  const admin = createAdminClient() as any;
  const rows = parsed.data.consents.map((item) => ({
    user_id: user.id,
    consent_type: item.consentType,
    granted: item.consentType === "essential" ? true : item.granted,
    ip,
    updated_at: new Date().toISOString(),
  }));

  const { error: upsertError } = await admin
    .from("user_consents")
    .upsert(rows, { onConflict: "user_id,consent_type" });

  if (upsertError) return NextResponse.json({ error: upsertError.message }, { status: 400 });
  return NextResponse.json({ ok: true, count: rows.length });
}
