import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { parseEventDescMeta } from "@/lib/supabase/room-meta";
import {
  getDbClient,
  getSessionPlatformUser,
  isSuperAdmin,
  logPlatformActivity,
  type PlatformRole,
} from "@/lib/supabase/platform-db";

const ONLINE_THRESHOLD_MS = 5 * 60_000;

export async function GET() {
  const user = await getSessionPlatformUser();
  if (!user) return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  if (!isSuperAdmin(user)) {
    return NextResponse.json(
      { error: "Bu ekran yalnızca SuperAdmin yetkisine açıktır." },
      { status: 403 }
    );
  }

  const db = getDbClient();

  const [usersRes, rolesRes, permsRes, logsRes, gamesRes, spamRes, roomsRes, eventsRes] =
    await Promise.all([
      db
        .from("users")
        .select(
          "id, email, display_name, avatar_url, target_level, current_level, streak_days, xp_points, status, last_seen_at, created_at"
        )
        .order("created_at", { ascending: false }),
      db.from("user_roles").select("user_id, role"),
      db.from("teacher_permissions").select("*"),
      db.from("activity_logs").select("*").order("created_at", { ascending: false }).limit(250),
      db.from("game_results").select("*").order("created_at", { ascending: false }).limit(200),
      db
        .from("speaking_spam_reports")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(60),
      db.from("speaking_rooms").select("id, title"),
      db.from("events").select("*").order("starts_at", { ascending: false }),
    ]);

  const roleMap = new Map<string, PlatformRole[]>();
  for (const r of rolesRes.data || []) {
    const uid = String(r.user_id);
    const cur = roleMap.get(uid) || [];
    const role = String(r.role) as PlatformRole;
    if (!cur.includes(role)) cur.push(role);
    roleMap.set(uid, cur);
  }

  const userNameMap = new Map<string, string>();
  const userEmailMap = new Map<string, string>();

  const users = (usersRes.data || []).map((r: Record<string, unknown>) => {
    const id = String(r.id);
    const name = String(r.display_name || r.email || "Kullanıcı");
    const email = String(r.email || "");
    userNameMap.set(id, name);
    userEmailMap.set(id, email);
    const lastSeen = String(r.last_seen_at || "");
    return {
      id,
      email,
      name,
      roles: roleMap.get(id) || ["STUDENT"],
      avatarUrl: r.avatar_url ? String(r.avatar_url) : null,
      targetLevel: String(r.target_level || "B1"),
      currentLevel: String(r.current_level || "A2"),
      streakDays: Number(r.streak_days || 1),
      xpPoints: Number(r.xp_points || 0),
      status: String(r.status || "active"),
      isOnline: Boolean(lastSeen) && Date.now() - new Date(lastSeen).getTime() < ONLINE_THRESHOLD_MS,
      lastSeenAt: lastSeen,
      createdAt: String(r.created_at),
    };
  });

  const roomTitleMap = new Map<string, string>(
    (roomsRes.data || []).map((rm: { id: string; title: string }) => [String(rm.id), String(rm.title)])
  );

  const permRowMap = new Map<string, Record<string, unknown>>(
    (permsRes.data || []).map((p: Record<string, unknown>) => [String(p.teacher_id), p])
  );

  // Ensure every user with TEACHER role appears in teacherPermissions editor
  const teacherUsers = users.filter((u) => u.roles.includes("TEACHER"));
  const teacherPermissions = teacherUsers.map((t) => {
    const tp = permRowMap.get(t.id);
    return {
      teacherId: t.id,
      teacherName: t.name,
      teacherEmail: t.email,
      profileName: tp ? String(tp.profile_name || "Standard") : "Standard",
      canViewGameMetrics: tp ? Boolean(tp.can_view_game_metrics) : true,
      canViewSpeakingStats: tp ? Boolean(tp.can_view_speaking_stats) : true,
      canViewErrorDetails: tp ? Boolean(tp.can_view_error_details) : true,
      canSendPdf: tp ? Boolean(tp.can_send_pdf) : true,
      canStartLessonCall: tp ? Boolean(tp.can_start_lesson_call) : true,
      maxStudentsVisible: tp ? Number(tp.max_students_visible || 100) : 100,
      metricsWindowDays: tp ? Number(tp.metrics_window_days || 30) : 30,
    };
  });

  const gameResults = (gamesRes.data || []).map((g: Record<string, unknown>) => ({
    id: String(g.id),
    user_name: userNameMap.get(String(g.user_id)) || "Öğrenci",
    game_title: String(g.game_title),
    topic: String(g.topic),
    score: Number(g.score || 0),
    total_questions: Number(g.total_questions || 1),
    accuracy_pct: Number(g.accuracy_pct || 0),
    duration_seconds: Number(g.duration_seconds || 1),
    summary_text: String(g.summary_text || ""),
    created_at: String(g.created_at),
  }));

  const spamReports = (spamRes.data || []).map((sr: Record<string, unknown>) => ({
    id: String(sr.id),
    room_title: roomTitleMap.get(String(sr.room_id)) || "Speaking Odası",
    reporter_name: userNameMap.get(String(sr.reporter_id)) || "Öğrenci",
    target_name: userNameMap.get(String(sr.target_user_id)) || "Öğrenci",
    reason: String(sr.reason),
    created_at: String(sr.created_at),
  }));

  const events = (eventsRes.data || []).map((e: Record<string, unknown>) => {
    const parsedDesc = parseEventDescMeta(String(e.description || ""), e.meeting_passcode);
    return {
      id: String(e.id),
      title: String(e.title),
      description: parsedDesc.description,
      topic: String(e.topic || e.topic_type || "LESSON"),
      delivery: String(e.delivery || e.link_kind || "GOOGLE_MEET"),
      targetLink: String(e.target_link || e.link_target || ""),
      meetingPasscode: parsedDesc.meetingPasscode,
      coverImageUrl: e.cover_image_url ? String(e.cover_image_url) : null,
      startsAt: String(e.starts_at),
      status: String(e.status || "scheduled"),
      createdBy: String(e.created_by || ""),
      creatorName: userNameMap.get(String(e.created_by || "")) || "Eğitmen",
      audienceScope: String(e.audience_scope || "ALL"),
      audienceClassId: e.audience_class_id ? String(e.audience_class_id) : null,
      audienceGroupId: e.audience_group_id ? String(e.audience_group_id) : null,
      audienceStudentIds: Array.isArray(e.audience_student_ids)
        ? (e.audience_student_ids as string[]).map(String)
        : [],
      homework: e.homework_title
        ? {
            title: String(e.homework_title),
            pdfUrl: e.homework_pdf_url ? String(e.homework_pdf_url) : null,
            pdfName: e.homework_pdf_name ? String(e.homework_pdf_name) : null,
          }
        : null,
    };
  });

  const logs = (logsRes.data || []).map((l: Record<string, unknown>) => ({
    id: String(l.id),
    user_id: String(l.user_id || ""),
    user_name: String(l.user_name || "Sistem"),
    user_role: String(l.user_roles || ""),
    event_type: String(l.event_type || ""),
    details: String(l.details || ""),
    created_at: String(l.created_at),
  }));

  const totalSessions = gameResults.length;
  const avgAccuracy =
    totalSessions > 0
      ? Math.round(gameResults.reduce((s, g) => s + g.accuracy_pct, 0) / totalSessions)
      : 0;

  return NextResponse.json({
    kpis: {
      totalUsers: users.length,
      onlineUsers: users.filter((u) => u.isOnline).length,
      totalStudents: users.filter((u) => u.roles.includes("STUDENT")).length,
      totalTeachers: users.filter((u) => u.roles.includes("TEACHER")).length,
      totalEvents: events.length,
      totalGameSessions: totalSessions,
      avgAccuracy,
      totalSpamReports: spamReports.length,
      totalLogs: logs.length,
    },
    users,
    events,
    logs,
    gameResults,
    teacherPermissions,
    spamReports,
  });
}

const adminPatchSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("update_teacher_permissions"),
    teacherId: z.string().min(1),
    profileName: z.string().min(1).max(50).default("Custom"),
    canViewGameMetrics: z.boolean(),
    canViewSpeakingStats: z.boolean(),
    canViewErrorDetails: z.boolean(),
    canSendPdf: z.boolean(),
    canStartLessonCall: z.boolean(),
    maxStudentsVisible: z.number().int().min(1).max(2000),
    metricsWindowDays: z.number().int().min(1).max(365),
  }),
  z.object({
    action: z.literal("update_user_roles"),
    userId: z.string().min(1),
    roles: z.array(z.enum(["STUDENT", "TEACHER", "SUPER_ADMIN"])).min(1),
  }),
]);

export async function PATCH(req: NextRequest) {
  const user = await getSessionPlatformUser();
  if (!user) return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  if (!isSuperAdmin(user)) {
    return NextResponse.json({ error: "SUPER_ADMIN yetkisi gereklidir." }, { status: 403 });
  }

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz JSON." }, { status: 400 });
  }

  const parsed = adminPatchSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: "Doğrulama hatası." }, { status: 422 });
  }

  const db = getDbClient();
  const d = parsed.data;
  const now = new Date().toISOString();

  if (d.action === "update_teacher_permissions") {
    const { error } = await db.from("teacher_permissions").upsert(
      {
        teacher_id: d.teacherId,
        profile_name: d.profileName,
        can_view_game_metrics: d.canViewGameMetrics,
        can_view_speaking_stats: d.canViewSpeakingStats,
        can_view_error_details: d.canViewErrorDetails,
        can_send_pdf: d.canSendPdf,
        can_start_lesson_call: d.canStartLessonCall,
        max_students_visible: d.maxStudentsVisible,
        metrics_window_days: d.metricsWindowDays,
        updated_at: now,
      },
      { onConflict: "teacher_id" }
    );
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    await logPlatformActivity({
      user,
      eventType: "TEACHER_PERMISSIONS_UPDATED",
      details: `Öğretmen (${d.teacherId}) sınırları güncellendi (Maks: ${d.maxStudentsVisible} öğrenci, ${d.metricsWindowDays} gün)`,
    });
    return NextResponse.json({ ok: true });
  }

  if (d.action === "update_user_roles") {
    if (d.userId === user.id && !d.roles.includes("SUPER_ADMIN")) {
      return NextResponse.json(
        { error: "Kendi SuperAdmin yetkinizi buradan kaldıramazsınız." },
        { status: 400 }
      );
    }

    await db.from("user_roles").delete().eq("user_id", d.userId);
    const { error } = await db.from("user_roles").insert(
      d.roles.map((r) => ({ user_id: d.userId, role: r }))
    );
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    if (d.roles.includes("TEACHER")) {
      await db.from("teacher_permissions").upsert(
        {
          teacher_id: d.userId,
          profile_name: "Standard",
          updated_at: now,
        },
        { onConflict: "teacher_id", ignoreDuplicates: true }
      );
    }

    await logPlatformActivity({
      user,
      eventType: "USER_ROLES_UPDATED",
      details: `Kullanıcı (${d.userId}) rolleri güncellendi: ${d.roles.join(", ")}`,
    });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Geçersiz işlem." }, { status: 400 });
}
