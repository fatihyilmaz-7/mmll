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
  getSessionPlatformUser,
  isStaff,
  logPlatformActivity,
} from "@/lib/supabase/platform-db";

const CEFR_ENUM = z.enum(["A1", "A2", "B1", "B2", "C1", "C2"]);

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
    targetLevel: z.number().int().min(1).max(10).optional(),
    note: z.string().max(240).optional().default(""),
  }),
  z.object({
    action: z.literal("set_rank_level"),
    targetUserId: z.string().min(1),
    rankLevel: z.number().int().min(1).max(10),
    exactXp: z.number().int().min(0).max(5_000_000).optional(),
    note: z.string().max(240).optional().default(""),
  }),
  z.object({
    action: z.literal("set_cefr_level"),
    targetUserId: z.string().min(1),
    currentLevel: CEFR_ENUM,
    targetLevel: CEFR_ENUM.optional(),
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
      { error: "Seviye ve XP belirleme yetkisi yalnızca Öğretmen ve SuperAdmin hesaplarına aittir." },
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

  const [{ data: targetRow }, { data: roleRows }] = await Promise.all([
    db
      .from("users")
      .select("id, display_name, email, xp_points, current_level, target_level")
      .eq("id", d.targetUserId)
      .maybeSingle(),
    db.from("user_roles").select("role").eq("user_id", d.targetUserId),
  ]);

  if (!targetRow) {
    return NextResponse.json({ error: "Kullanıcı bulunamadı." }, { status: 404 });
  }

  const targetName = String(targetRow.display_name || targetRow.email || "Öğrenci");
  const targetRoles = (roleRows || []).map((r: { role: string }) => String(r.role));

  // Handle CEFR proficiency level assignment by SuperAdmin or Teacher
  if (d.action === "set_cefr_level") {
    const updates: Record<string, unknown> = {
      current_level: d.currentLevel,
      updated_at: new Date().toISOString(),
    };
    if (d.targetLevel) {
      updates.target_level = d.targetLevel;
    }

    const { error: cefrErr } = await db
      .from("users")
      .update(updates)
      .eq("id", d.targetUserId);

    if (cefrErr) {
      return NextResponse.json({ error: cefrErr.message }, { status: 400 });
    }

    const reasonSuffix = d.note.trim() ? ` (${d.note.trim()})` : "";
    await Promise.all([
      db.from("notifications").insert({
        user_id: d.targetUserId,
        type: "system",
        payload: {
          title: `Dil Seviyeniz Güncellendi: ${d.currentLevel}`,
          body: `${actor.name} tarafından mevcut CEFR seviyeniz ${d.currentLevel}${
            d.targetLevel ? ` (Hedef: ${d.targetLevel})` : ""
          } olarak belirlendi${reasonSuffix}.`,
        },
      }),
      logPlatformActivity({
        user: actor,
        eventType: "STAFF_CEFR_UPDATED",
        details: `${targetName} dil seviyesi ${d.currentLevel}${
          d.targetLevel ? ` -> ${d.targetLevel}` : ""
        } olarak belirlendi${reasonSuffix}`,
      }),
    ]);

    return NextResponse.json({
      ok: true,
      targetUserId: d.targetUserId,
      targetName,
      currentLevel: d.currentLevel,
      targetLevel: d.targetLevel || String(targetRow.target_level || "B1"),
    });
  }

  if (isExemptFromStudentRank(targetRoles)) {
    return NextResponse.json(
      { error: "Öğretmen ve SuperAdmin hesaplarında öğrenci rütbe seviyesi bulunmaz." },
      { status: 400 }
    );
  }

  const currentXp = Math.max(0, Number(targetRow.xp_points || 0));
  const beforeRank = getRankProgress(currentXp).current;

  let newXp = currentXp;
  let grantedXp = 0;

  if (d.action === "award_xp") {
    grantedXp = d.amount;
    newXp = currentXp + grantedXp;
  } else if (d.action === "set_rank_level") {
    const chosenTier = RANK_TIERS.find((t) => t.level === d.rankLevel);
    if (!chosenTier) {
      return NextResponse.json({ error: "Geçersiz rütbe seviyesi." }, { status: 400 });
    }
    newXp = typeof d.exactXp === "number" ? d.exactXp : chosenTier.minXp;
    grantedXp = newXp - currentXp;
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

    newXp = chosenTier.minXp;
    grantedXp = newXp - currentXp;
  }

  const { error: updateErr } = await db
    .from("users")
    .update({ xp_points: newXp, updated_at: new Date().toISOString() })
    .eq("id", d.targetUserId);

  if (updateErr) {
    return NextResponse.json({ error: updateErr.message }, { status: 400 });
  }

  const afterRank = getRankProgress(newXp).current;
  const leveledUp = afterRank.level > beforeRank.level;
  const reasonSuffix = d.note.trim() ? ` (${d.note.trim()})` : "";
  const deltaText =
    grantedXp >= 0 ? `+${formatXp(grantedXp)} XP` : `${formatXp(Math.abs(grantedXp))} XP düşüldü`;

  await Promise.all([
    db.from("notifications").insert({
      user_id: d.targetUserId,
      type: "system",
      payload: {
        title: leveledUp
          ? `Seviye Atladın! Yeni Rütbe: ${afterRank.level}. ${afterRank.name}`
          : `Rütbe & Puan Güncellendi: ${afterRank.level}. ${afterRank.name}`,
        body: `${actor.name} tarafından rütbe puanınız güncellendi (${deltaText})${reasonSuffix}. Toplam XP: ${formatXp(newXp)}.`,
      },
    }),
    logPlatformActivity({
      user: actor,
      eventType:
        d.action === "level_up" || d.action === "set_rank_level"
          ? "STAFF_LEVEL_SET"
          : "STAFF_XP_GRANTED",
      details: `${targetName} rütbe/XP güncellendi (${deltaText}, ${beforeRank.name} -> ${afterRank.name}, Toplam: ${formatXp(newXp)} XP)${reasonSuffix}`,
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
