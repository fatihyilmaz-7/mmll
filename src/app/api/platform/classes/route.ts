import { NextResponse, type NextRequest } from "next/server";
import crypto from "node:crypto";
import { z } from "zod";
import { getDb } from "@/lib/db/sqlite";
import { getSessionUser, isStaff, isSuperAdmin, logActivity } from "@/lib/auth/local-auth";

const classActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("create_class"),
    name: z.string().min(2).max(100),
    level: z.enum(["A1", "A2", "B1", "B2", "C1", "C2"]).default("B1"),
    description: z.string().max(400).optional().default(""),
    studentIds: z.array(z.string()).default([]),
  }),
  z.object({
    action: z.literal("toggle_student"),
    classId: z.string().min(1),
    studentId: z.string().min(1),
    enroll: z.boolean(),
  }),
  z.object({
    action: z.literal("create_group"),
    name: z.string().min(2).max(100),
    memberIds: z.array(z.string()).default([]),
  }),
]);

export async function POST(req: NextRequest) {
  const user = getSessionUser();
  if (!user) return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  if (!isStaff(user)) {
    return NextResponse.json({ error: "Sınıf ve grup yönetimi öğretmen ve yöneticilere aittir." }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz JSON." }, { status: 400 });
  }

  const parsed = classActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Doğrulama hatası", details: parsed.error.flatten() }, { status: 422 });
  }

  const db = getDb();
  const now = new Date().toISOString();
  const d = parsed.data;

  if (d.action === "create_class") {
    const id = `cls-${crypto.randomUUID().slice(0, 8)}`;
    db.prepare(
      "INSERT INTO classes (id, name, level, description, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?)"
    ).run(id, d.name.trim(), d.level, d.description.trim(), user.id, now);
    db.prepare("INSERT OR IGNORE INTO class_teachers (class_id, teacher_id) VALUES (?, ?)").run(id, user.id);

    const insertStudent = db.prepare(
      "INSERT OR IGNORE INTO class_students (class_id, student_id, joined_at) VALUES (?, ?, ?)"
    );
    for (const sId of d.studentIds) insertStudent.run(id, sId, now);

    logActivity({
      user,
      eventType: "CLASS_CREATED",
      details: `Yeni sınıf oluşturuldu: ${d.name} (${d.level})`,
    });
    return NextResponse.json({ ok: true, id }, { status: 201 });
  }

  if (d.action === "toggle_student") {
    // Scope check: only class teacher or SuperAdmin can modify roster
    if (!isSuperAdmin(user)) {
      const owns = db
        .prepare("SELECT 1 FROM class_teachers WHERE class_id = ? AND teacher_id = ?")
        .get(d.classId, user.id);
      if (!owns) {
        return NextResponse.json({ error: "Yalnızca kendi sınıflarınızı düzenleyebilirsiniz." }, { status: 403 });
      }
    }

    if (d.enroll) {
      db.prepare("INSERT OR IGNORE INTO class_students (class_id, student_id, joined_at) VALUES (?, ?, ?)").run(
        d.classId,
        d.studentId,
        now
      );
    } else {
      db.prepare("DELETE FROM class_students WHERE class_id = ? AND student_id = ?").run(d.classId, d.studentId);
    }

    logActivity({
      user,
      eventType: d.enroll ? "CLASS_STUDENT_ADDED" : "CLASS_STUDENT_REMOVED",
      details: `Sınıf (${d.classId}) öğrenci değişikliği: ${d.studentId}`,
    });
    return NextResponse.json({ ok: true });
  }

  if (d.action === "create_group") {
    const id = `grp-${crypto.randomUUID().slice(0, 8)}`;
    db.prepare("INSERT INTO custom_groups (id, name, created_by, created_at) VALUES (?, ?, ?, ?)").run(
      id,
      d.name.trim(),
      user.id,
      now
    );
    const ins = db.prepare("INSERT OR IGNORE INTO custom_group_members (group_id, user_id) VALUES (?, ?)");
    for (const mId of d.memberIds) ins.run(id, mId);

    logActivity({
      user,
      eventType: "GROUP_CREATED",
      details: `Özel grup oluşturuldu: ${d.name} (${d.memberIds.length} üye)`,
    });
    return NextResponse.json({ ok: true, id }, { status: 201 });
  }

  return NextResponse.json({ error: "Geçersiz işlem." }, { status: 400 });
}
