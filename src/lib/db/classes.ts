import { createAdminClient } from "@/lib/supabase/admin";
import { canAccessClass, type ScopeContext } from "@/lib/auth/scope";
import { ForbiddenError } from "@/lib/auth/rbac";
import type { ClassLevel, ClassStatus } from "@/types/database.types";
import type { CreateClassInput, ListClassesQuery, UpdateClassInput } from "@/lib/classes/validation";

export class ClassNotFoundError extends Error {
  constructor(message = "Sınıf bulunamadı.") {
    super(message);
    this.name = "ClassNotFoundError";
  }
}

export interface ClassMember {
  id: string;
  display_name: string;
  email: string;
  joined_at?: string | null;
}

export interface ClassSummary {
  id: string;
  name: string;
  level: ClassLevel;
  description: string | null;
  created_by: string | null;
  status: ClassStatus;
  created_at: string;
  updated_at: string;
  teacher_count: number;
  student_count: number;
}

export interface ClassDetail extends ClassSummary {
  teachers: ClassMember[];
  students: ClassMember[];
}

interface ClassRow {
  id: string;
  name: string;
  level: ClassLevel;
  description: string | null;
  created_by: string | null;
  status: ClassStatus;
  created_at: string;
  updated_at: string;
}

const CLASS_COLUMNS =
  "id, name, level, description, created_by, status, created_at, updated_at";

/**
 * Aktörün görebileceği sınıf ID'lerini çözer.
 * `null` dönerse kapsam sınırsızdır (SUPER_ADMIN).
 */
async function resolveScopedClassIds(actor: ScopeContext): Promise<string[] | null> {
  if (actor.roles.includes("SUPER_ADMIN")) {
    return null;
  }

  const admin = createAdminClient() as any;
  const ids = new Set<string>();

  if (actor.roles.includes("TEACHER")) {
    const [{ data: taught }, { data: owned }] = await Promise.all([
      admin.from("class_teachers").select("class_id").eq("teacher_id", actor.userId),
      admin.from("classes").select("id").eq("created_by", actor.userId),
    ]);
    (taught || []).forEach((row: { class_id: string }) => ids.add(row.class_id));
    (owned || []).forEach((row: { id: string }) => ids.add(row.id));
  }

  if (actor.roles.includes("STUDENT")) {
    const { data: enrolled } = await admin
      .from("class_students")
      .select("class_id")
      .eq("student_id", actor.userId)
      .is("left_at", null);
    (enrolled || []).forEach((row: { class_id: string }) => ids.add(row.class_id));
  }

  return Array.from(ids);
}

async function getMemberCounts(classIds: string[]): Promise<{
  teachers: Record<string, number>;
  students: Record<string, number>;
}> {
  const teachers: Record<string, number> = {};
  const students: Record<string, number> = {};

  if (classIds.length === 0) {
    return { teachers, students };
  }

  const admin = createAdminClient() as any;
  const [{ data: teacherRows }, { data: studentRows }] = await Promise.all([
    admin.from("class_teachers").select("class_id").in("class_id", classIds),
    admin
      .from("class_students")
      .select("class_id")
      .in("class_id", classIds)
      .is("left_at", null),
  ]);

  (teacherRows || []).forEach((row: { class_id: string }) => {
    teachers[row.class_id] = (teachers[row.class_id] || 0) + 1;
  });
  (studentRows || []).forEach((row: { class_id: string }) => {
    students[row.class_id] = (students[row.class_id] || 0) + 1;
  });

  return { teachers, students };
}

function toSummary(
  row: ClassRow,
  counts: { teachers: Record<string, number>; students: Record<string, number> }
): ClassSummary {
  return {
    ...row,
    teacher_count: counts.teachers[row.id] || 0,
    student_count: counts.students[row.id] || 0,
  };
}

/**
 * GET /api/classes — aktörün kapsamına göre sınıf listesi.
 */
export async function listClasses(
  actor: ScopeContext,
  filters: ListClassesQuery
): Promise<{ classes: ClassSummary[]; total: number }> {
  const admin = createAdminClient() as any;
  const scopedIds = await resolveScopedClassIds(actor);

  if (scopedIds && scopedIds.length === 0) {
    return { classes: [], total: 0 };
  }

  let query = admin
    .from("classes")
    .select(CLASS_COLUMNS, { count: "exact" })
    .order("created_at", { ascending: false })
    .range(filters.offset, filters.offset + filters.limit - 1);

  if (scopedIds) {
    query = query.in("id", scopedIds);
  }
  if (filters.status !== "all") {
    query = query.eq("status", filters.status);
  }
  if (filters.level) {
    query = query.eq("level", filters.level);
  }
  if (filters.q) {
    query = query.ilike("name", `%${filters.q}%`);
  }

  const { data, count, error } = await query;
  if (error) {
    throw new Error(`Sınıflar listelenemedi: ${error.message}`);
  }

  const rows = (data || []) as ClassRow[];
  const counts = await getMemberCounts(rows.map((row) => row.id));

  return {
    classes: rows.map((row) => toSummary(row, counts)),
    total: count ?? rows.length,
  };
}

/**
 * GET /api/classes/[id] — sınıf detayı + üyeler.
 */
export async function getClassDetail(
  actor: ScopeContext,
  classId: string
): Promise<ClassDetail> {
  const admin = createAdminClient() as any;

  const { data: row, error } = await admin
    .from("classes")
    .select(CLASS_COLUMNS)
    .eq("id", classId)
    .maybeSingle();

  if (error) {
    throw new Error(`Sınıf getirilemedi: ${error.message}`);
  }
  if (!row) {
    throw new ClassNotFoundError();
  }

  const allowed = await canAccessClass(actor, classId);
  if (!allowed) {
    throw new ForbiddenError("Bu sınıfa erişim yetkiniz bulunmamaktadır.");
  }

  const [{ data: teacherLinks }, { data: studentLinks }] = await Promise.all([
    admin.from("class_teachers").select("teacher_id, created_at").eq("class_id", classId),
    admin
      .from("class_students")
      .select("student_id, joined_at")
      .eq("class_id", classId)
      .is("left_at", null),
  ]);

  const teacherIds = (teacherLinks || []).map((l: { teacher_id: string }) => l.teacher_id);
  const studentIds = (studentLinks || []).map((l: { student_id: string }) => l.student_id);
  const allIds = [...teacherIds, ...studentIds];

  const { data: users } = allIds.length
    ? await admin.from("users").select("id, display_name, email").in("id", allIds)
    : { data: [] as { id: string; display_name: string; email: string }[] };

  const userMap = new Map<string, { display_name: string; email: string }>(
    (users || []).map((u: { id: string; display_name: string; email: string }) => [
      u.id,
      { display_name: u.display_name, email: u.email },
    ])
  );

  const teachers: ClassMember[] = (teacherLinks || []).map(
    (link: { teacher_id: string; created_at: string }) => ({
      id: link.teacher_id,
      display_name: userMap.get(link.teacher_id)?.display_name || "Bilinmeyen Öğretmen",
      email: userMap.get(link.teacher_id)?.email || "",
      joined_at: link.created_at,
    })
  );

  const students: ClassMember[] = (studentLinks || []).map(
    (link: { student_id: string; joined_at: string }) => ({
      id: link.student_id,
      display_name: userMap.get(link.student_id)?.display_name || "Bilinmeyen Öğrenci",
      email: userMap.get(link.student_id)?.email || "",
      joined_at: link.joined_at,
    })
  );

  return {
    ...toSummary(row as ClassRow, {
      teachers: teachers.length ? { [classId]: teachers.length } : {},
      students: students.length ? { [classId]: students.length } : {},
    }),
    teachers,
    students,
  };
}

/**
 * POST /api/classes — sınıf oluşturur ve oluşturanı öğretmen olarak bağlar.
 */
export async function createClass(
  actor: ScopeContext,
  input: CreateClassInput
): Promise<ClassSummary> {
  const admin = createAdminClient() as any;

  const { data: created, error } = await admin
    .from("classes")
    .insert({
      name: input.name,
      level: input.level,
      description: input.description ?? null,
      created_by: actor.userId,
      status: "active",
    })
    .select(CLASS_COLUMNS)
    .single();

  if (error || !created) {
    throw new Error(`Sınıf oluşturulamadı: ${error?.message ?? "bilinmeyen hata"}`);
  }

  // Oluşturan öğretmen otomatik olarak sınıfın öğretmeni olur (scope tutarlılığı).
  const { error: linkError } = await admin
    .from("class_teachers")
    .insert({ class_id: created.id, teacher_id: actor.userId });

  if (linkError) {
    await admin.from("classes").delete().eq("id", created.id);
    throw new Error(`Sınıf öğretmeni atanamadı: ${linkError.message}`);
  }

  return toSummary(created as ClassRow, {
    teachers: { [created.id]: 1 },
    students: {},
  });
}

/**
 * PATCH /api/classes/[id] — yalnızca sınıf sahibi veya SUPER_ADMIN.
 */
export async function updateClass(
  actor: ScopeContext,
  classId: string,
  input: UpdateClassInput
): Promise<ClassSummary> {
  const admin = createAdminClient() as any;

  const { data: existing, error: fetchError } = await admin
    .from("classes")
    .select(CLASS_COLUMNS)
    .eq("id", classId)
    .maybeSingle();

  if (fetchError) {
    throw new Error(`Sınıf getirilemedi: ${fetchError.message}`);
  }
  if (!existing) {
    throw new ClassNotFoundError();
  }

  const isSuperAdmin = actor.roles.includes("SUPER_ADMIN");
  if (!isSuperAdmin && existing.created_by !== actor.userId) {
    throw new ForbiddenError("Yalnızca sınıf sahibi veya yönetici güncelleyebilir.");
  }

  const updates: Record<string, unknown> = {};
  if (input.name !== undefined) updates.name = input.name;
  if (input.level !== undefined) updates.level = input.level;
  if (input.description !== undefined) updates.description = input.description;
  if (input.status !== undefined) updates.status = input.status;

  const { data: updated, error } = await admin
    .from("classes")
    .update(updates)
    .eq("id", classId)
    .select(CLASS_COLUMNS)
    .single();

  if (error || !updated) {
    throw new Error(`Sınıf güncellenemedi: ${error?.message ?? "bilinmeyen hata"}`);
  }

  const counts = await getMemberCounts([classId]);
  return toSummary(updated as ClassRow, counts);
}

/**
 * DELETE /api/classes/[id] — yalnızca SUPER_ADMIN (öğretmenler arşivler).
 */
export async function deleteClass(actor: ScopeContext, classId: string): Promise<void> {
  if (!actor.roles.includes("SUPER_ADMIN")) {
    throw new ForbiddenError(
      "Sınıf silme yalnızca yöneticilere açıktır. Arşivlemek için status='archived' kullanın."
    );
  }

  const admin = createAdminClient() as any;
  const { data: existing, error: fetchError } = await admin
    .from("classes")
    .select("id")
    .eq("id", classId)
    .maybeSingle();

  if (fetchError) {
    throw new Error(`Sınıf getirilemedi: ${fetchError.message}`);
  }
  if (!existing) {
    throw new ClassNotFoundError();
  }

  const { error } = await admin.from("classes").delete().eq("id", classId);
  if (error) {
    throw new Error(`Sınıf silinemedi: ${error.message}`);
  }
}
