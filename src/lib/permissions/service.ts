import { createAdminClient } from "@/lib/supabase/admin";
import { ForbiddenError } from "@/lib/auth/rbac";
import type { ScopeContext } from "@/lib/auth/scope";
import type { Json } from "@/types/database.types";
import {
  DEFAULT_TEACHER_PERMISSIONS,
  normalizePermissions,
  type TeacherPermissions,
} from "@/lib/permissions/types";
import type { AssignPermissionProfileInput } from "@/lib/permissions/validation";

export interface TeacherPermissionContext {
  profileId: string | null;
  profileName: string | null;
  isTemplate: boolean;
  permissions: TeacherPermissions;
}

export interface PermissionProfileRecord {
  id: string;
  name: string;
  is_template: boolean;
  permissions: TeacherPermissions;
  created_at: string;
  updated_at: string;
}

/**
 * Öğretmenin atanmış izin profilini döndürür; profil yoksa Standard varsayılır.
 */
export async function getTeacherPermissionContext(
  userId: string
): Promise<TeacherPermissionContext> {
  const admin = createAdminClient() as any;

  const fallback: TeacherPermissionContext = {
    profileId: null,
    profileName: "Standard",
    isTemplate: true,
    permissions: { ...DEFAULT_TEACHER_PERMISSIONS },
  };

  const { data: teacher } = await admin
    .from("teacher_profiles")
    .select("permission_profile_id")
    .eq("user_id", userId)
    .maybeSingle();

  if (!teacher?.permission_profile_id) {
    return fallback;
  }

  const { data: profile } = await admin
    .from("teacher_permission_profiles")
    .select("id, name, is_template, permissions")
    .eq("id", teacher.permission_profile_id)
    .maybeSingle();

  if (!profile) {
    return fallback;
  }

  return {
    profileId: profile.id,
    profileName: profile.name,
    isTemplate: Boolean(profile.is_template),
    permissions: normalizePermissions(profile.permissions),
  };
}

/**
 * Aktörün etkin izinleri. SUPER_ADMIN ve öğretmen olmayanlar için `null`
 * (kısıt uygulanmaz) döner.
 */
export async function getActorPermissions(
  actor: ScopeContext
): Promise<TeacherPermissions | null> {
  if (actor.roles.includes("SUPER_ADMIN") || !actor.roles.includes("TEACHER")) {
    return null;
  }
  const context = await getTeacherPermissionContext(actor.userId);
  return context.permissions;
}

/**
 * Boolean izin anahtarını zorunlu kılar; kapalıysa ForbiddenError fırlatır.
 */
export async function assertTeacherPermission(
  actor: ScopeContext,
  key: keyof TeacherPermissions,
  message?: string
): Promise<void> {
  const permissions = await getActorPermissions(actor);
  if (!permissions) return;

  const value = permissions[key];
  if (typeof value === "boolean" && !value) {
    throw new ForbiddenError(message || "Bu işlem izin profilinizde kapalıdır.");
  }
}

/**
 * Özel grup üye kotası; sınırsızsa `null` döner.
 */
export async function getGroupSizeLimit(actor: ScopeContext): Promise<number | null> {
  const permissions = await getActorPermissions(actor);
  return permissions ? permissions.max_group_size : null;
}

export async function listPermissionProfiles(): Promise<PermissionProfileRecord[]> {
  const admin = createAdminClient() as any;
  const { data, error } = await admin
    .from("teacher_permission_profiles")
    .select("id, name, is_template, permissions, created_at, updated_at")
    .order("is_template", { ascending: false })
    .order("name", { ascending: true });

  if (error) {
    throw new Error(`İzin profilleri listelenemedi: ${error.message}`);
  }

  return (data || []).map(
    (row: {
      id: string;
      name: string;
      is_template: boolean;
      permissions: Json;
      created_at: string;
      updated_at: string;
    }) => ({
      id: row.id,
      name: row.name,
      is_template: Boolean(row.is_template),
      permissions: normalizePermissions(row.permissions),
      created_at: row.created_at,
      updated_at: row.updated_at,
    })
  );
}

/**
 * Öğretmene şablon veya özel izin profili atar (SUPER_ADMIN).
 */
export async function assignPermissionProfile(
  teacherUserId: string,
  input: AssignPermissionProfileInput
): Promise<TeacherPermissionContext> {
  const admin = createAdminClient() as any;

  const { data: target } = await admin
    .from("user_roles")
    .select("role")
    .eq("user_id", teacherUserId)
    .eq("role", "TEACHER")
    .maybeSingle();

  if (!target) {
    throw new Error("Bu kullanıcı öğretmen rolüne sahip değil.");
  }

  let profileId: string | null = input.profileId ?? null;

  if (input.customPermissions) {
    const permissions = normalizePermissions(input.customPermissions as Json);
    const { data: custom, error } = await admin
      .from("teacher_permission_profiles")
      .insert({
        name: `custom-${teacherUserId.slice(0, 8)}-${Date.now()}`,
        is_template: false,
        permissions,
      })
      .select("id")
      .single();

    if (error || !custom) {
      throw new Error(`Özel izin profili oluşturulamadı: ${error?.message ?? "bilinmeyen hata"}`);
    }
    profileId = custom.id;
  } else if (input.templateName) {
    const { data: template, error } = await admin
      .from("teacher_permission_profiles")
      .select("id")
      .eq("name", input.templateName)
      .eq("is_template", true)
      .maybeSingle();

    if (error) {
      throw new Error(`Şablon getirilemedi: ${error.message}`);
    }
    if (!template) {
      throw new Error("Şablon bulunamadı.");
    }
    profileId = template.id;
  }

  if (!profileId) {
    throw new Error("Atanacak izin profili belirlenemedi.");
  }

  const { data: profile } = await admin
    .from("teacher_permission_profiles")
    .select("id")
    .eq("id", profileId)
    .maybeSingle();

  if (!profile) {
    throw new Error("İzin profili bulunamadı.");
  }

  const { error: assignError } = await admin
    .from("teacher_profiles")
    .upsert(
      { user_id: teacherUserId, permission_profile_id: profileId },
      { onConflict: "user_id" }
    );

  if (assignError) {
    throw new Error(`İzin profili atanamadı: ${assignError.message}`);
  }

  return getTeacherPermissionContext(teacherUserId);
}
