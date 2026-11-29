import { createAdminClient } from "@/lib/supabase/admin";
import { ForbiddenError } from "@/lib/auth/rbac";
import type { ScopeContext } from "@/lib/auth/scope";
import { GroupNotFoundError } from "@/lib/db/groups";
import { getGroupSizeLimit } from "@/lib/permissions/service";
import type { AddGroupMemberInput } from "@/lib/groups/validation";

export interface GroupMemberResult {
  userId: string;
  displayName: string;
  email: string;
}

async function getGroupOrThrow(groupId: string): Promise<{ id: string; created_by: string | null }> {
  const admin = createAdminClient() as any;
  const { data, error } = await admin
    .from("groups")
    .select("id, created_by")
    .eq("id", groupId)
    .maybeSingle();

  if (error) {
    throw new Error(`Grup getirilemedi: ${error.message}`);
  }
  if (!data) {
    throw new GroupNotFoundError();
  }
  return data;
}

async function assertCanManageGroup(actor: ScopeContext, groupId: string): Promise<void> {
  const group = await getGroupOrThrow(groupId);
  if (!actor.roles.includes("SUPER_ADMIN") && group.created_by !== actor.userId) {
    throw new ForbiddenError("Grup üyelerini yalnızca grup sahibi veya yönetici yönetebilir.");
  }
}

async function resolveTargetUser(input: AddGroupMemberInput) {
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
    throw new GroupNotFoundError("Kullanıcı bulunamadı.");
  }
  if (data.status !== "active") {
    throw new Error("Yalnızca aktif kullanıcılar gruba eklenebilir.");
  }
  return data as { id: string; email: string; display_name: string };
}

/**
 * Gruba üye ekler; daha önce ayrılmışsa yeniden aktifleştirir.
 */
export async function addGroupMember(
  actor: ScopeContext,
  groupId: string,
  input: AddGroupMemberInput
): Promise<GroupMemberResult> {
  await assertCanManageGroup(actor, groupId);
  const target = await resolveTargetUser(input);

  const admin = createAdminClient() as any;

  // Üye kotası (izin profili max_group_size). Mevcut aktif üyeyi yeniden
  // eklemek kota kontrolüne takılmaz.
  const { data: existing } = await admin
    .from("group_members")
    .select("left_at")
    .eq("group_id", groupId)
    .eq("user_id", target.id)
    .maybeSingle();

  const limit = await getGroupSizeLimit(actor);
  if (limit !== null && (!existing || existing.left_at)) {
    const { count } = await admin
      .from("group_members")
      .select("user_id", { count: "exact", head: true })
      .eq("group_id", groupId)
      .is("left_at", null);

    if ((count || 0) >= limit) {
      throw new Error(`Grup üye kotası doldu (en fazla ${limit} üye).`);
    }
  }

  const { error } = await admin.from("group_members").upsert(
    {
      group_id: groupId,
      user_id: target.id,
      left_at: null,
    },
    { onConflict: "group_id,user_id" }
  );

  if (error) {
    throw new Error(`Üye gruba eklenemedi: ${error.message}`);
  }

  return {
    userId: target.id,
    displayName: target.display_name,
    email: target.email,
  };
}

/**
 * Üyeyi gruptan çıkarır (soft leave). Üye kendi üyeliğini bırakabilir.
 */
export async function removeGroupMember(
  actor: ScopeContext,
  groupId: string,
  targetUserId: string
): Promise<{ removed: boolean }> {
  const admin = createAdminClient() as any;

  await getGroupOrThrow(groupId);

  const { data: link } = await admin
    .from("group_members")
    .select("user_id, left_at")
    .eq("group_id", groupId)
    .eq("user_id", targetUserId)
    .maybeSingle();

  if (!link) {
    throw new GroupNotFoundError("Kullanıcı bu grubun üyesi değil.");
  }

  if (actor.userId !== targetUserId) {
    await assertCanManageGroup(actor, groupId);
  }

  if (link.left_at) {
    return { removed: false };
  }

  const { error } = await admin
    .from("group_members")
    .update({ left_at: new Date().toISOString() })
    .eq("group_id", groupId)
    .eq("user_id", targetUserId)
    .is("left_at", null);

  if (error) {
    throw new Error(`Üye gruptan çıkarılamadı: ${error.message}`);
  }

  return { removed: true };
}
