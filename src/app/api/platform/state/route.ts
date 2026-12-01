import { NextResponse } from "next/server";
import { getDb, makeDirectTargetKey } from "@/lib/db/sqlite";
import {
  getScopedStudentIds,
  getSessionUser,
  hasRole,
  isStaff,
  isSuperAdmin,
  parseRoles,
} from "@/lib/auth/local-auth";

const ONLINE_THRESHOLD_MS = 5 * 60_000;

function isRecentlyOnline(lastSeenIso: string | null): boolean {
  if (!lastSeenIso) return false;
  return Date.now() - new Date(lastSeenIso).getTime() < ONLINE_THRESHOLD_MS;
}

/**
 * GET /api/platform/state
 * Returns strictly RBAC- and scope-filtered real database state for the logged-in user.
 */
export async function GET() {
  const user = getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  const db = getDb();
  const staff = isStaff(user);
  const superAdmin = isSuperAdmin(user);
  const scopedStudentIds = getScopedStudentIds(user);
  const scopedSet = new Set(scopedStudentIds);

  // 1. All users lookup map
  const allUserRows = db
    .prepare(
      "SELECT id, email, name, roles_json, avatar_url, target_level, target_language, three_month_goal, streak_days, status, last_seen_at, created_at FROM users WHERE status = 'active' ORDER BY name ASC"
    )
    .all() as Array<Record<string, unknown>>;

  const userMap = new Map<
    string,
    {
      id: string;
      email: string;
      name: string;
      roles: string[];
      avatarUrl: string | null;
      targetLevel: string;
      isOnline: boolean;
      lastSeenAt: string;
    }
  >();

  for (const r of allUserRows) {
    const id = String(r.id);
    userMap.set(id, {
      id,
      email: String(r.email),
      name: String(r.name),
      roles: parseRoles(String(r.roles_json)),
      avatarUrl: r.avatar_url ? String(r.avatar_url) : null,
      targetLevel: String(r.target_level || "B1"),
      isOnline: id === user.id || isRecentlyOnline(String(r.last_seen_at || "")),
      lastSeenAt: String(r.last_seen_at || ""),
    });
  }

  // Teachers list (visible to all users for Contact screen & Speaking Club)
  const teachers = Array.from(userMap.values()).filter((u) => u.roles.includes("TEACHER"));

  // Scoped students list (Teachers see ONLY their class/group students; SuperAdmin sees ALL)
  const visibleStudents = Array.from(userMap.values()).filter(
    (u) => u.roles.includes("STUDENT") && scopedSet.has(u.id)
  );

  // 2. Teacher permission profile (if staff)
  let myPermission = {
    profileName: superAdmin ? "Lead" : "Standard",
    canViewGameMetrics: true,
    canViewSpeakingStats: true,
    canViewErrorDetails: true,
    canSendPdf: true,
    canStartLessonCall: true,
    maxStudentsVisible: 500,
    metricsWindowDays: 365,
  };

  if (hasRole(user, "TEACHER") && !superAdmin) {
    const permRow = db
      .prepare("SELECT * FROM teacher_permissions WHERE teacher_id = ?")
      .get(user.id) as Record<string, unknown> | undefined;
    if (permRow) {
      myPermission = {
        profileName: String(permRow.profile_name || "Standard"),
        canViewGameMetrics: Boolean(permRow.can_view_game_metrics),
        canViewSpeakingStats: Boolean(permRow.can_view_speaking_stats),
        canViewErrorDetails: Boolean(permRow.can_view_error_details),
        canSendPdf: Boolean(permRow.can_send_pdf),
        canStartLessonCall: Boolean(permRow.can_start_lesson_call),
        maxStudentsVisible: Number(permRow.max_students_visible || 50),
        metricsWindowDays: Number(permRow.metrics_window_days || 30),
      };
    }
  }

  // 3. Classes & Custom Groups visible to user
  const classRows = db.prepare("SELECT * FROM classes ORDER BY created_at DESC").all() as Array<
    Record<string, unknown>
  >;
  const classTeacherRows = db.prepare("SELECT * FROM class_teachers").all() as Array<{
    class_id: string;
    teacher_id: string;
  }>;
  const classStudentRows = db.prepare("SELECT * FROM class_students").all() as Array<{
    class_id: string;
    student_id: string;
  }>;

  const classes = classRows
    .map((c) => {
      const id = String(c.id);
      const teacherIds = classTeacherRows.filter((ct) => ct.class_id === id).map((ct) => ct.teacher_id);
      const studentIds = classStudentRows.filter((cs) => cs.class_id === id).map((cs) => cs.student_id);
      return {
        id,
        name: String(c.name),
        level: String(c.level),
        description: String(c.description || ""),
        createdBy: String(c.created_by),
        teacherIds,
        studentIds,
      };
    })
    .filter(
      (c) =>
        superAdmin ||
        c.teacherIds.includes(user.id) ||
        c.studentIds.includes(user.id) ||
        c.createdBy === user.id
    );

  const groupRows = db.prepare("SELECT * FROM custom_groups ORDER BY created_at DESC").all() as Array<
    Record<string, unknown>
  >;
  const groupMemberRows = db.prepare("SELECT * FROM custom_group_members").all() as Array<{
    group_id: string;
    user_id: string;
  }>;

  const groups = groupRows
    .map((g) => {
      const id = String(g.id);
      const memberIds = groupMemberRows.filter((gm) => gm.group_id === id).map((gm) => gm.user_id);
      return {
        id,
        name: String(g.name),
        createdBy: String(g.created_by),
        memberIds,
      };
    })
    .filter((g) => superAdmin || g.createdBy === user.id || g.memberIds.includes(user.id));

  // 4. Speaking Club Rooms (with strict student privacy!)
  const roomRows = db
    .prepare("SELECT * FROM speaking_rooms WHERE status = 'open' ORDER BY created_at DESC")
    .all() as Array<Record<string, unknown>>;
  const roomMemberRows = db.prepare("SELECT * FROM speaking_room_members").all() as Array<{
    room_id: string;
    user_id: string;
    is_muted: number;
  }>;
  const spamRows = db
    .prepare("SELECT * FROM speaking_spam_reports ORDER BY created_at DESC")
    .all() as Array<Record<string, unknown>>;

  let activeSpeakingRoomId: string | null = null;
  let myMicMuted = true;

  const speakingRooms = roomRows
    .map((room) => {
      const id = String(room.id);
      const members = roomMemberRows.filter((m) => m.room_id === id);
      const me = members.find((m) => m.user_id === user.id);
      if (me) {
        activeSpeakingRoomId = id;
        myMicMuted = Boolean(me.is_muted);
      }

      const roomTeachers = members
        .map((m) => ({ m, u: userMap.get(m.user_id) }))
        .filter((x) => x.u && x.u.roles.includes("TEACHER"))
        .map((x) => ({
          id: x.u!.id,
          name: x.u!.name,
          avatarUrl: x.u!.avatarUrl,
          isMuted: Boolean(x.m.is_muted),
        }));

      const roomStudentsRaw = members
        .map((m) => ({ m, u: userMap.get(m.user_id) }))
        .filter((x) => x.u && !x.u.roles.includes("TEACHER"));

      // Privacy rule: Students NEVER see real names of other students in Speaking Club!
      const participants = roomStudentsRaw.map((x, idx) => ({
        id: x.u!.id,
        label: staff || x.u!.id === user.id ? x.u!.name : `Katılımcı #${idx + 1}`,
        isMe: x.u!.id === user.id,
        isMuted: Boolean(x.m.is_muted),
      }));

      // Spam reports visible ONLY to Teachers & SuperAdmin
      const spamReports = staff
        ? spamRows
            .filter((sr) => String(sr.room_id) === id)
            .map((sr) => ({
              id: String(sr.id),
              reporterName: userMap.get(String(sr.reporter_id))?.name || "Öğrenci",
              targetName: userMap.get(String(sr.target_user_id))?.name || "Öğrenci",
              reason: String(sr.reason),
              createdAt: String(sr.created_at),
            }))
        : [];

      return {
        id,
        title: String(room.title),
        topic: String(room.topic),
        level: String(room.level),
        isRecordingActive: Boolean(room.is_recording_active),
        activeCount: members.length,
        teachers: roomTeachers,
        participants,
        spamReports,
      };
    })
    .sort((a, b) => b.activeCount - a.activeCount);

  // 5. Eligible Events
  const myClassIds = new Set(classes.map((c) => c.id));
  const myGroupIds = new Set(groups.map((g) => g.id));
  const eventRows = db.prepare("SELECT * FROM events ORDER BY starts_at ASC").all() as Array<
    Record<string, unknown>
  >;
  const attendanceRows = db
    .prepare("SELECT event_id FROM event_attendances WHERE user_id = ?")
    .all(user.id) as Array<{ event_id: string }>;
  const attendedSet = new Set(attendanceRows.map((a) => a.event_id));

  const events = eventRows
    .map((e) => {
      let customIds: string[] = [];
      try {
        customIds = JSON.parse(String(e.audience_student_ids_json || "[]"));
      } catch {
        customIds = [];
      }
      return {
        id: String(e.id),
        title: String(e.title),
        description: String(e.description),
        topic: String(e.topic) as "GAME" | "FILM" | "SPEAKING_CLUB" | "LESSON",
        delivery: String(e.delivery) as "INTERNAL_GAME" | "SPEAKING_ROOM" | "GOOGLE_MEET",
        targetLink: String(e.target_link),
        coverImageUrl: e.cover_image_url ? String(e.cover_image_url) : null,
        startsAt: String(e.starts_at),
        createdBy: String(e.created_by),
        creatorName: userMap.get(String(e.created_by))?.name || "Öğretmen",
        audienceScope: String(e.audience_scope),
        audienceClassId: e.audience_class_id ? String(e.audience_class_id) : null,
        audienceGroupId: e.audience_group_id ? String(e.audience_group_id) : null,
        audienceStudentIds: customIds,
        homework: e.homework_title || e.homework_pdf_url
          ? {
              title: String(e.homework_title || e.homework_pdf_name || "Ders Ödevi (PDF)"),
              pdfUrl: e.homework_pdf_url ? String(e.homework_pdf_url) : null,
              pdfName: e.homework_pdf_name ? String(e.homework_pdf_name) : null,
            }
          : null,
        attended: attendedSet.has(String(e.id)),
      };
    })
    .filter((e) => {
      if (superAdmin || e.createdBy === user.id) return true;
      if (e.audienceScope === "ALL") return true;
      if (e.audienceScope === "CLASS" && e.audienceClassId && myClassIds.has(e.audienceClassId)) return true;
      if (e.audienceScope === "GROUP" && e.audienceGroupId && myGroupIds.has(e.audienceGroupId)) return true;
      if (e.audienceScope === "CUSTOM" && e.audienceStudentIds.includes(user.id)) return true;
      return false;
    });

  // 6. Game Results (My results + scope-filtered class results respecting SuperAdmin teacher permission limits!)
  const allGameRows = db
    .prepare("SELECT * FROM game_results ORDER BY created_at DESC LIMIT 200")
    .all() as Array<Record<string, unknown>>;

  const cutoffMs = Date.now() - myPermission.metricsWindowDays * 86400_000;
  const limitedStudentIds = new Set(
    visibleStudents.slice(0, myPermission.maxStudentsVisible).map((s) => s.id)
  );

  const mapGameRow = (r: Record<string, unknown>, includeMistakes: boolean) => {
    let mistakes: string[] = [];
    if (includeMistakes) {
      try {
        mistakes = JSON.parse(String(r.mistakes_json || "[]"));
      } catch {
        mistakes = [];
      }
    }
    return {
      id: String(r.id),
      userId: String(r.user_id),
      userName: userMap.get(String(r.user_id))?.name || "Öğrenci",
      gameSlug: String(r.game_slug),
      gameTitle: String(r.game_title),
      topic: String(r.topic),
      score: Number(r.score),
      totalQuestions: Number(r.total_questions),
      accuracyPct: Number(r.accuracy_pct),
      durationSeconds: Number(r.duration_seconds),
      mistakes,
      summaryText: String(r.summary_text),
      createdAt: String(r.created_at),
    };
  };

  const myGameResults = allGameRows
    .filter((r) => String(r.user_id) === user.id)
    .map((r) => mapGameRow(r, true));

  const staffGameResults =
    staff && myPermission.canViewGameMetrics
      ? allGameRows
          .filter(
            (r) =>
              limitedStudentIds.has(String(r.user_id)) &&
              new Date(String(r.created_at)).getTime() >= cutoffMs
          )
          .map((r) => mapGameRow(r, superAdmin || myPermission.canViewErrorDetails))
      : [];

  // 7. Active Ringing Lesson Call for current user
  const nowIso = new Date().toISOString();
  const ringingRow = db
    .prepare(
      `
      SELECT lc.*, u.name AS caller_name, e.delivery, e.target_link
      FROM lesson_call_receipts lcr
      JOIN lesson_calls lc ON lc.id = lcr.call_id
      JOIN users u ON u.id = lc.caller_id
      JOIN events e ON e.id = lc.event_id
      WHERE lcr.user_id = ? AND lcr.status = 'ringing' AND lc.status IN ('ringing', 'active') AND lc.expires_at > ?
      ORDER BY lc.created_at DESC
      LIMIT 1
    `
    )
    .get(user.id, nowIso) as Record<string, unknown> | undefined;

  const incomingCall = ringingRow
    ? {
        id: String(ringingRow.id),
        eventId: String(ringingRow.event_id),
        eventTitle: String(ringingRow.event_title),
        callerName: String(ringingRow.caller_name),
        delivery: String(ringingRow.delivery),
        targetLink: String(ringingRow.target_link),
        expiresAt: String(ringingRow.expires_at),
      }
    : null;

  // 8. Chat conversations list (WhatsApp-style: all Teachers + own Classes + own Groups + for Staff: scoped Students)
  const msgCountMap = new Map<string, { lastText: string; lastAt: string }>();
  const lastMsgs = db
    .prepare("SELECT scope, target_id, body, pdf_name, lesson_call_event_title, created_at FROM chat_messages ORDER BY created_at DESC LIMIT 300")
    .all() as Array<Record<string, unknown>>;

  for (const m of lastMsgs) {
    const key = `${m.scope}:${m.target_id}`;
    if (!msgCountMap.has(key)) {
      const preview = m.lesson_call_event_title
        ? `📞 Ders Çağrısı: ${m.lesson_call_event_title}`
        : m.pdf_name
          ? `📎 PDF: ${m.pdf_name}`
          : String(m.body || "");
      msgCountMap.set(key, { lastText: preview, lastAt: String(m.created_at) });
    }
  }

  const directPeers = staff
    ? [
        ...teachers.filter((t) => t.id !== user.id),
        ...visibleStudents.filter((s) => s.id !== user.id),
      ]
    : teachers.filter((t) => t.id !== user.id);

  const conversations = [
    ...directPeers.map((peer) => {
      const targetKey = makeDirectTargetKey(user.id, peer.id);
      const last = msgCountMap.get(`DIRECT:${targetKey}`);
      return {
        key: `DIRECT:${peer.id}`,
        scope: "DIRECT" as const,
        targetId: peer.id,
        name: peer.name,
        subtitle: peer.roles.includes("TEACHER") ? "Öğretmen" : `Öğrenci · ${peer.targetLevel}`,
        avatarUrl: peer.avatarUrl,
        isOnline: peer.isOnline,
        lastMessage: last?.lastText || null,
        lastAt: last?.lastAt || null,
      };
    }),
    ...classes.map((cls) => {
      const last = msgCountMap.get(`CLASS:${cls.id}`);
      return {
        key: `CLASS:${cls.id}`,
        scope: "CLASS" as const,
        targetId: cls.id,
        name: cls.name,
        subtitle: `Sınıf · ${cls.studentIds.length} öğrenci`,
        avatarUrl: null,
        isOnline: true,
        lastMessage: last?.lastText || null,
        lastAt: last?.lastAt || null,
      };
    }),
    ...groups.map((grp) => {
      const last = msgCountMap.get(`GROUP:${grp.id}`);
      return {
        key: `GROUP:${grp.id}`,
        scope: "GROUP" as const,
        targetId: grp.id,
        name: grp.name,
        subtitle: `Özel Grup · ${grp.memberIds.length} üye`,
        avatarUrl: null,
        isOnline: true,
        lastMessage: last?.lastText || null,
        lastAt: last?.lastAt || null,
      };
    }),
  ];

  // 9. Recent personal activity logs
  const myLogs = db
    .prepare("SELECT id, event_type, details, created_at FROM activity_logs WHERE user_id = ? ORDER BY created_at DESC LIMIT 10")
    .all(user.id) as Array<{ id: string; event_type: string; details: string; created_at: string }>;

  return NextResponse.json({
    user,
    permissions: myPermission,
    speakingRooms,
    activeSpeakingRoomId,
    myMicMuted,
    events,
    classes,
    groups,
    teachers,
    visibleStudents,
    myGameResults,
    staffGameResults,
    conversations,
    incomingCall,
    recentLogs: myLogs,
  });
}
