import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  getDbClient,
  getSessionPlatformUser,
  isStaff,
  isSuperAdmin,
  logPlatformActivity,
} from "@/lib/supabase/platform-db";

const classActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("create_class"),
    name: z.string().min(2).max(120),
    level: z.enum(["A1", "A2", "B1", "B2", "C1", "C2"]).default("B1"),
    description: z.string().max(500).optional().default(""),
    studentIds: z.array(z.string()).default([]),
  }),
  z.object({
    action: z.literal("delete_class"),
    classId: z.string().min(1),
  }),
  z.object({
    action: z.literal("toggle_student"),
    classId: z.string().min(1),
    studentId: z.string().min(1),
    enroll: z.boolean(),
  }),
  z.object({
    action: z.literal("create_group"),
    name: z.string().min(2).max(120),
    memberIds: z.array(z.string()).default([]),
  }),
  z.object({
    action: z.literal("delete_group"),
    groupId: z.string().min(1),
  }),
]);

export async function POST(req: NextRequest) {
  const user = await getSessionPlatformUser();
  if (!user) return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  if (!isStaff(user)) {
    return NextResponse.json(
      { error: "Sınıf ve grup yönetimi öğretmen ve yöneticilere aittir." },
      { status: 403 }
    );
  }

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz JSON." }, { status: 400 });
  }

  const parsed = classActionSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: "Doğrulama hatası." }, { status: 422 });
  }

  const db = getDbClient();
  const d = parsed.data;
  const now = new Date().toISOString();

  if (d.action === "create_class") {
    const { data: cls, error } = await db
      .from("classes")
      .insert({
        name: d.name.trim(),
        level: d.level,
        description: d.description.trim(),
        created_by: user.id,
        status: "active",
      })
      .select("id")
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    await db.from("class_teachers").upsert(
      { class_id: cls.id, teacher_id: user.id },
      { onConflict: "class_id,teacher_id" }
    );

    if (d.studentIds.length > 0) {
      await db.from("class_students").upsert(
        d.studentIds.map((sid) => ({
          class_id: cls.id,
          student_id: sid,
          joined_at: now,
        })),
        { onConflict: "class_id,student_id" }
      );
    }

    await logPlatformActivity({
      user,
      eventType: "CLASS_CREATED",
      details: `Yeni sınıf oluşturuldu: ${d.name} (${d.level})`,
    });
    return NextResponse.json({ ok: true, id: cls.id }, { status: 201 });
  }

  if (d.action === "delete_class") {
    const { data: cls } = await db
      .from("classes")
      .select("id, name, created_by")
      .eq("id", d.classId)
      .maybeSingle();
    if (!cls) return NextResponse.json({ error: "Sınıf bulunamadı." }, { status: 404 });

    if (!isSuperAdmin(user) && String(cls.created_by) !== user.id) {
      return NextResponse.json({ error: "Bu sınıfı silme yetkiniz yok." }, { status: 403 });
    }

    await db.from("classes").delete().eq("id", d.classId);
    await logPlatformActivity({
      user,
      eventType: "CLASS_DELETED",
      details: `Sınıf silindi: ${cls.name}`,
    });
    return NextResponse.json({ ok: true });
  }

  if (d.action === "toggle_student") {
    if (!isSuperAdmin(user)) {
      const { data: owns } = await db
        .from("class_teachers")
        .select("class_id")
        .eq("class_id", d.classId)
        .eq("teacher_id", user.id)
        .maybeSingle();
      if (!owns) {
        return NextResponse.json(
          { error: "Yalnızca kendi sınıflarınızı düzenleyebilirsiniz." },
          { status: 403 }
        );
      }
    }

    if (d.enroll) {
      await db.from("class_students").upsert(
        {
          class_id: d.classId,
          student_id: d.studentId,
          joined_at: now,
        },
        { onConflict: "class_id,student_id" }
      );
    } else {
      await db
        .from("class_students")
        .delete()
        .eq("class_id", d.classId)
        .eq("student_id", d.studentId);
    }

    await logPlatformActivity({
      user,
      eventType: d.enroll ? "CLASS_STUDENT_ADDED" : "CLASS_STUDENT_REMOVED",
      details: `Sınıf (${d.classId}) öğrenci değişikliği: ${d.studentId}`,
    });
    return NextResponse.json({ ok: true });
  }

  if (d.action === "create_group") {
    const { data: grp, error } = await db
      .from("custom_groups")
      .insert({
        name: d.name.trim(),
        created_by: user.id,
      })
      .select("id")
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    if (d.memberIds.length > 0) {
      await db.from("custom_group_members").upsert(
        d.memberIds.map((uid) => ({
          group_id: grp.id,
          user_id: uid,
        })),
        { onConflict: "group_id,user_id" }
      );
    }

    await logPlatformActivity({
      user,
      eventType: "GROUP_CREATED",
      details: `Özel grup oluşturuldu: ${d.name} (${d.memberIds.length} üye)`,
    });
    return NextResponse.json({ ok: true, id: grp.id }, { status: 201 });
  }

  if (d.action === "delete_group") {
    const { data: grp } = await db
      .from("custom_groups")
      .select("id, name, created_by")
      .eq("id", d.groupId)
      .maybeSingle();
    if (!grp) return NextResponse.json({ error: "Grup bulunamadı." }, { status: 404 });

    if (!isSuperAdmin(user) && String(grp.created_by) !== user.id) {
      return NextResponse.json({ error: "Bu grubu silme yetkiniz yok." }, { status: 403 });
    }

    await db.from("custom_groups").delete().eq("id", d.groupId);
    await logPlatformActivity({
      user,
      eventType: "GROUP_DELETED",
      details: `Özel grup silindi: ${grp.name}`,
    });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Geçersiz işlem." }, { status: 400 });
}
