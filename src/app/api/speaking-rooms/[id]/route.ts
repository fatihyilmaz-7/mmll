import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getUserProfile } from "@/lib/db/profiles";
import { generateRoomPseudonym } from "@/lib/speaking/pseudonyms";

interface RouteParams {
  params: { id: string };
}

const patchRoomSchema = z.object({
  title: z.string().min(3).max(160).optional(),
  topicText: z.string().min(3).max(500).optional(),
  rulesText: z.string().max(1000).optional().nullable(),
  status: z.enum(["open", "closed"]).optional(),
});

/**
 * GET /api/speaking-rooms/[id]
 * Returns room details + privacy-scoped participants (T-0083/T-0085).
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
  const isStaff = Boolean(
    profile?.roles.includes("TEACHER") || profile?.roles.includes("SUPER_ADMIN")
  );

  const admin = createAdminClient() as any;
  const { data: room } = await admin
    .from("speaking_rooms")
    .select("*")
    .eq("id", params.id)
    .maybeSingle();

  if (!room) {
    return NextResponse.json({ error: "Konuşma odası bulunamadı." }, { status: 404 });
  }

  const { data: presence } = await admin
    .from("speaking_room_presence")
    .select("user_id, role_in_room, is_muted, is_auto_muted, is_hand_raised, joined_at, user:users!user_id(display_name)")
    .eq("room_id", params.id)
    .is("left_at", null);

  const { data: pseudonyms } = await admin
    .from("speaking_room_pseudonyms")
    .select("user_id, pseudonym_label")
    .eq("room_id", params.id);

  const pseudoMap = new Map<string, string>(
    (pseudonyms || []).map((p: { user_id: string; pseudonym_label: string }) => [
      p.user_id,
      p.pseudonym_label,
    ])
  );

  const participants = (presence || []).map(
    (p: {
      user_id: string;
      role_in_room: string;
      is_muted: boolean;
      is_auto_muted: boolean;
      is_hand_raised: boolean;
      joined_at: string;
      user?: { display_name?: string };
    }) => {
      const isSelf = p.user_id === user.id;
      const isMod = p.role_in_room === "moderator";
      const displayLabel =
        isStaff || isSelf || isMod
          ? p.user?.display_name || "Katılımcı"
          : pseudoMap.get(p.user_id) || generateRoomPseudonym(params.id, p.user_id);

      return {
        user_id: p.user_id,
        display_label: displayLabel,
        role_in_room: p.role_in_room,
        is_muted: p.is_muted,
        is_auto_muted: p.is_auto_muted,
        is_hand_raised: p.is_hand_raised,
        joined_at: p.joined_at,
      };
    }
  );

  return NextResponse.json({ room, participants });
}

/**
 * PATCH /api/speaking-rooms/[id]
 */
export async function PATCH(req: NextRequest, { params }: RouteParams) {
  const supabase = createServerSupabaseClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });

  const profile = await getUserProfile(user.id);
  const admin = createAdminClient() as any;

  const { data: room } = await admin
    .from("speaking_rooms")
    .select("created_by_teacher")
    .eq("id", params.id)
    .maybeSingle();

  if (!room) return NextResponse.json({ error: "Oda bulunamadı." }, { status: 404 });
  if (!profile?.roles.includes("SUPER_ADMIN") && room.created_by_teacher !== user.id) {
    return NextResponse.json({ error: "Bu odayı yalnızca açan öğretmen veya admin düzenleyebilir." }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz JSON." }, { status: 400 });
  }

  const parsed = patchRoomSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Doğrulama hatası" }, { status: 422 });
  }

  const updates: Record<string, unknown> = {};
  if (parsed.data.title !== undefined) updates.title = parsed.data.title;
  if (parsed.data.topicText !== undefined) updates.topic_text = parsed.data.topicText;
  if (parsed.data.rulesText !== undefined) updates.rules_text = parsed.data.rulesText;
  if (parsed.data.status !== undefined) {
    updates.status = parsed.data.status;
    if (parsed.data.status === "closed") updates.ended_at = new Date().toISOString();
  }

  const { data: updated, error: updateError } = await admin
    .from("speaking_rooms")
    .update(updates)
    .eq("id", params.id)
    .select("*")
    .single();

  if (updateError) return NextResponse.json({ error: updateError.message }, { status: 400 });
  return NextResponse.json({ room: updated });
}
