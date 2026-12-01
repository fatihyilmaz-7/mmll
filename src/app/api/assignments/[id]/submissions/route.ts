import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getUserProfile } from "@/lib/db/profiles";

const submitSchema = z.object({
  contentText: z.string().max(4000).optional().nullable(),
  fileId: z.string().uuid().optional().nullable(),
});

interface RouteParams {
  params: { id: string };
}

/**
 * GET /api/assignments/[id]/submissions
 * Öğrenci kendi teslimini, öğretmen/admin tüm teslimleri görür.
 */
export async function GET(req: NextRequest, { params }: RouteParams) {
  const supabase = createServerSupabaseClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  const profile = await getUserProfile(user.id);
  if (!profile) {
    return NextResponse.json({ error: "Profil bulunamadı." }, { status: 403 });
  }

  const admin = createAdminClient() as any;
  let query = admin
    .from("event_assignment_submissions")
    .select("*, student:users!student_id(id, display_name, email)")
    .eq("assignment_id", params.id)
    .order("submitted_at", { ascending: false });

  if (!profile.roles.includes("SUPER_ADMIN") && !profile.roles.includes("TEACHER")) {
    query = query.eq("student_id", user.id);
  }

  const { data, error: queryError } = await query;
  if (queryError) {
    return NextResponse.json({ error: queryError.message }, { status: 500 });
  }

  return NextResponse.json({ submissions: data || [] });
}

/**
 * POST /api/assignments/[id]/submissions
 * Öğrenci ödev teslimi gönderir veya günceller.
 */
export async function POST(req: NextRequest, { params }: RouteParams) {
  const supabase = createServerSupabaseClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz JSON." }, { status: 400 });
  }

  const parsed = submitSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Doğrulama hatası", details: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  const admin = createAdminClient() as any;
  const { data, error: upsertError } = await admin
    .from("event_assignment_submissions")
    .upsert(
      {
        assignment_id: params.id,
        student_id: user.id,
        content_text: parsed.data.contentText ?? null,
        file_id: parsed.data.fileId ?? null,
        status: "submitted",
        submitted_at: new Date().toISOString(),
      },
      { onConflict: "assignment_id,student_id" }
    )
    .select("*")
    .single();

  if (upsertError) {
    return NextResponse.json({ error: upsertError.message }, { status: 400 });
  }

  return NextResponse.json({ submission: data }, { status: 201 });
}
