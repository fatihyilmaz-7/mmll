import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/local-auth";

export async function GET() {
  const user = getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Oturum bulunamadı." }, { status: 401 });
  }
  return NextResponse.json({ user });
}
