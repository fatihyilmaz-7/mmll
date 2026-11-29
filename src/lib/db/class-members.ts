import { createAdminClient } from "@/lib/supabase/admin";
import { ForbiddenError } from "@/lib/auth/rbac";
import type { ScopeContext } from "@/lib/auth/scope";
import type { UserRole } from "@/types/database.types";
import { ClassNotFoundError } from "@/lib/db/classes";
import type { AddClassMemberInput } from "@/lib/classes/validation";

export interface ClassMemberResult {
  userId: string;
  displayName: string;
  email: string;
  role: "TEACHER" | "STUDENT";
}

interface ClassRow {
  id: string;
  created_by: string | null;
}

async function getClassOrThrow(classId: string): Promise<ClassRow> {
  const admin = createAdminClient() as any;
  const { data, error } = await admin
    .from("classes")
    .select("id, created_by")
    .eq("id", classId)
    .maybeSingle();

  if (error) {
    throw new Error(`Sınıf getirilemedi: ${error.message}`);
  }
  if (!data) {
    throw new ClassNotFoundError();
  }
  return data as ClassRow;
}

async function assertCanManageMembers(actor: ScopeContext, classId: string): Promise<ClassRow> {
  const cls = await getClassOrThrow(classId);
  if (!actor.roles.includes("SUPER_ADMIN") && cls.created_by !== actor.userId) {
    throw new ForbiddenError("Sınıf üyelerini yalnızca sınıf sahibi veya yönetici yönetebilir.");
  }
  return cls;
}

async function resolveTargetUser(input: AddClassMemberInput) {
  const admin = createAdminClient() as any;

  let query = admin
    .from("users")
    .select("id, email, display_name, status")
    .is("deleted_at", null);

  if (input.userId) {
    query = query.eq("id", input.userId);
  } else {
    query = query.ilike("email", input.email as string);
  }

  const { data, error } = await query.maybeSingle();
  if (error) {
    throw new Error(`Kullanıcı getirilemedi: ${error.message}`);
  }
  if (!data) {
    throw new ClassNotFoundError("Kullanıcı bulunamadı.");
  }
  if (data.status !== "active") {
    throw new Error("Yalnızca aktif kullanıcılar sınıfa eklenebilir.");
  }
  return data as { id: string; email: string; display_name: string; status: string };
}

async function assertUserHasRole(userId: string, role: UserRole): Promise<void> {
  const admin = createAdminClient() as any;
  const { data } = await admin
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .eq("role", role)
    .maybeSingle();

  if (!data) {
    throw new Error(
      role === "STUDENT"
        ? "Bu kullanıcı öğrenci rolüne sahip değil."
        : "Bu kullanıcı öğretmen rolüne sahip değil."
    );
  }
}

/**
 * Sınıfa öğretmen veya öğrenci ekler.
 * - Öğrenci: `class_students` (left_at = NULL ile yeniden aktifleştirme)
 * - Öğretmen: `class_teachers` (yalnızca SUPER_ADMIN)
 */
export async function addClassMember(
  actor: ScopeContext,
  classId: string,
  input: AddClassMemberInput
): Promise<ClassMemberResult> {
  await assertCanManageMembers(actor, classId);

  if (input.role === "TEACHER" && !actor.roles.includes("SUPER_ADMIN")) {
    throw new ForbiddenError("Sınıfa öğretmen ekleme yalnızca yöneticilere açıktır.");
  }

  const target = await resolveTargetUser(input);
  await assertUserHasRole(target.id, input.role);

  const admin = createAdminClient() as any;

  if (input.role === "STUDENT") {
    const { error } = await admin.from("class_students").upsert(
      {
        class_id: classId,
        student_id: target.id,
        left_at: null,
      },
      { onConflict: "class_id,student_id" }
    );

    if (error) {
      throw new Error(`Öğrenci sınıfa eklenemedi: ${error.message}`);
    }
  } else {
    const { error } = await admin.from("class_teachers").upsert(
      {
        class_id: classId,
        teacher_id: target.id,
      },
      { onConflict: "class_id,teacher_id", ignoreDuplicates: true }
    );

    if (error) {
      throw new Error(`Öğretmen sınıfa eklenemedi: ${error.message}`);
    }
  }

  return {
    userId: target.id,
    displayName: target.display_name,
    email: target.email,
    role: input.role,
  };
}

/**
 * Sınıftan üye çıkarır.
 * - Öğrenci: soft leave (`left_at` doldurulur)
 * - Öğretmen: kayıt silinir
 * - Öğrenci kendi kaydını bırakabilir; diğer durumlar sınıf sahibi/yönetici gerektirir.
 */
export async function removeClassMember(
  actor: ScopeContext,
  classId: string,
  targetUserId: string
): Promise<{ role: "TEACHER" | "STUDENT"; removed: boolean }> {
  const admin = createAdminClient() as any;

  await getClassOrThrow(classId);

  const isSelf = actor.userId === targetUserId;
  const isSuperAdmin = actor.roles.includes("SUPER_ADMIN");

  const { data: teacherLink } = await admin
    .from("class_teachers")
    .select("teacher_id")
    .eq("class_id", classId)
    .eq("teacher_id", targetUserId)
    .maybeSingle();

  const { data: studentLink } = await admin
    .from("class_students")
    .select("student_id, left_at")
    .eq("class_id", classId)
    .eq("student_id", targetUserId)
    .maybeSingle();

  if (!teacherLink && !studentLink) {
    throw new ClassNotFoundError("Kullanıcı bu sınıfın üyesi değil.");
  }

  // Öğrenci yalnızca kendi üyeliğini bırakabilir.
  if (studentLink && isSelf) {
    if (studentLink.left_at) {
      return { role: "STUDENT", removed: false };
    }
    const { error } = await admin
      .from("class_students")
      .update({ left_at: new Date().toISOString() })
      .eq("class_id", classId)
      .eq("student_id", targetUserId);

    if (error) {
      throw new Error(`Sınıftan ayrılma başarısız: ${error.message}`);
    }
    return { role: "STUDENT", removed: true };
  }

  await assertCanManageMembers(actor, classId);

  if (teacherLink) {
    // Sınıf sahibi kendini (veya başka sahibi) çıkaramaz; sadece süper admin.
    const cls = await getClassOrThrow(classId);
    if (cls.created_by === targetUserId && !isSuperAdmin) {
      throw new ForbiddenError("Sınıf sahibi sınıftan çıkarılamaz.");
    }

    const { error } = await admin
      .from("class_teachers")
      .delete()
      .eq("class_id", classId)
      .eq("teacher_id", targetUserId);

    if (error) {
      throw new Error(`Öğretmen sınıftan çıkarılamadı: ${error.message}`);
    }
    return { role: "TEACHER", removed: true };
  }

  const { error } = await admin
    .from("class_students")
    .update({ left_at: new Date().toISOString() })
    .eq("class_id", classId)
    .eq("student_id", targetUserId)
    .is("left_at", null);

  if (error) {
    throw new Error(`Öğrenci sınıftan çıkarılamadı: ${error.message}`);
  }

  return { role: "STUDENT", removed: true };
}
