import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies, headers } from "next/headers";
import {
  getSupabasePublishableKey,
  getSupabaseSecretKey,
  getSupabaseUrl,
  hasSupabaseSecretKey,
  isRealSupabaseKey,
  isSupabaseConfigured,
} from "@/lib/supabase/env";

export { isRealSupabaseKey, isSupabaseConfigured };

export function hasServiceRoleKey(): boolean {
  return hasSupabaseSecretKey();
}

export type PlatformRole = "STUDENT" | "TEACHER" | "SUPER_ADMIN";

export interface AuthenticatedPlatformUser {
  id: string;
  email: string;
  name: string;
  roles: PlatformRole[];
  avatarUrl: string | null;
  targetLevel: string;
  currentLevel: string;
  targetLanguage: string;
  threeMonthGoal: string;
  streakDays: number;
  xpPoints: number;
  status: string;
}

/**
 * Untyped SSR client bound to Next.js cookies (respects Supabase Auth session & RLS).
 */
export function getServerAuthClient(): SupabaseClient {
  const cookieStore = cookies();
  const url = getSupabaseUrl();
  const anon = getSupabasePublishableKey();

  if (!url || !anon) {
    throw new Error("Supabase URL or publishable key is not configured.");
  }

  return createServerClient(url, anon, {
    cookies: {
      get(name: string) {
        return cookieStore.get(name)?.value;
      },
      set(name: string, value: string, options: CookieOptions) {
        try {
          cookieStore.set({ name, value, ...options });
        } catch {
          // Server component context
        }
      },
      remove(name: string, options: CookieOptions) {
        try {
          cookieStore.set({ name, value: "", ...options });
        } catch {
          // Server component context
        }
      },
    },
  });
}

/**
 * Returns the optimal server-side Supabase DB client:
 * - Uses Secret / Service Role Key when configured (for fast cross-table queries while RBAC is strictly enforced in route handlers),
 * - Seamlessly falls back to the user's JWT-authenticated RLS client if Secret Key is omitted.
 */
export function getDbClient(): SupabaseClient {
  const url = getSupabaseUrl();
  const secretKey = getSupabaseSecretKey();
  if (url && isRealSupabaseKey(secretKey)) {
    return createClient(url, secretKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
  }
  return getServerAuthClient();
}

export function hasRole(user: { roles: PlatformRole[] }, role: PlatformRole): boolean {
  return user.roles.includes(role);
}

export function isSuperAdmin(user: { roles: PlatformRole[] }): boolean {
  return user.roles.includes("SUPER_ADMIN");
}

export function isStaff(user: { roles: PlatformRole[] }): boolean {
  return user.roles.includes("TEACHER") || user.roles.includes("SUPER_ADMIN");
}

export function makeDirectTargetKey(userA: string, userB: string): string {
  return [userA, userB].sort().join(":");
}

/**
 * Resolves the currently signed-in Supabase user and ensures their `public.users` + `public.user_roles`
 * profile row exists (auto-bootstrapping if the trigger wasn't run before first signup).
 */
export async function getSessionPlatformUser(): Promise<AuthenticatedPlatformUser | null> {
  if (!isSupabaseConfigured()) return null;

  const authClient = getServerAuthClient();
  const {
    data: { user: authUser },
    error: authError,
  } = await authClient.auth.getUser();

  if (authError || !authUser) return null;

  const db = getDbClient();
  const now = new Date().toISOString();

  let { data: profileRow } = await db
    .from("users")
    .select("*")
    .eq("id", authUser.id)
    .maybeSingle();

  // Defensive auto-provision if public.users row doesn't exist yet
  if (!profileRow) {
    const { count: adminCount } = await db
      .from("user_roles")
      .select("*", { count: "exact", head: true })
      .eq("role", "SUPER_ADMIN");

    const derivedName =
      String(
        authUser.user_metadata?.display_name ||
          authUser.user_metadata?.name ||
          authUser.email?.split("@")[0] ||
          "Kullanıcı"
      ).trim();

    const { data: inserted } = await db
      .from("users")
      .upsert(
        {
          id: authUser.id,
          email: authUser.email || "",
          display_name: derivedName,
          target_level: String(authUser.user_metadata?.target_level || "B1"),
          current_level: String(authUser.user_metadata?.current_level || "A2"),
          target_language: String(authUser.user_metadata?.target_language || "English (British)"),
          three_month_goal: String(authUser.user_metadata?.three_month_goal || ""),
          status: "active",
          last_seen_at: now,
        },
        { onConflict: "id" }
      )
      .select("*")
      .maybeSingle();

    profileRow = inserted;

    if ((adminCount ?? 0) === 0) {
      await db.from("user_roles").upsert(
        [
          { user_id: authUser.id, role: "SUPER_ADMIN" },
          { user_id: authUser.id, role: "TEACHER" },
        ],
        { onConflict: "user_id,role" }
      );
      await db.from("teacher_permissions").upsert(
        {
          teacher_id: authUser.id,
          profile_name: "Lead",
          max_students_visible: 1000,
          metrics_window_days: 365,
          updated_at: now,
        },
        { onConflict: "teacher_id" }
      );
    } else {
      await db
        .from("user_roles")
        .upsert({ user_id: authUser.id, role: "STUDENT" }, { onConflict: "user_id,role" });
    }
  } else {
    // Heartbeat update throttled to once per 60s so background fetches stay lightweight
    const lastSeenMs = profileRow.last_seen_at ? new Date(String(profileRow.last_seen_at)).getTime() : 0;
    if (!lastSeenMs || Date.now() - lastSeenMs > 60_000) {
      void db.from("users").update({ last_seen_at: now }).eq("id", authUser.id);
    }
  }

  const frozenMetaUntil = authUser.app_metadata?.frozen_until
    ? String(authUser.app_metadata.frozen_until)
    : null;
  const frozenDbUntil = profileRow?.frozen_until ? String(profileRow.frozen_until) : null;
  const frozenIso = frozenMetaUntil || frozenDbUntil;
  const isFreezeActive = Boolean(frozenIso && new Date(frozenIso).getTime() > Date.now());

  if (!profileRow || profileRow.status === "suspended" || profileRow.status === "frozen" || isFreezeActive) {
    return null;
  }

  const { data: roleRows } = await db
    .from("user_roles")
    .select("role")
    .eq("user_id", authUser.id);

  const roles = ((roleRows || []).map((r: { role: string }) => r.role) as PlatformRole[]).filter(
    (r) => r === "STUDENT" || r === "TEACHER" || r === "SUPER_ADMIN"
  );
  if (roles.length === 0) roles.push("STUDENT");

  return {
    id: String(profileRow.id),
    email: String(profileRow.email || authUser.email || ""),
    name: String(profileRow.display_name || authUser.email?.split("@")[0] || "Kullanıcı"),
    roles,
    avatarUrl: profileRow.avatar_url ? String(profileRow.avatar_url) : null,
    targetLevel: String(profileRow.target_level || "B1"),
    currentLevel: String(profileRow.current_level || "A2"),
    targetLanguage: String(profileRow.target_language || "English (British)"),
    threeMonthGoal: String(profileRow.three_month_goal || ""),
    streakDays: Number(profileRow.streak_days || 1),
    xpPoints: Number(profileRow.xp_points || 0),
    status: String(profileRow.status || "active"),
  };
}

/**
 * Computes student IDs strictly in scope for a Teacher or SuperAdmin:
 * - SUPER_ADMIN (including dual-role TEACHER + SUPER_ADMIN) sees ALL students.
 * - TEACHER sees ONLY students enrolled in their classes or custom groups.
 * - STUDENT sees ONLY themselves.
 */
export async function getScopedStudentIds(user: AuthenticatedPlatformUser): Promise<string[]> {
  const db = getDbClient();

  if (isSuperAdmin(user)) {
    const { data: studentRoles } = await db
      .from("user_roles")
      .select("user_id")
      .eq("role", "STUDENT");
    return Array.from(new Set((studentRoles || []).map((r: { user_id: string }) => r.user_id)));
  }

  if (hasRole(user, "TEACHER")) {
    const [{ data: myTeacherClasses }, { data: myCreatedClasses }, { data: myGroups }] =
      await Promise.all([
        db.from("class_teachers").select("class_id").eq("teacher_id", user.id),
        db.from("classes").select("id").eq("created_by", user.id),
        db.from("custom_groups").select("id").eq("created_by", user.id),
      ]);

    const classIds = Array.from(
      new Set([
        ...(myTeacherClasses || []).map((r: { class_id: string }) => r.class_id),
        ...(myCreatedClasses || []).map((r: { id: string }) => r.id),
      ])
    );

    const groupIds = (myGroups || []).map((g: { id: string }) => g.id);

    const [classStudentsRes, groupMembersRes] = await Promise.all([
      classIds.length > 0
        ? db.from("class_students").select("student_id").in("class_id", classIds)
        : Promise.resolve({ data: [] as Array<{ student_id: string }> }),
      groupIds.length > 0
        ? db.from("custom_group_members").select("user_id").in("group_id", groupIds)
        : Promise.resolve({ data: [] as Array<{ user_id: string }> }),
    ]);

    return Array.from(
      new Set([
        ...(classStudentsRes.data || []).map((r) => r.student_id),
        ...(groupMembersRes.data || []).map((r) => r.user_id),
      ])
    );
  }

  return [user.id];
}

export async function logPlatformActivity(params: {
  user: AuthenticatedPlatformUser;
  eventType: string;
  details: string;
}): Promise<void> {
  try {
    const db = getDbClient();
    const hdrs = headers();
    const ip =
      hdrs.get("x-forwarded-for")?.split(",")[0]?.trim() || hdrs.get("x-real-ip") || null;

    await db.from("activity_logs").insert({
      user_id: params.user.id,
      user_name: params.user.name,
      user_roles: params.user.roles.join(","),
      event_type: params.eventType,
      details: params.details,
      ip,
    });
  } catch {
    // Non-fatal logging fallback
  }
}
