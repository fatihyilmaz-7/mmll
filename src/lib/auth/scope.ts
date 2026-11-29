import { createAdminClient } from "@/lib/supabase/admin";
import type { UserRole } from "@/types/database.types";
import { ForbiddenError } from "@/lib/auth/rbac";

export interface ScopeContext {
  userId: string;
  roles: UserRole[];
}

/**
 * Checks if an actor can access a specific student's data.
 * - SUPER_ADMIN: Unrestricted access across all students.
 * - STUDENT: Only access to their own data.
 * - TEACHER: Strictly scoped to students in their classes, groups, or live events.
 */
export async function canAccessStudent(
  actor: ScopeContext,
  targetStudentId: string
): Promise<boolean> {
  // 1. Super Admin has unrestricted scope
  if (actor.roles.includes("SUPER_ADMIN")) {
    return true;
  }

  // 2. Self access (Student viewing own records)
  if (actor.userId === targetStudentId) {
    return true;
  }

  // 3. Teacher scope calculation
  if (actor.roles.includes("TEACHER")) {
    const admin = createAdminClient() as any;
    const { data } = await admin
      .from("teacher_students")
      .select("student_id")
      .eq("teacher_id", actor.userId)
      .eq("student_id", targetStudentId)
      .maybeSingle();

    return !!data;
  }

  return false;
}

/**
 * Asserts student access or throws ForbiddenError
 */
export async function assertCanAccessStudent(
  actor: ScopeContext,
  targetStudentId: string
): Promise<void> {
  const allowed = await canAccessStudent(actor, targetStudentId);
  if (!allowed) {
    throw new ForbiddenError("Bu öğrencinin verilerine erişim yetkiniz bulunmamaktadır (Scope dışı).");
  }
}

/**
 * Checks if an actor can access a specific class.
 * - SUPER_ADMIN: Can access all classes.
 * - TEACHER: Can access classes where they are assigned as teacher.
 * - STUDENT: Can access classes where they are actively enrolled.
 */
export async function canAccessClass(
  actor: ScopeContext,
  classId: string
): Promise<boolean> {
  if (actor.roles.includes("SUPER_ADMIN")) {
    return true;
  }

  const admin = createAdminClient() as any;

  if (actor.roles.includes("TEACHER")) {
    const { data } = await admin
      .from("class_teachers")
      .select("class_id")
      .eq("class_id", classId)
      .eq("teacher_id", actor.userId)
      .maybeSingle();

    if (data) return true;

    // Sınıfı oluşturan öğretmen, ilişki kaydı henüz yoksa da erişebilir.
    const { data: owned } = await admin
      .from("classes")
      .select("id")
      .eq("id", classId)
      .eq("created_by", actor.userId)
      .maybeSingle();

    if (owned) return true;
  }

  if (actor.roles.includes("STUDENT")) {
    const { data } = await admin
      .from("class_students")
      .select("class_id")
      .eq("class_id", classId)
      .eq("student_id", actor.userId)
      .is("left_at", null)
      .maybeSingle();

    if (data) return true;
  }

  return false;
}

/**
 * Asserts class access or throws ForbiddenError
 */
export async function assertCanAccessClass(
  actor: ScopeContext,
  classId: string
): Promise<void> {
  const allowed = await canAccessClass(actor, classId);
  if (!allowed) {
    throw new ForbiddenError("Bu sınıfa erişim yetkiniz bulunmamaktadır.");
  }
}

/**
 * Returns list of all student IDs accessible by a teacher or admin.
 */
export async function getAccessibleStudentIds(actor: ScopeContext): Promise<string[]> {
  const admin = createAdminClient() as any;

  if (actor.roles.includes("SUPER_ADMIN")) {
    const { data } = await admin
      .from("user_roles")
      .select("user_id")
      .eq("role", "STUDENT");

    return (data || []).map((r: { user_id: string }) => r.user_id);
  }

  if (actor.roles.includes("TEACHER")) {
    const { data } = await admin
      .from("teacher_students")
      .select("student_id")
      .eq("teacher_id", actor.userId);

    return (data || []).map((r: { student_id: string }) => r.student_id);
  }

  // Student can only access themselves
  return [actor.userId];
}
