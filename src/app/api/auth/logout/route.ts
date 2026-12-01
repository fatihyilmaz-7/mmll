import { NextResponse, type NextRequest } from "next/server";
import { clearSessionCookie, getSessionUser, logActivity } from "@/lib/auth/local-auth";

export async function POST(req: NextRequest) {
  const user = getSessionUser();
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "127.0.0.1";
  if (user) {
    logActivity({
      user,
      eventType: "AUTH_LOGOUT",
      details: `${user.name} oturumu kapattı`,
      ip,
    });
  }
  clearSessionCookie();
  return NextResponse.json({ ok: true });
}
