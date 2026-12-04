import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  getDbClient,
  getSessionPlatformUser,
  logPlatformActivity,
} from "@/lib/supabase/platform-db";

const profilePatchSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  avatarUrl: z
    .string()
    .max(600)
    .refine((v) => v.startsWith("https://"), "Avatar bağlantısı HTTPS olmalıdır.")
    .optional()
    .nullable(),
  targetLevel: z.enum(["A1", "A2", "B1", "B2", "C1", "C2"]).optional(),
  currentLevel: z.enum(["A1", "A2", "B1", "B2", "C1", "C2"]).optional(),
  targetLanguage: z.string().min(2).max(80).optional(),
  threeMonthGoal: z.string().max(500).optional(),
});

export async function PATCH(req: NextRequest) {
  const user = await getSessionPlatformUser();
  if (!user) return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz JSON." }, { status: 400 });
  }

  const parsed = profilePatchSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: "Doğrulama hatası." }, { status: 422 });
  }

  const d = parsed.data;
  const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (d.name !== undefined) updates.display_name = d.name.trim();
  if (d.avatarUrl !== undefined) updates.avatar_url = d.avatarUrl;
  if (d.targetLevel !== undefined) updates.target_level = d.targetLevel;
  if (d.currentLevel !== undefined) updates.current_level = d.currentLevel;
  if (d.targetLanguage !== undefined) updates.target_language = d.targetLanguage.trim();
  if (d.threeMonthGoal !== undefined) updates.three_month_goal = d.threeMonthGoal.trim();

  const db = getDbClient();
  const { error } = await db.from("users").update(updates).eq("id", user.id);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  await logPlatformActivity({
    user,
    eventType: "PROFILE_UPDATED",
    details: `Profil bilgileri güncellendi (Hedef: ${d.targetLevel || user.targetLevel})`,
  });

  return NextResponse.json({ ok: true });
}
