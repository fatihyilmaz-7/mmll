import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getUserProfile } from "@/lib/db/profiles";

const createRoomSchema = z.object({
  title: z.string().min(3).max(160),
  topicText: z.string().min(3).max(500),
  level: z.enum(["A1", "A2", "B1", "B2", "C1", "C2", "ALL"]).default("B1"),
  rulesText: z.string().max(1000).optional().nullable(),
  capacity: z.number().int().min(2).max(200).default(30),
});

/**
 * GET /api/speaking-rooms?level=B1&q=travel
 * Lists active speaking rooms ordered by active participant count (T-0083/T-0087).
 */
export async function GET(req: NextRequest) {
  const supabase = createServerSupabaseClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const level = searchParams.get("level");
  const q = searchParams.get("q");
  const status = searchParams.get("status") || "open";

  const admin = createAdminClient() as any;
  let query = admin
    .from("speaking_rooms")
    .select("*, teacher:users!created_by_teacher(id, display_name)")
    .eq("status", status)
    .order("started_at", { ascending: false });

  if (level && level !== "ALL") {
    query = query.eq("level", level);
  }
  if (q && q.trim()) {
    query = query.or(`title.ilike.%${q.trim()}%,topic_text.ilike.%${q.trim()}%`);
  }

  const { data: rooms, error: queryError } = await query;
  if (queryError) {
    return NextResponse.json({ error: queryError.message }, { status: 500 });
  }

  const roomIds = (rooms || []).map((r: { id: string }) => r.id);
  const { data: presenceRows } = roomIds.length
    ? await admin
        .from("speaking_room_presence")
        .select("room_id, user_id")
        .in("room_id", roomIds)
        .is("left_at", null)
    : { data: [] };

  const counts = new Map<string, number>();
  (presenceRows || []).forEach((row: { room_id: string }) => {
    counts.set(row.room_id, (counts.get(row.room_id) || 0) + 1);
  });

  const enriched = (rooms || [])
    .map((room: Record<string, unknown>) => ({
      ...room,
      active_count: counts.get(String(room.id)) || 0,
    }))
    .sort((a: { active_count: number }, b: { active_count: number }) => b.active_count - a.active_count);

  return NextResponse.json({ rooms: enriched });
}

/**
 * POST /api/speaking-rooms
 * Creates a new Speaking Club room (TEACHER or SUPER_ADMIN only).
 */
export async function POST(req: NextRequest) {
  const supabase = createServerSupabaseClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  const profile = await getUserProfile(user.id);
  if (!profile || (!profile.roles.includes("TEACHER") && !profile.roles.includes("SUPER_ADMIN"))) {
    return NextResponse.json(
      { error: "Konuşma odası yalnızca öğretmen veya yöneticiler tarafından açılabilir." },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz JSON." }, { status: 400 });
  }

  const parsed = createRoomSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Doğrulama hatası", details: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  const slug = parsed.data.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 40);
  const livekitRoomName = `lr-${slug || "room"}-${Date.now().toString(36)}`;

  const admin = createAdminClient() as any;
  const { data: room, error: insertError } = await admin
    .from("speaking_rooms")
    .insert({
      title: parsed.data.title,
      topic_text: parsed.data.topicText,
      level: parsed.data.level,
      rules_text: parsed.data.rulesText ?? null,
      capacity: parsed.data.capacity,
      created_by_teacher: user.id,
      livekit_room_name: livekitRoomName,
      status: "open",
    })
    .select("*")
    .single();

  if (insertError) {
    return NextResponse.json({ error: insertError.message }, { status: 400 });
  }

  return NextResponse.json({ room }, { status: 201 });
}
