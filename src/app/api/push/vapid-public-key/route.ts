import { NextResponse, type NextRequest } from "next/server";
import { getVapidPublicKey } from "@/lib/notifications/push";

/**
 * GET /api/push/vapid-public-key
 * İstemcinin PushManager.subscribe için kullanacağı VAPID public key.
 * Yapılandırılmadıysa `publicKey: null` (push devre dışı).
 */
export async function GET(_req: NextRequest) {
  return NextResponse.json({ publicKey: getVapidPublicKey() });
}
