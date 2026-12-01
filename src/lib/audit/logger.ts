import { createAdminClient } from "@/lib/supabase/admin";
import type { Json } from "@/types/database.types";

export type AuditAction =
  | "AUTH_LOGIN"
  | "AUTH_LOGOUT"
  | "AUTH_REGISTER"
  | "AUTH_PASSWORD_RESET_REQUEST"
  | "AUTH_PASSWORD_RESET_COMPLETE"
  | "AUTH_2FA_ENROLLED"
  | "AUTH_2FA_UNENROLLED"
  | "AUTH_BACKUP_CODE_USED"
  | "TOKEN_REUSE_DETECTED"
  | "SESSION_REVOKED"
  | "ALL_SESSIONS_REVOKED"
  | "ROLE_ASSIGNED"
  | "ROLE_REMOVED"
  | "INVITATION_CREATED"
  | "INVITATION_ACCEPTED"
  | "CLASS_CREATED"
  | "CLASS_UPDATED"
  | "CLASS_ARCHIVED"
  | "CLASS_RESTORED"
  | "CLASS_DELETED"
  | "CLASS_TEACHER_ASSIGNED"
  | "CLASS_TEACHER_REMOVED"
  | "CLASS_STUDENT_ENROLLED"
  | "CLASS_STUDENT_REMOVED"
  | "GROUP_CREATED"
  | "GROUP_UPDATED"
  | "GROUP_DELETED"
  | "GROUP_MEMBER_ADDED"
  | "GROUP_MEMBER_REMOVED"
  | "USER_PROFILE_UPDATED"
  | "USER_SUSPENDED"
  | "USER_ACTIVATED"
  | "PERMISSION_PROFILE_ASSIGNED"
  | "PERMISSION_PROFILE_CREATED"
  | "CONVERSATION_CREATED"
  | "MESSAGE_EDITED"
  | "MESSAGE_DELETED"
  | "FILE_UPLOADED"
  | "EVENT_CREATED"
  | "EVENT_UPDATED"
  | "EVENT_STATUS_CHANGED"
  | "EVENT_DELETED"
  | "ASSIGNMENT_CREATED"
  | "ASSIGNMENT_UPDATED"
  | "ASSIGNMENT_DELETED"
  | "SECURITY_POLICY_CHANGED";

export interface AuditLogEntry {
  actorId?: string | null;
  actorRole?: string | null;
  action: AuditAction;
  targetType?: string | null;
  targetId?: string | null;
  ip?: string | null;
  userAgent?: string | null;
  changes?: Json;
  metadata?: Json;
}

/**
 * Records an immutable audit log entry.
 * Fails safely without interrupting main business flow.
 */
export async function recordAuditLog(entry: AuditLogEntry): Promise<string | null> {
  try {
    const admin = createAdminClient() as any;

    const { data, error } = await admin
      .from("audit_logs")
      .insert({
        actor_id: entry.actorId || null,
        actor_role: entry.actorRole || null,
        action: entry.action,
        target_type: entry.targetType || null,
        target_id: entry.targetId || null,
        ip: entry.ip || null,
        user_agent: entry.userAgent || null,
        changes: entry.changes || {},
        metadata: entry.metadata || {},
      })
      .select("id")
      .single();

    if (error) {
      console.error("[AuditLog] Failed to record audit log:", error.message);
      return null;
    }

    return data?.id || null;
  } catch (err: unknown) {
    console.error("[AuditLog] Unexpected error during audit recording:", err);
    return null;
  }
}

export interface GetAuditLogsParams {
  limit?: number;
  offset?: number;
  actorId?: string;
  action?: string;
  targetType?: string;
  targetId?: string;
}

/**
 * Queries audit logs (SuperAdmin only)
 */
export async function getAuditLogs(params: GetAuditLogsParams = {}) {
  const { limit = 50, offset = 0, actorId, action, targetType, targetId } = params;
  const admin = createAdminClient() as any;

  let query = admin
    .from("audit_logs")
    .select("*, actor:users(email, display_name)", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (actorId) query = query.eq("actor_id", actorId);
  if (action) query = query.eq("action", action);
  if (targetType) query = query.eq("target_type", targetType);
  if (targetId) query = query.eq("target_id", targetId);

  const { data, count, error } = await query;
  if (error) {
    throw new Error(`Failed to query audit logs: ${error.message}`);
  }

  return {
    items: data || [],
    total: count || 0,
    limit,
    offset,
  };
}
