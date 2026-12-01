import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getUserProfile } from "@/lib/db/profiles";
import { trackActivityEvent } from "@/lib/telemetry/events";

const feedbackSchema = z.object({
  category: z.enum(["bug", "feature", "ux", "content"]).default("ux"),
  rating: z.number().int().min(1).max(5),
  message: z.string().min(5, "Lütfen en az 5 karakterlik geri bildirim yazınız.").max(2000),
  pagePath: z.string().max(200).optional(),
});

/**
 * GET /api/feedback (SuperAdmin lists all feedback; users list their own)
 */
export async function GET() {
  const supabase = createServerSupabaseClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });

  const profile = await getUserProfile(user.id);
  const admin = createAdminClient() as any;

  let query = admin
    .from("user_feedback")
    .select("*, user:users!user_id(display_name, email)")
    .order("created_at", { ascending: false })
    .limit(100);

  if (!profile?.roles.includes("SUPER_ADMIN")) {
    query = query.eq("user_id", user.id);
  }

  const { data, error: queryError } = await query;
  if (queryError) return NextResponse.json({ error: queryError.message }, { status: 500 });
  return NextResponse.json({ feedback: data || [] });
}

/**
 * POST /api/feedback (T-0152)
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

  const parsed = feedbackSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Doğrulama hatası", details: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  const admin = createAdminClient() as any;
  const { data, error: insertError } = await admin
    .from("user_feedback")
    .insert({
      user_id: user.id,
      category: parsed.data.category,
      rating: parsed.data.rating,
      message: parsed.data.message,
      page_path: parsed.data.pagePath ?? null,
    })
    .select("*")
    .single();

  if (insertError) return NextResponse.json({ error: insertError.message }, { status: 400 });

  await trackActivityEvent({
    userId: user.id,
    eventType: "FEEDBACK_SUBMITTED",
    entityType: "FEEDBACK",
    entityId: data.id,
    payload: { category: parsed.data.category, rating: parsed.data.rating },
  });

  return NextResponse.json({ feedback: data }, { status: 201 });
}
