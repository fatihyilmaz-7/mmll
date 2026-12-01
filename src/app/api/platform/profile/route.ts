import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db/sqlite";
import { getSessionUser, logActivity } from "@/lib/auth/local-auth";

const profilePatchSchema = z.object({
  name: z.string().min(2).max(80).optional(),
  avatarUrl: z.string().max(500).optional().nullable(),
  targetLevel: z.enum(["A1", "A2", "B1", "B2", "C1", "C2"]).optional(),
  targetLanguage: z.string().min(2).max(80).optional(),
  threeMonthGoal: z.string().max(500).optional(),
});

export async function PATCH(req: NextRequest) {
  const user = getSessionUser();
  if (!user) return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz JSON." }, { status: 400 });
  }

  const parsed = profilePatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Doğrulama hatası" }, { status: 422 });
  }

  const db = getDb();
  const d = parsed.data;

  db.prepare(
    `
    UPDATE users
    SET
      name = COALESCE(?, name),
      avatar_url = COALESCE(?, avatar_url),
      target_level = COALESCE(?, target_level),
      target_language = COALESCE(?, target_language),
      three_month_goal = COALESCE(?, three_month_goal)
    WHERE id = ?
  `
  ).run(
    d.name?.trim() ?? null,
    d.avatarUrl ?? null,
    d.targetLevel ?? null,
    d.targetLanguage?.trim() ?? null,
    d.threeMonthGoal?.trim() ?? null,
    user.id
  );

  logActivity({
    user,
    eventType: "PROFILE_UPDATED",
    details: `Profil ayarları güncellendi (Hedef: ${d.targetLevel || user.targetLevel})`,
  });

  return NextResponse.json({ ok: true });
}
