import { createAdminClient } from "@/lib/supabase/admin";
import type { UserRole } from "@/types/database.types";

export const ROLES: Record<UserRole, UserRole> = {
  STUDENT: "STUDENT",
  TEACHER: "TEACHER",
  SUPER_ADMIN: "SUPER_ADMIN",
} as const;

export class ForbiddenError extends Error {
  constructor(message = "Bu işlem için yetkiniz bulunmamaktadır.") {
    super(message);
    this.name = "ForbiddenError";
  }
}

/**
 * Checks if a user has a specific role
 */
export function hasRole(userRoles: UserRole[], targetRole: UserRole): boolean {
  return userRoles.includes(targetRole);
}

/**
 * Checks if a user has at least one of the specified roles
 */
export function hasAnyRole(userRoles: UserRole[], targetRoles: UserRole[]): boolean {
  return targetRoles.some((role) => userRoles.includes(role));
}

/**
 * Throws ForbiddenError if user lacks target role
 */
export function requireRole(userRoles: UserRole[], targetRole: UserRole): void {
  if (!hasRole(userRoles, targetRole)) {
    throw new ForbiddenError(`Gereken rol: ${targetRole}`);
  }
}

/**
 * Fetches all roles assigned to a user
 */
export async function getUserRoles(userId: string): Promise<UserRole[]> {
  const admin = createAdminClient() as any;
  const { data, error } = await admin
    .from("user_roles")
    .select("role")
    .eq("user_id", userId);

  if (error || !data) {
    return [];
  }

  return data.map((r: { role: string }) => r.role as UserRole);
}

/**
 * Assigns a role to a user (Admin only)
 */
export async function assignRoleToUser(userId: string, role: UserRole): Promise<void> {
  const admin = createAdminClient() as any;
  const { error } = await admin.from("user_roles").upsert(
    {
      user_id: userId,
      role,
    },
    { onConflict: "user_id,role" }
  );

  if (error) {
    throw new Error(`Rol atanamadı: ${error.message}`);
  }

  // If role is TEACHER, ensure teacher_profiles row exists
  if (role === "TEACHER") {
    await admin
      .from("teacher_profiles")
      .upsert({ user_id: userId }, { onConflict: "user_id" });
  }

  // If role is STUDENT, ensure student_profiles row exists
  if (role === "STUDENT") {
    await admin
      .from("student_profiles")
      .upsert({ user_id: userId, current_level: "A1", target_level: "B1" }, { onConflict: "user_id" });
  }
}

/**
 * Removes a role from a user (Admin only)
 */
export async function removeRoleFromUser(userId: string, role: UserRole): Promise<void> {
  const admin = createAdminClient() as any;

  // Prevent removing last remaining role or locking out super admin without check
  const currentRoles = await getUserRoles(userId);
  if (currentRoles.length <= 1) {
    throw new Error("Kullanıcının tek kalan rolü silinemez.");
  }

  const { error } = await admin
    .from("user_roles")
    .delete()
    .eq("user_id", userId)
    .eq("role", role);

  if (error) {
    throw new Error(`Rol silinemedi: ${error.message}`);
  }
}
