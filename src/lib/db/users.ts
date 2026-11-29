import { createAdminClient } from "@/lib/supabase/admin";
import type { UserRole, UserStatus } from "@/types/database.types";
import type { AdminUserDTO } from "@/lib/users/types";
import type { ListUsersQuery } from "@/lib/users/validation";

const USER_COLUMNS =
  "id, email, display_name, first_name, last_name, avatar_url, locale, status, email_verified_at, last_seen_at, created_at, updated_at, deleted_at";

type UserRow = Omit<AdminUserDTO, "roles">;

/**
 * SUPER_ADMIN kullanıcı listesi: rol/durum filtresi, isim-e-posta araması, sayfalama.
 * Silinmiş (soft delete) kullanıcılar listeye dahil edilmez.
 */
export async function listUsers(
  filters: ListUsersQuery
): Promise<{ users: AdminUserDTO[]; total: number }> {
  const admin = createAdminClient() as any;

  let roleFilteredIds: string[] | null = null;
  if (filters.role) {
    const { data: roleRows, error: roleError } = await admin
      .from("user_roles")
      .select("user_id")
      .eq("role", filters.role);

    if (roleError) {
      throw new Error(`Rol filtresi uygulanamadı: ${roleError.message}`);
    }

    const ids: string[] = (roleRows || []).map((row: { user_id: string }) => row.user_id);
    if (ids.length === 0) {
      return { users: [], total: 0 };
    }
    roleFilteredIds = ids;
  }

  let query = admin
    .from("users")
    .select(USER_COLUMNS, { count: "exact" })
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .range(filters.offset, filters.offset + filters.limit - 1);

  if (filters.status) {
    query = query.eq("status", filters.status);
  }
  if (roleFilteredIds) {
    query = query.in("id", roleFilteredIds);
  }
  if (filters.q) {
    query = query.or(`email.ilike.%${filters.q}%,display_name.ilike.%${filters.q}%`);
  }

  const { data, count, error } = await query;
  if (error) {
    throw new Error(`Kullanıcılar listelenemedi: ${error.message}`);
  }

  const rows = (data || []) as UserRow[];
  const ids = rows.map((row) => row.id);

  const roleMap = new Map<string, UserRole[]>();
  if (ids.length > 0) {
    const { data: roles } = await admin
      .from("user_roles")
      .select("user_id, role")
      .in("user_id", ids);

    (roles || []).forEach((row: { user_id: string; role: UserRole }) => {
      const current = roleMap.get(row.user_id) || [];
      current.push(row.role);
      roleMap.set(row.user_id, current);
    });
  }

  return {
    users: rows.map((row) => ({ ...row, roles: roleMap.get(row.id) || [] })),
    total: count ?? rows.length,
  };
}

/**
 * Toplu işlemlerde kullanılmak üzere kullanıcı durumunu günceller.
 */
export async function setUserStatus(userId: string, status: UserStatus): Promise<void> {
  const admin = createAdminClient() as any;
  const updates: Record<string, unknown> = { status };
  if (status === "suspended") {
    updates.deleted_at = null;
  }

  const { error } = await admin.from("users").update(updates).eq("id", userId);
  if (error) {
    throw new Error(`Kullanıcı durumu güncellenemedi: ${error.message}`);
  }
}
