import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getUserProfile } from "@/lib/db/profiles";

interface RouteParams {
  params: { id: string };
}

/**
 * POST /api/calls/[id]/end
 * Ends an active lesson call and marks unanswered ringing receipts as missed.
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

  const profile = await getUserProfile(user.id);
  const admin = createAdminClient() as any;

  const { data: call } = await admin
    .from("lesson_calls")
    .select("caller_id")
    .eq("id", params.id)
    .maybeSingle();

  if (!call) {
    return NextResponse.json({ error: "Çağrı bulunamadı." }, { status: 404 });
  }

  if (!profile?.roles.includes("SUPER_ADMIN") && call.caller_id !== user.id) {
    return NextResponse.json({ error: "Çağrıyı yalnızca başlatan sonlandırabilir." }, { status: 403 });
  }

  const now = new Date().toISOString();
  await admin
    .from("lesson_calls")
    .update({ status: "ended", ended_at: now })
    .eq("id", params.id);

  await admin
    .from("lesson_call_receipts")
    .update({ status: "missed", responded_at: now })
    .eq("call_id", params.id)
    .in("status", ["ringing", "delivered"]);

  return NextResponse.json({ ok: true, endedAt: now });
}
