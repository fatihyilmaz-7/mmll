import { createAdminClient } from "@/lib/supabase/admin";
import { ForbiddenError } from "@/lib/auth/rbac";
import type { ScopeContext } from "@/lib/auth/scope";
import type { GroupType } from "@/types/database.types";
import type {
  GroupDetailDTO,
  GroupMemberDTO,
  GroupSummaryDTO,
} from "@/lib/groups/types";
import type { CreateGroupInput, ListGroupsQuery, UpdateGroupInput } from "@/lib/groups/validation";

export class GroupNotFoundError extends Error {
  constructor(message = "Grup bulunamadı.") {
    super(message);
    this.name = "GroupNotFoundError";
  }
}

interface GroupRow {
  id: string;
  name: string;
  type: GroupType;
  description: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

const GROUP_COLUMNS = "id, name, type, description, created_by, created_at, updated_at";

/**
 * Aktörün görebileceği grup ID'leri. `null` = sınırsız (SUPER_ADMIN).
 */
async function resolveScopedGroupIds(actor: ScopeContext): Promise<string[] | null> {
  if (actor.roles.includes("SUPER_ADMIN")) {
    return null;
  }

  const admin = createAdminClient() as any;
  const ids = new Set<string>();

  if (actor.roles.includes("TEACHER")) {
    const { data: owned } = await admin
      .from("groups")
      .select("id")
      .eq("created_by", actor.userId);
    (owned || []).forEach((row: { id: string }) => ids.add(row.id));
  }

  const { data: memberships } = await admin
    .from("group_members")
    .select("group_id")
    .eq("user_id", actor.userId)
    .is("left_at", null);
  (memberships || []).forEach((row: { group_id: string }) => ids.add(row.group_id));

  return Array.from(ids);
}

async function getMemberCounts(groupIds: string[]): Promise<Record<string, number>> {
  const counts: Record<string, number> = {};
  if (groupIds.length === 0) return counts;

  const admin = createAdminClient() as any;
  const { data } = await admin
    .from("group_members")
    .select("group_id")
    .in("group_id", groupIds)
    .is("left_at", null);

  (data || []).forEach((row: { group_id: string }) => {
    counts[row.group_id] = (counts[row.group_id] || 0) + 1;
  });

  return counts;
}

/**
 * Grup erişim kontrolü: süper admin, sahip veya aktif üye.
 */
export async function canAccessGroup(actor: ScopeContext, groupId: string): Promise<boolean> {
  if (actor.roles.includes("SUPER_ADMIN")) return true;

  const admin = createAdminClient() as any;
  const { data: owned } = await admin
    .from("groups")
    .select("id")
    .eq("id", groupId)
    .eq("created_by", actor.userId)
    .maybeSingle();
  if (owned) return true;

  const { data: membership } = await admin
    .from("group_members")
    .select("group_id")
    .eq("group_id", groupId)
    .eq("user_id", actor.userId)
    .is("left_at", null)
    .maybeSingle();

  return Boolean(membership);
}

export async function listGroups(
  actor: ScopeContext,
  filters: ListGroupsQuery
): Promise<{ groups: GroupSummaryDTO[]; total: number }> {
  const admin = createAdminClient() as any;
  const scopedIds = await resolveScopedGroupIds(actor);

  if (scopedIds && scopedIds.length === 0) {
    return { groups: [], total: 0 };
  }

  let query = admin
    .from("groups")
    .select(GROUP_COLUMNS, { count: "exact" })
    .order("created_at", { ascending: false })
    .range(filters.offset, filters.offset + filters.limit - 1);

  if (scopedIds) query = query.in("id", scopedIds);
  if (filters.type) query = query.eq("type", filters.type);
  if (filters.q) query = query.ilike("name", `%${filters.q}%`);

  const { data, count, error } = await query;
  if (error) {
    throw new Error(`Gruplar listelenemedi: ${error.message}`);
  }

  const rows = (data || []) as GroupRow[];
  const counts = await getMemberCounts(rows.map((row) => row.id));

  return {
    groups: rows.map((row) => ({ ...row, member_count: counts[row.id] || 0 })),
    total: count ?? rows.length,
  };
}

export async function getGroupDetail(
  actor: ScopeContext,
  groupId: string
): Promise<GroupDetailDTO> {
  const admin = createAdminClient() as any;

  const { data: row, error } = await admin
    .from("groups")
    .select(GROUP_COLUMNS)
    .eq("id", groupId)
    .maybeSingle();

  if (error) {
    throw new Error(`Grup getirilemedi: ${error.message}`);
  }
  if (!row) {
    throw new GroupNotFoundError();
  }

  const allowed = await canAccessGroup(actor, groupId);
  if (!allowed) {
    throw new ForbiddenError("Bu gruba erişim yetkiniz bulunmamaktadır.");
  }

  const { data: links } = await admin
    .from("group_members")
    .select("user_id, joined_at")
    .eq("group_id", groupId)
    .is("left_at", null);

  const memberIds = (links || []).map((link: { user_id: string }) => link.user_id);

  const { data: users } = memberIds.length
    ? await admin.from("users").select("id, display_name, email").in("id", memberIds)
    : { data: [] as { id: string; display_name: string; email: string }[] };

  const userMap = new Map<string, { display_name: string; email: string }>(
    (users || []).map((u: { id: string; display_name: string; email: string }) => [
      u.id,
      { display_name: u.display_name, email: u.email },
    ])
  );

  const members: GroupMemberDTO[] = (links || []).map(
    (link: { user_id: string; joined_at: string }) => ({
      id: link.user_id,
      display_name: userMap.get(link.user_id)?.display_name || "Bilinmeyen Üye",
      email: userMap.get(link.user_id)?.email || "",
      joined_at: link.joined_at,
    })
  );

  return {
    ...(row as GroupRow),
    member_count: members.length,
    members,
  };
}

export async function createGroup(
  actor: ScopeContext,
  input: CreateGroupInput
): Promise<GroupSummaryDTO> {
  const admin = createAdminClient() as any;

  const { data: created, error } = await admin
    .from("groups")
    .insert({
      name: input.name,
      type: input.type,
      description: input.description ?? null,
      created_by: actor.userId,
    })
    .select(GROUP_COLUMNS)
    .single();

  if (error || !created) {
    throw new Error(`Grup oluşturulamadı: ${error?.message ?? "bilinmeyen hata"}`);
  }

  return { ...(created as GroupRow), member_count: 0 };
}

export async function updateGroup(
  actor: ScopeContext,
  groupId: string,
  input: UpdateGroupInput
): Promise<GroupSummaryDTO> {
  const admin = createAdminClient() as any;

  const { data: existing, error: fetchError } = await admin
    .from("groups")
    .select(GROUP_COLUMNS)
    .eq("id", groupId)
    .maybeSingle();

  if (fetchError) {
    throw new Error(`Grup getirilemedi: ${fetchError.message}`);
  }
  if (!existing) {
    throw new GroupNotFoundError();
  }

  if (!actor.roles.includes("SUPER_ADMIN") && existing.created_by !== actor.userId) {
    throw new ForbiddenError("Yalnızca grup sahibi veya yönetici güncelleyebilir.");
  }

  const updates: Record<string, unknown> = {};
  if (input.name !== undefined) updates.name = input.name;
  if (input.description !== undefined) updates.description = input.description;
  if (input.type !== undefined) updates.type = input.type;

  const { data: updated, error } = await admin
    .from("groups")
    .update(updates)
    .eq("id", groupId)
    .select(GROUP_COLUMNS)
    .single();

  if (error || !updated) {
    throw new Error(`Grup güncellenemedi: ${error?.message ?? "bilinmeyen hata"}`);
  }

  const counts = await getMemberCounts([groupId]);
  return { ...(updated as GroupRow), member_count: counts[groupId] || 0 };
}

export async function deleteGroup(actor: ScopeContext, groupId: string): Promise<void> {
  if (!actor.roles.includes("SUPER_ADMIN")) {
    throw new ForbiddenError("Grup silme yalnızca yöneticilere açıktır.");
  }

  const admin = createAdminClient() as any;
  const { data: existing, error: fetchError } = await admin
    .from("groups")
    .select("id")
    .eq("id", groupId)
    .maybeSingle();

  if (fetchError) {
    throw new Error(`Grup getirilemedi: ${fetchError.message}`);
  }
  if (!existing) {
    throw new GroupNotFoundError();
  }

  const { error } = await admin.from("groups").delete().eq("id", groupId);
  if (error) {
    throw new Error(`Grup silinemedi: ${error.message}`);
  }
}
