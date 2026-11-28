import crypto from "crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { AUTH_CONFIG } from "@/lib/auth/config";

export interface SessionMetadata {
  ip?: string;
  userAgent?: string;
  deviceInfo?: {
    os?: string;
    browser?: string;
    device?: string;
  };
}

export class TokenReuseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TokenReuseError";
  }
}

/**
 * SHA-256 hash of refresh token
 */
export function hashRefreshToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

/**
 * Register a new session on initial login
 */
export async function registerLoginSession(
  userId: string,
  rawRefreshToken: string,
  meta?: SessionMetadata
): Promise<{ sessionId: string; familyId: string }> {
  const admin = createAdminClient() as any;
  const tokenHash = hashRefreshToken(rawRefreshToken);
  const familyId = crypto.randomUUID();

  // 1. Enforce concurrent active sessions limit (§4.1: max 3 devices)
  const { data: activeSessions } = await admin
    .from("auth_sessions")
    .select("id, created_at")
    .eq("user_id", userId)
    .eq("is_revoked", false)
    .order("created_at", { ascending: true });

  if (activeSessions && activeSessions.length >= AUTH_CONFIG.MAX_CONCURRENT_SESSIONS_PER_USER) {
    const oldestCount = activeSessions.length - AUTH_CONFIG.MAX_CONCURRENT_SESSIONS_PER_USER + 1;
    const toRevoke = activeSessions.slice(0, oldestCount).map((s: { id: string }) => s.id);

    await admin
      .from("auth_sessions")
      .update({
        is_revoked: true,
        revoked_at: new Date().toISOString(),
      })
      .in("id", toRevoke);
  }

  // 2. Insert new session
  const { data, error } = await admin
    .from("auth_sessions")
    .insert({
      user_id: userId,
      refresh_token_hash: tokenHash,
      family_id: familyId,
      device_info: meta?.deviceInfo || {},
      ip: meta?.ip || null,
      user_agent: meta?.userAgent || null,
      is_revoked: false,
      last_used_at: new Date().toISOString(),
    })
    .select("id")
    .single();

  if (error) {
    throw new Error(`Failed to register session: ${error.message}`);
  }

  return { sessionId: data.id, familyId };
}

/**
 * Rotate refresh token on refresh request.
 * Implements strict reuse detection (ADR-003):
 * If a previously rotated or revoked token is reused, the ENTIRE token family is revoked immediately!
 */
export async function rotateSessionToken(
  rawOldToken: string,
  rawNewToken: string,
  meta?: SessionMetadata
): Promise<{ familyId: string }> {
  const admin = createAdminClient() as any;
  const oldHash = hashRefreshToken(rawOldToken);
  const newHash = hashRefreshToken(rawNewToken);

  // 1. Find existing session by old token hash
  const { data: session, error } = await admin
    .from("auth_sessions")
    .select("*")
    .eq("refresh_token_hash", oldHash)
    .single();

  if (error || !session) {
    // Unknown token, cannot trace family
    throw new TokenReuseError("Geçersiz veya tanınmayan refresh token.");
  }

  // 2. REUSE DETECTION: If token was already revoked, someone is replaying a stolen token!
  if (session.is_revoked) {
    // Compromised session! Revoke ENTIRE token family
    await admin
      .from("auth_sessions")
      .update({
        is_revoked: true,
        revoked_at: new Date().toISOString(),
      })
      .eq("family_id", session.family_id);

    throw new TokenReuseError(
      "Güvenlik ihlali tespit edildi: Token yeniden kullanım girişimi! Tüm oturumlar sonlandırıldı."
    );
  }

  // 3. Mark old token as revoked/consumed
  await admin
    .from("auth_sessions")
    .update({
      is_revoked: true,
      revoked_at: new Date().toISOString(),
    })
    .eq("id", session.id);

  // 4. Issue next token in the same family
  const { error: insertError } = await admin.from("auth_sessions").insert({
    user_id: session.user_id,
    refresh_token_hash: newHash,
    family_id: session.family_id,
    device_info: meta?.deviceInfo || session.device_info,
    ip: meta?.ip || session.ip,
    user_agent: meta?.userAgent || session.user_agent,
    is_revoked: false,
    last_used_at: new Date().toISOString(),
  });

  if (insertError) {
    throw new Error(`Failed to rotate session: ${insertError.message}`);
  }

  return { familyId: session.family_id };
}

/**
 * Revoke an active session family
 */
export async function revokeSessionFamily(familyId: string): Promise<void> {
  const admin = createAdminClient() as any;
  await admin
    .from("auth_sessions")
    .update({
      is_revoked: true,
      revoked_at: new Date().toISOString(),
    })
    .eq("family_id", familyId);
}

/**
 * Revoke all active sessions for a user
 */
export async function revokeAllUserSessions(userId: string): Promise<void> {
  const admin = createAdminClient() as any;
  await admin
    .from("auth_sessions")
    .update({
      is_revoked: true,
      revoked_at: new Date().toISOString(),
    })
    .eq("user_id", userId);
}
