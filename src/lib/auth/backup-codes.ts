import crypto from "crypto";
import { createAdminClient } from "@/lib/supabase/admin";

export interface BackupCodeResult {
  codes: string[];
  count: number;
}

/**
 * Normalizes a backup code (removes dashes, whitespace, uppercase)
 */
export function normalizeBackupCode(code: string): string {
  return code.replace(/[-\s]/g, "").toUpperCase();
}

/**
 * SHA-256 hash of normalized code
 */
export function hashBackupCode(code: string): string {
  const normalized = normalizeBackupCode(code);
  return crypto.createHash("sha256").update(normalized).digest("hex");
}

/**
 * Generates an array of secure random 8-character backup codes formatted as XXXX-XXXX
 */
export function generateRandomBackupCodes(count = 10): string[] {
  const codes: string[] = [];
  const chars = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"; // Crockford Base32-like, avoid 0,O,1,I

  for (let i = 0; i < count; i++) {
    const bytes = crypto.randomBytes(8);
    let code = "";
    for (let j = 0; j < 8; j++) {
      code += chars[bytes[j] % chars.length];
    }
    const formatted = `${code.slice(0, 4)}-${code.slice(4)}`;
    codes.push(formatted);
  }

  return codes;
}

/**
 * Generates and stores a new set of backup codes for a user, replacing any existing ones
 */
export async function createAndStoreBackupCodes(userId: string, count = 10): Promise<string[]> {
  const admin = createAdminClient() as any;
  const rawCodes = generateRandomBackupCodes(count);

  // Invalidate previous unused codes
  await admin.from("mfa_backup_codes").delete().eq("user_id", userId);

  // Insert new hashed codes
  const rows = rawCodes.map((code) => ({
    user_id: userId,
    code_hash: hashBackupCode(code),
  }));

  const { error } = await admin.from("mfa_backup_codes").insert(rows);
  if (error) {
    throw new Error(`Failed to store backup codes: ${error.message}`);
  }

  return rawCodes;
}

/**
 * Checks remaining unused backup codes count
 */
export async function getRemainingBackupCodesCount(userId: string): Promise<number> {
  const admin = createAdminClient() as any;
  const { count, error } = await admin
    .from("mfa_backup_codes")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .is("used_at", null);

  if (error) return 0;
  return count || 0;
}

/**
 * Verifies and consumes a backup code. Returns true if valid and marked used.
 */
export async function verifyAndConsumeBackupCode(userId: string, code: string): Promise<boolean> {
  const admin = createAdminClient() as any;
  const hashed = hashBackupCode(code);

  const { data, error } = await admin
    .from("mfa_backup_codes")
    .select("id")
    .eq("user_id", userId)
    .eq("code_hash", hashed)
    .is("used_at", null)
    .single();

  if (error || !data) {
    return false;
  }

  const { error: updateError } = await admin
    .from("mfa_backup_codes")
    .update({ used_at: new Date().toISOString() })
    .eq("id", data.id);

  return !updateError;
}
