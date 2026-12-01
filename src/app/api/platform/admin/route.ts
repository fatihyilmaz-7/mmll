import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db/sqlite";
import { getSessionUser, isSuperAdmin, logActivity, parseRoles } from "@/lib/auth/local-auth";

const ONLINE_THRESHOLD_MS = 5 * 60_000;

/**
 * GET /api/platform/admin
 * SuperAdmin unrestricted platform dashboard: KPIs, all users with live status,
 * all logs, all game metrics, speaking room recordings, and teacher permissions.
 */
export async function GET() {
  const user = getSessionUser();
  if (!user) return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  if (!isSuperAdmin(user)) {
    return NextResponse.json({ error: "Bu ekran yalnızca SuperAdmin yetkisine açıktır." }, { status: 403 });
  }

  const db = getDb();

  const userRows = db
    .prepare("SELECT id, email, name, roles_json, avatar_url, target_level, streak_days, status, last_seen_at, created_at FROM users ORDER BY created_at DESC")
    .all() as Array<Record<string, unknown>>;

  const sessionRows = db
    .prepare("SELECT user_id, COUNT(*) AS active_sessions FROM auth_sessions WHERE revoked_at IS NULL AND expires_at > ? GROUP BY user_id")
    .all(new Date().toISOString()) as Array<{ user_id: string; active_sessions: number }>;
  const sessionMap = new Map(sessionRows.map((s) => [s.user_id, s.active_sessions]));

  const users = userRows.map((r) => {
    const id = String(r.id);
    const lastSeen = String(r.last_seen_at || "");
    return {
      id,
      email: String(r.email),
      name: String(r.name),
      roles: parseRoles(String(r.roles_json)),
      avatarUrl: r.avatar_url ? String(r.avatar_url) : null,
      targetLevel: String(r.target_level || "B1"),
      streakDays: Number(r.streak_days || 1),
      status: String(r.status),
      isOnline: Date.now() - new Date(lastSeen).getTime() < ONLINE_THRESHOLD_MS,
      activeSessions: sessionMap.get(id) || 0,
      lastSeenAt: lastSeen,
      createdAt: String(r.created_at),
    };
  });

  const logs = db
    .prepare("SELECT * FROM activity_logs ORDER BY created_at DESC LIMIT 200")
    .all() as Array<Record<string, unknown>>;

  const gameResults = db
    .prepare(
      `
      SELECT g.*, u.name AS user_name
      FROM game_results g
      JOIN users u ON u.id = g.user_id
      ORDER BY g.created_at DESC
      LIMIT 150
    `
    )
    .all() as Array<Record<string, unknown>>;

  const teacherPerms = db
    .prepare(
      `
      SELECT tp.*, u.name AS teacher_name, u.email AS teacher_email
      FROM teacher_permissions tp
      JOIN users u ON u.id = tp.teacher_id
      ORDER BY u.name ASC
    `
    )
    .all() as Array<Record<string, unknown>>;

  const spamReports = db
    .prepare(
      `
      SELECT sr.*, r.title AS room_title, rep.name AS reporter_name, tgt.name AS target_name
      FROM speaking_spam_reports sr
      JOIN speaking_rooms r ON r.id = sr.room_id
      JOIN users rep ON rep.id = sr.reporter_id
      JOIN users tgt ON tgt.id = sr.target_user_id
      ORDER BY sr.created_at DESC
      LIMIT 50
    `
    )
    .all() as Array<Record<string, unknown>>;

  const totalSessions = gameResults.length;
  const avgAccuracy =
    totalSessions > 0
      ? Math.round(
          gameResults.reduce((sum, g) => sum + Number(g.accuracy_pct || 0), 0) / totalSessions
        )
      : 0;

  return NextResponse.json({
    kpis: {
      totalUsers: users.length,
      onlineUsers: users.filter((u) => u.isOnline).length,
      totalStudents: users.filter((u) => u.roles.includes("STUDENT")).length,
      totalTeachers: users.filter((u) => u.roles.includes("TEACHER")).length,
      totalGameSessions: totalSessions,
      avgAccuracy,
      totalSpamReports: spamReports.length,
      totalLogs: logs.length,
    },
    users,
    logs,
    gameResults,
    teacherPermissions: teacherPerms.map((tp) => ({
      teacherId: String(tp.teacher_id),
      teacherName: String(tp.teacher_name),
      teacherEmail: String(tp.teacher_email),
      profileName: String(tp.profile_name),
      canViewGameMetrics: Boolean(tp.can_view_game_metrics),
      canViewSpeakingStats: Boolean(tp.can_view_speaking_stats),
      canViewErrorDetails: Boolean(tp.can_view_error_details),
      canSendPdf: Boolean(tp.can_send_pdf),
      canStartLessonCall: Boolean(tp.can_start_lesson_call),
      maxStudentsVisible: Number(tp.max_students_visible),
      metricsWindowDays: Number(tp.metrics_window_days),
    })),
    spamReports,
  });
}

const adminPatchSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("update_teacher_permissions"),
    teacherId: z.string().min(1),
    profileName: z.string().min(1).max(40).default("Custom"),
    canViewGameMetrics: z.boolean(),
    canViewSpeakingStats: z.boolean(),
    canViewErrorDetails: z.boolean(),
    canSendPdf: z.boolean(),
    canStartLessonCall: z.boolean(),
    maxStudentsVisible: z.number().int().min(1).max(1000),
    metricsWindowDays: z.number().int().min(1).max(365),
  }),
  z.object({
    action: z.literal("update_user_roles"),
    userId: z.string().min(1),
    roles: z.array(z.enum(["STUDENT", "TEACHER", "SUPER_ADMIN"])).min(1),
  }),
]);

export async function PATCH(req: NextRequest) {
  const user = getSessionUser();
  if (!user) return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  if (!isSuperAdmin(user)) {
    return NextResponse.json({ error: "SUPER_ADMIN yetkisi gereklidir." }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz JSON." }, { status: 400 });
  }

  const parsed = adminPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Doğrulama hatası", details: parsed.error.flatten() }, { status: 422 });
  }

  const db = getDb();
  const now = new Date().toISOString();
  const d = parsed.data;

  if (d.action === "update_teacher_permissions") {
    db.prepare(
      `
      INSERT INTO teacher_permissions (
        teacher_id, profile_name, can_view_game_metrics, can_view_speaking_stats,
        can_view_error_details, can_send_pdf, can_start_lesson_call,
        max_students_visible, metrics_window_days, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(teacher_id) DO UPDATE SET
        profile_name = excluded.profile_name,
        can_view_game_metrics = excluded.can_view_game_metrics,
        can_view_speaking_stats = excluded.can_view_speaking_stats,
        can_view_error_details = excluded.can_view_error_details,
        can_send_pdf = excluded.can_send_pdf,
        can_start_lesson_call = excluded.can_start_lesson_call,
        max_students_visible = excluded.max_students_visible,
        metrics_window_days = excluded.metrics_window_days,
        updated_at = excluded.updated_at
    `
    ).run(
      d.teacherId,
      d.profileName,
      d.canViewGameMetrics ? 1 : 0,
      d.canViewSpeakingStats ? 1 : 0,
      d.canViewErrorDetails ? 1 : 0,
      d.canSendPdf ? 1 : 0,
      d.canStartLessonCall ? 1 : 0,
      d.maxStudentsVisible,
      d.metricsWindowDays,
      now
    );

    logActivity({
      user,
      eventType: "TEACHER_PERMISSIONS_UPDATED",
      details: `Öğretmen (${d.teacherId}) sınırları güncellendi (Maks: ${d.maxStudentsVisible} öğrenci, ${d.metricsWindowDays} gün)`,
    });
    return NextResponse.json({ ok: true });
  }

  if (d.action === "update_user_roles") {
    db.prepare("UPDATE users SET roles_json = ? WHERE id = ?").run(JSON.stringify(d.roles), d.userId);
    if (d.roles.includes("TEACHER")) {
      db.prepare(
        "INSERT OR IGNORE INTO teacher_permissions (teacher_id, profile_name, updated_at) VALUES (?, 'Standard', ?)"
      ).run(d.userId, now);
    }
    logActivity({
      user,
      eventType: "USER_ROLES_UPDATED",
      details: `Kullanıcı (${d.userId}) rolleri güncellendi: ${d.roles.join(", ")}`,
    });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Geçersiz işlem." }, { status: 400 });
}
