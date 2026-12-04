import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  RANK_TIERS,
  formatXp,
  getRankProgress,
  isExemptFromStudentRank,
} from "@/lib/ranks";
import {
  getDbClient,
  getScopedStudentIds,
  getSessionPlatformUser,
  isStaff,
  isSuperAdmin,
  logPlatformActivity,
} from "@/lib/supabase/platform-db";

const xpActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("award_xp"),
    targetUserId: z.string().min(1),
    amount: z.number().int().min(1).max(1_000_000),
    note: z.string().max(240).optional().default(""),
  }),
  z.object({
    action: z.literal("level_up"),
    targetUserId: z.string().min(1),
    targetLevel: z.number().int().min(2).max(10).optional(),
    note: z.string().max(240).optional().default(""),
  }),
]);

export async function POST(req: NextRequest) {
  const actor = await getSessionPlatformUser();
  if (!actor) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }
  if (!isStaff(actor)) {
    return NextResponse.json(
      { error: "Ek puan veya seviye atlatma yetkisi yalnızca öğretmen ve yöneticilere aittir." },
      { status: 403 }
    );
  }

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz JSON." }, { status: 400 });
  }

  const parsed = xpActionSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Geçersiz XP veya seviye değeri." },
      { status: 422 }
    );
  }

  const d = parsed.data;
  const db = getDbClient();

  // Check teacher scope when actor is not SuperAdmin
  if (!isSuperAdmin(actor)) {
    const scopedIds = await getScopedStudentIds(actor);
    if (!scopedIds.includes(d.targetUserId)) {
      return NextResponse.json(
        { error: "Bu öğrenciye XP veya seviye atama yetkiniz bulunmuyor (kendi sınıf/grubunuzda olmalı)." },
        { status: 403 }
      );
    }
  }

  const [{ data: targetRow }, { data: roleRows }] = await Promise.all([
    db
      .from("users")
      .select("id, display_name, email, xp_points")
      .eq("id", d.targetUserId)
      .maybeSingle(),
    db.from("user_roles").select("role").eq("user_id", d.targetUserId),
  ]);

  if (!targetRow) {
    return NextResponse.json({ error: "Kullanıcı bulunamadı." }, { status: 404 });
  }

  const targetRoles = (roleRows || []).map((r: { role: string }) => String(r.role));
  if (isExemptFromStudentRank(targetRoles)) {
    return NextResponse.json(
      { error: "Öğretmen ve SuperAdmin hesaplarında öğrenci seviyesi bulunmaz." },
      { status: 400 }
    );
  }

  const targetName = String(targetRow.display_name || targetRow.email || "Öğrenci");
  const currentXp = Math.max(0, Number(targetRow.xp_points || 0));
  const beforeRank = getRankProgress(currentXp).current;

  let newXp = currentXp;
  let grantedXp = 0;

  if (d.action === "award_xp") {
    grantedXp = d.amount;
    newXp = currentXp + grantedXp;
  } else {
    const currentProgress = getRankProgress(currentXp);
    const chosenTier = d.targetLevel
      ? RANK_TIERS.find((t) => t.level === d.targetLevel)
      : currentProgress.next;

    if (!chosenTier) {
      return NextResponse.json(
        { error: `${targetName} zaten maksimum Efsane (10. seviye) rütbesindedir.` },
        { status: 400 }
      );
    }

    if (currentXp >= chosenTier.minXp) {
      return NextResponse.json(
        {
          error: `${targetName} zaten ${chosenTier.level}. seviye (${chosenTier.name}) puanına (${formatXp(chosenTier.minXp)} XP) ulaşmış durumda.`,
        },
        { status: 400 }
      );
    }

    newXp = chosenTier.minXp;
    grantedXp = newXp - currentXp;
  }

  const { error: updateErr } = await db
    .from("users")
    .update({ xp_points: newXp })
    .eq("id", d.targetUserId);

  if (updateErr) {
    return NextResponse.json({ error: updateErr.message }, { status: 400 });
  }

  const afterRank = getRankProgress(newXp).current;
  const leveledUp = afterRank.level > beforeRank.level;
  const reasonSuffix = d.note.trim() ? ` (${d.note.trim()})` : "";

  await Promise.all([
    db.from("notifications").insert({
      user_id: d.targetUserId,
      type: "system",
      payload: {
        title: leveledUp
          ? `Seviye Atladın! Yeni Rütbe: ${afterRank.level}. ${afterRank.name}`
          : `+${formatXp(grantedXp)} XP Kazandın!`,
        body: `${actor.name} tarafından hesabına +${formatXp(grantedXp)} XP eklendi${reasonSuffix}. Toplam XP: ${formatXp(newXp)}.`,
      },
    }),
    logPlatformActivity({
      user: actor,
      eventType: d.action === "level_up" ? "STAFF_LEVEL_UP" : "STAFF_XP_GRANTED",
      details: `${targetName} kullanıcısına +${formatXp(grantedXp)} XP verildi (${beforeRank.name} -> ${afterRank.name}, Toplam: ${formatXp(newXp)} XP)${reasonSuffix}`,
    }),
  ]);

  return NextResponse.json({
    ok: true,
    targetUserId: d.targetUserId,
    targetName,
    grantedXp,
    newXp,
    beforeLevel: beforeRank.level,
    afterLevel: afterRank.level,
    afterRankName: afterRank.name,
  });
}
