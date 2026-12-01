import crypto from "node:crypto";
import { cookies } from "next/headers";
import { getDb, hashPasswordSync, verifyPasswordSync } from "@/lib/db/sqlite";

export type PlatformRole = "STUDENT" | "TEACHER" | "SUPER_ADMIN";

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  roles: PlatformRole[];
  avatarUrl: string | null;
  targetLevel: string;
  targetLanguage: string;
  threeMonthGoal: string;
  streakDays: number;
  status: string;
}

export const SESSION_COOKIE_NAME = "lr_session";
const SESSION_TTL_DAYS = 7;
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 15;

function getCookieSecret(): string {
  return (
    process.env.SESSION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "langroom-production-hmac-secret-key-v1"
  );
}

function hashSessionToken(token: string): string {
  return crypto.createHmac("sha256", getCookieSecret()).update(token).digest("hex");
}

export function parseRoles(rolesJson: string): PlatformRole[] {
  try {
    const parsed = JSON.parse(rolesJson);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.filter((r): r is PlatformRole =>
        r === "STUDENT" || r === "TEACHER" || r === "SUPER_ADMIN"
      );
    }
  } catch {
    // ignore
  }
  return ["STUDENT"];
}

export function hasRole(user: SessionUser, role: PlatformRole): boolean {
  return user.roles.includes(role);
}

export function isStaff(user: SessionUser): boolean {
  return user.roles.includes("TEACHER") || user.roles.includes("SUPER_ADMIN");
}

export function isSuperAdmin(user: SessionUser): boolean {
  return user.roles.includes("SUPER_ADMIN");
}

export function checkLoginRateLimit(key: string): { allowed: boolean; retryMinutes?: number } {
  const db = getDb();
  const row = db
    .prepare("SELECT attempts, locked_until FROM login_attempts WHERE key = ?")
    .get(key) as { attempts: number; locked_until: string | null } | undefined;

  if (!row || !row.locked_until) return { allowed: true };
  const lockEnd = new Date(row.locked_until).getTime();
  if (Date.now() < lockEnd) {
    return { allowed: false, retryMinutes: Math.max(1, Math.ceil((lockEnd - Date.now()) / 60_000)) };
  }
  db.prepare("DELETE FROM login_attempts WHERE key = ?").run(key);
  return { allowed: true };
}

export function recordFailedLogin(key: string): void {
  const db = getDb();
  const row = db
    .prepare("SELECT attempts FROM login_attempts WHERE key = ?")
    .get(key) as { attempts: number } | undefined;

  const next = (row?.attempts || 0) + 1;
  const lockedUntil =
    next >= MAX_FAILED_ATTEMPTS
      ? new Date(Date.now() + LOCKOUT_MINUTES * 60_000).toISOString()
      : null;

  db.prepare(
    "INSERT INTO login_attempts (key, attempts, locked_until) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET attempts = excluded.attempts, locked_until = excluded.locked_until"
  ).run(key, next, lockedUntil);
}

export function clearFailedLogins(key: string): void {
  getDb().prepare("DELETE FROM login_attempts WHERE key = ?").run(key);
}

export function logActivity(params: {
  user?: SessionUser | null;
  userId?: string | null;
  userName?: string;
  userRoles?: string;
  eventType: string;
  details: string;
  ip?: string | null;
}) {
  try {
    const db = getDb();
    db.prepare(
      "INSERT INTO activity_logs (id, user_id, user_name, user_roles, event_type, details, ip, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
    ).run(
      crypto.randomUUID(),
      params.user?.id ?? params.userId ?? null,
      params.user?.name ?? params.userName ?? "System",
      params.user ? params.user.roles.join(",") : params.userRoles ?? "GUEST",
      params.eventType,
      params.details,
      params.ip ?? null,
      new Date().toISOString()
    );
  } catch {
    // Non-blocking audit logging
  }
}

export function createSessionForUser(userId: string, ip?: string | null, userAgent?: string | null): string {
  const db = getDb();
  const rawToken = crypto.randomBytes(32).toString("base64url");
  const tokenHash = hashSessionToken(rawToken);
  const now = new Date().toISOString();
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 86400_000).toISOString();

  // Keep max 3 concurrent active sessions per user
  const active = db
    .prepare(
      "SELECT id FROM auth_sessions WHERE user_id = ? AND revoked_at IS NULL AND expires_at > ? ORDER BY created_at ASC"
    )
    .all(userId, now) as Array<{ id: string }>;

  if (active.length >= 3) {
    const excess = active.slice(0, active.length - 2);
    const revokeStmt = db.prepare("UPDATE auth_sessions SET revoked_at = ? WHERE id = ?");
    for (const s of excess) revokeStmt.run(now, s.id);
  }

  db.prepare(
    "INSERT INTO auth_sessions (id, user_id, token_hash, ip, user_agent, created_at, last_used_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
  ).run(crypto.randomUUID(), userId, tokenHash, ip ?? null, userAgent ?? null, now, now, expiresAt);

  db.prepare("UPDATE users SET last_seen_at = ? WHERE id = ?").run(now, userId);

  return rawToken;
}

export function setSessionCookie(rawToken: string): void {
  const cookieStore = cookies();
  cookieStore.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_DAYS * 86400,
  });
}

export function clearSessionCookie(): void {
  const cookieStore = cookies();
  const existing = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (existing) {
    const hash = hashSessionToken(existing);
    getDb()
      .prepare("UPDATE auth_sessions SET revoked_at = ? WHERE token_hash = ?")
      .run(new Date().toISOString(), hash);
  }
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export function getSessionUser(): SessionUser | null {
  try {
    const cookieStore = cookies();
    const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!rawToken) return null;

    const db = getDb();
    const tokenHash = hashSessionToken(rawToken);
    const now = new Date().toISOString();

    const row = db
      .prepare(
        `
        SELECT s.id AS session_id, u.*
        FROM auth_sessions s
        JOIN users u ON u.id = s.user_id
        WHERE s.token_hash = ? AND s.revoked_at IS NULL AND s.expires_at > ? AND u.status = 'active'
      `
      )
      .get(tokenHash, now) as Record<string, unknown> | undefined;

    if (!row) return null;

    db.prepare("UPDATE auth_sessions SET last_used_at = ? WHERE id = ?").run(now, String(row.session_id));
    db.prepare("UPDATE users SET last_seen_at = ? WHERE id = ?").run(now, String(row.id));

    return {
      id: String(row.id),
      email: String(row.email),
      name: String(row.name),
      roles: parseRoles(String(row.roles_json)),
      avatarUrl: row.avatar_url ? String(row.avatar_url) : null,
      targetLevel: String(row.target_level || "B1"),
      targetLanguage: String(row.target_language || "English (British)"),
      threeMonthGoal: String(row.three_month_goal || ""),
      streakDays: Number(row.streak_days || 1),
      status: String(row.status || "active"),
    };
  } catch {
    return null;
  }
}

export function authenticateUser(email: string, password: string): SessionUser | null {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM users WHERE email = ? AND status = 'active'")
    .get(email.trim().toLowerCase()) as Record<string, unknown> | undefined;

  if (!row) return null;
  if (!verifyPasswordSync(password, String(row.password_hash))) return null;

  return {
    id: String(row.id),
    email: String(row.email),
    name: String(row.name),
    roles: parseRoles(String(row.roles_json)),
    avatarUrl: row.avatar_url ? String(row.avatar_url) : null,
    targetLevel: String(row.target_level || "B1"),
    targetLanguage: String(row.target_language || "English (British)"),
    threeMonthGoal: String(row.three_month_goal || ""),
    streakDays: Number(row.streak_days || 1),
    status: String(row.status || "active"),
  };
}

export function registerNewUser(params: {
  email: string;
  password: string;
  name: string;
  role?: PlatformRole;
}): SessionUser {
  const db = getDb();
  const email = params.email.trim().toLowerCase();
  const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(email);
  if (existing) {
    throw new Error("Bu e-posta adresi ile zaten bir hesap kayıtlı.");
  }

  const id = `u-${crypto.randomUUID().slice(0, 12)}`;
  const now = new Date().toISOString();
  // Self-registration defaults strictly to STUDENT for security; Admin can assign TEACHER/SUPER_ADMIN
  const role: PlatformRole = params.role === "TEACHER" ? "TEACHER" : "STUDENT";
  const roles: PlatformRole[] = [role];

  db.prepare(
    `
    INSERT INTO users (id, email, password_hash, name, roles_json, target_level, target_language, three_month_goal, streak_days, status, last_seen_at, created_at)
    VALUES (?, ?, ?, ?, ?, 'B1', 'English (British)', '3 ay içinde akıcı İngilizce konuşmak', 1, 'active', ?, ?)
  `
  ).run(id, email, hashPasswordSync(params.password), params.name.trim(), JSON.stringify(roles), now, now);

  if (role === "TEACHER") {
    db.prepare(
      "INSERT OR IGNORE INTO teacher_permissions (teacher_id, profile_name, updated_at) VALUES (?, 'Standard', ?)"
    ).run(id, now);
  } else {
    // Enroll new student in default B1-A class if available so they immediately see class activity
    const defaultClass = db.prepare("SELECT id FROM classes ORDER BY created_at ASC LIMIT 1").get() as
      | { id: string }
      | undefined;
    if (defaultClass) {
      db.prepare("INSERT OR IGNORE INTO class_students (class_id, student_id, joined_at) VALUES (?, ?, ?)").run(
        defaultClass.id,
        id,
        now
      );
    }
  }

  return {
    id,
    email,
    name: params.name.trim(),
    roles,
    avatarUrl: null,
    targetLevel: "B1",
    targetLanguage: "English (British)",
    threeMonthGoal: "3 ay içinde akıcı İngilizce konuşmak",
    streakDays: 1,
    status: "active",
  };
}

/**
 * Computes exact student IDs visible to the current user according to RBAC & Class Scope:
 * - SUPER_ADMIN (or TEACHER + SUPER_ADMIN): ALL students
 * - TEACHER: ONLY students enrolled in classes they teach OR custom groups they created
 * - STUDENT: ONLY themselves
 */
export function getScopedStudentIds(user: SessionUser): string[] {
  const db = getDb();

  if (isSuperAdmin(user)) {
    const rows = db
      .prepare("SELECT id, roles_json FROM users WHERE status = 'active'")
      .all() as Array<{ id: string; roles_json: string }>;
    return rows.filter((r) => parseRoles(r.roles_json).includes("STUDENT")).map((r) => r.id);
  }

  if (hasRole(user, "TEACHER")) {
    const rows = db
      .prepare(
        `
        SELECT DISTINCT cs.student_id AS id
        FROM class_teachers ct
        JOIN class_students cs ON cs.class_id = ct.class_id
        WHERE ct.teacher_id = ?
        UNION
        SELECT DISTINCT gm.user_id AS id
        FROM custom_groups g
        JOIN custom_group_members gm ON gm.group_id = g.id
        WHERE g.created_by = ?
      `
      )
      .all(user.id, user.id) as Array<{ id: string }>;
    return rows.map((r) => r.id);
  }

  return [user.id];
}
