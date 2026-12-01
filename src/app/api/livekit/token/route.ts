import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getUserProfile } from "@/lib/db/profiles";
import { createLiveKitAccessToken, getLiveKitConfig } from "@/lib/livekit/token";
import { generateRoomPseudonym } from "@/lib/speaking/pseudonyms";

const tokenRequestSchema = z.object({
  roomName: z.string().min(1).max(120),
  roomId: z.string().uuid().optional(),
  canPublish: z.boolean().optional(),
});

/**
 * POST /api/livekit/token
 * Issues a signed LiveKit WebRTC SFU token for the authenticated user (T-0080/T-0081).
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

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz JSON." }, { status: 400 });
  }

  const parsed = tokenRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Doğrulama hatası", details: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  const profile = await getUserProfile(user.id);
  const isStaff = Boolean(
    profile?.roles.includes("TEACHER") || profile?.roles.includes("SUPER_ADMIN")
  );

  let canPublish = parsed.data.canPublish ?? true;
  let displayName = profile?.display_name || user.email || "Participant";

  if (parsed.data.roomId) {
    const admin = createAdminClient() as any;
    const { data: presence } = await admin
      .from("speaking_room_presence")
      .select("is_auto_muted")
      .eq("room_id", parsed.data.roomId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (presence?.is_auto_muted) {
      canPublish = false;
    }

    if (!isStaff) {
      displayName = generateRoomPseudonym(parsed.data.roomId, user.id);
    }
  }

  const config = getLiveKitConfig();
  const token = createLiveKitAccessToken({
    identity: user.id,
    name: displayName,
    metadata: JSON.stringify({ role: isStaff ? "STAFF" : "STUDENT" }),
    grants: {
      roomJoin: true,
      room: parsed.data.roomName,
      canPublish,
      canSubscribe: true,
      canPublishData: true,
      roomAdmin: isStaff,
    },
  });

  return NextResponse.json({
    token,
    url: config.url,
    configured: config.isConfigured,
    identity: user.id,
    name: displayName,
    canPublish,
  });
}
