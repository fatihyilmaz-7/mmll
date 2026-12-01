import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getUserProfile } from "@/lib/db/profiles";
import { generateRoomPseudonym } from "@/lib/speaking/pseudonyms";
import { createLiveKitAccessToken, getLiveKitConfig } from "@/lib/livekit/token";
import { trackActivityEvent, ACTIVITY_EVENT_TYPES } from "@/lib/telemetry/events";

interface RouteParams {
  params: { id: string };
}

/**
 * POST /api/speaking-rooms/[id]/join
 * Joins a speaking room lobby, assigns an anonymous pseudonym, updates presence & returns LiveKit token (T-0084/T-0085).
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
    return NextResponse.json({ error: "Oda bulunamadı." }, { status: 404 });
  }
  if (room.status !== "open") {
    return NextResponse.json({ error: "Bu konuşma odası kapalıdır." }, { status: 400 });
  }

  const { count: activeCount } = await admin
    .from("speaking_room_presence")
    .select("id", { count: "exact", head: true })
    .eq("room_id", params.id)
    .is("left_at", null);

  if ((activeCount || 0) >= room.capacity && !isStaff) {
    return NextResponse.json({ error: "Oda kapasitesi dolu." }, { status: 409 });
  }

  const pseudonym = generateRoomPseudonym(params.id, user.id);

  await admin.from("speaking_room_pseudonyms").upsert(
    {
      room_id: params.id,
      user_id: user.id,
      pseudonym_label: pseudonym,
    },
    { onConflict: "room_id,user_id" }
  );

  const { data: existingPresence } = await admin
    .from("speaking_room_presence")
    .select("is_auto_muted")
    .eq("room_id", params.id)
    .eq("user_id", user.id)
    .maybeSingle();

  const isAutoMuted = Boolean(existingPresence?.is_auto_muted);

  await admin.from("speaking_room_presence").upsert(
    {
      room_id: params.id,
      user_id: user.id,
      role_in_room: isStaff ? "moderator" : "speaker",
      is_muted: true,
      is_auto_muted: isAutoMuted,
      joined_at: new Date().toISOString(),
      last_heartbeat_at: new Date().toISOString(),
      left_at: null,
    },
    { onConflict: "room_id,user_id" }
  );

  await trackActivityEvent({
    userId: user.id,
    eventType: ACTIVITY_EVENT_TYPES.SPEAKING_ROOM_JOINED,
    entityType: "SPEAKING_ROOM",
    entityId: params.id,
  });

  const livekitConfig = getLiveKitConfig();
  const livekitToken = createLiveKitAccessToken({
    identity: user.id,
    name: isStaff ? profile?.display_name || "Teacher" : pseudonym,
    grants: {
      roomJoin: true,
      room: room.livekit_room_name,
      canPublish: !isAutoMuted,
      canSubscribe: true,
      canPublishData: true,
      roomAdmin: isStaff,
    },
  });

  return NextResponse.json({
    room,
    pseudonym,
    livekit: {
      url: livekitConfig.url,
      token: livekitToken,
      canPublish: !isAutoMuted,
    },
  });
}

/**
 * DELETE /api/speaking-rooms/[id]/join
 * Leaves the speaking room and records left_at timestamp.
 */
export async function DELETE(req: NextRequest, { params }: RouteParams) {
  const supabase = createServerSupabaseClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  const admin = createAdminClient() as any;
  await admin
    .from("speaking_room_presence")
    .update({ left_at: new Date().toISOString(), is_muted: true, is_hand_raised: false })
    .eq("room_id", params.id)
    .eq("user_id", user.id);

  await trackActivityEvent({
    userId: user.id,
    eventType: ACTIVITY_EVENT_TYPES.SPEAKING_ROOM_LEFT,
    entityType: "SPEAKING_ROOM",
    entityId: params.id,
  });

  return NextResponse.json({ ok: true });
}
