import { createAdminClient } from "@/lib/supabase/admin";
import type { UserRole } from "@/types/database.types";

export interface MfaPolicy {
  enforce_teacher: boolean;
  enforce_admin: boolean;
  grace_period_days: number;
}

const DEFAULT_POLICY: MfaPolicy = {
  enforce_teacher: true,
  enforce_admin: true,
  grace_period_days: 0,
};

/**
 * Retrieves the global 2FA enforcement policy
 */
export async function getMfaPolicy(): Promise<MfaPolicy> {
  const admin = createAdminClient() as any;
  const { data, error } = await admin
    .from("system_settings")
    .select("value")
    .eq("key", "mfa_policy")
    .single();

  if (error || !data?.value) {
    return DEFAULT_POLICY;
  }

  return {
    ...DEFAULT_POLICY,
    ...(data.value as Partial<MfaPolicy>),
  };
}

/**
 * Updates the global 2FA enforcement policy (SuperAdmin only)
 */
export async function updateMfaPolicy(updates: Partial<MfaPolicy>): Promise<MfaPolicy> {
  const admin = createAdminClient() as any;
  const current = await getMfaPolicy();
  const nextPolicy: MfaPolicy = { ...current, ...updates };

  const { error } = await admin
    .from("system_settings")
    .upsert({
      key: "mfa_policy",
      value: nextPolicy,
      updated_at: new Date().toISOString(),
    });

  if (error) {
    throw new Error(`Failed to update MFA policy: ${error.message}`);
  }

  return nextPolicy;
}

/**
 * Checks if 2FA is required for given user roles according to system policy
 */
export async function isMfaRequiredForRoles(roles: UserRole[]): Promise<boolean> {
  const policy = await getMfaPolicy();

  if (roles.includes("SUPER_ADMIN") && policy.enforce_admin) {
    return true;
  }
  if (roles.includes("TEACHER") && policy.enforce_teacher) {
    return true;
  }

  return false;
}
