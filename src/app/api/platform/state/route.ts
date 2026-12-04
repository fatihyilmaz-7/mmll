import { NextResponse } from "next/server";
import { isExemptFromStudentRank } from "@/lib/ranks";
import { parseEventDescMeta, parseRoomTopicMeta } from "@/lib/supabase/room-meta";
import {
  getDbClient,
  getScopedStudentIds,
  getSessionPlatformUser,
  hasRole,
  isStaff,
  isSuperAdmin,
  makeDirectTargetKey,
  type PlatformRole,
} from "@/lib/supabase/platform-db";

const ONLINE_THRESHOLD_MS = 5 * 60_000;

function isRecentlyOnline(lastSeenIso: string | null | undefined): boolean {
  if (!lastSeenIso) return false;
  return Date.now() - new Date(lastSeenIso).getTime() < ONLINE_THRESHOLD_MS;
}

export async function GET() {
  const user = await getSessionPlatformUser();
  if (!user) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  const db = getDbClient();
  const staff = isStaff(user);
  const superAdmin = isSuperAdmin(user);
  const scopedStudentIds = await getScopedStudentIds(user);
  const scopedSet = new Set(scopedStudentIds);

  // Parallel fetch from Supabase PostgreSQL
  const [
    usersRes,
    rolesRes,
    permRes,
    classesRes,
    classTeachersRes,
    classStudentsRes,
    groupsRes,
    groupMembersRes,
    roomsRes,
    roomMembersRes,
    spamRes,
    eventsRes,
    attendancesRes,
    submissionsRes,
    myGamesRes,
    vocabRes,
    lessonProgRes,
    callsRes,
    logsRes,
  ] = await Promise.all([
    db
      .from("users")
      .select(
        "id, email, display_name, avatar_url, target_level, current_level, xp_points, streak_days, status, last_seen_at"
      )
      .eq("status", "active")
      .order("display_name", { ascending: true }),
    db.from("user_roles").select("user_id, role"),
    hasRole(user, "TEACHER") && !superAdmin
      ? db.from("teacher_permissions").select("*").eq("teacher_id", user.id).maybeSingle()
      : Promise.resolve({ data: null }),
    db.from("classes").select("*").order("created_at", { ascending: false }),
    db.from("class_teachers").select("class_id, teacher_id"),
    db.from("class_students").select("class_id, student_id"),
    db.from("custom_groups").select("*").order("created_at", { ascending: false }),
    db.from("custom_group_members").select("group_id, user_id"),
    db.from("speaking_rooms").select("*").eq("status", "open").order("created_at", { ascending: false }),
    db.from("speaking_room_members").select("room_id, user_id, is_muted"),
    staff
      ? db.from("speaking_spam_reports").select("*").order("created_at", { ascending: false }).limit(50)
      : Promise.resolve({ data: [] }),
    db.from("events").select("*").order("starts_at", { ascending: true }),
    db.from("event_attendances").select("event_id, user_id"),
    db.from("homework_submissions").select("*").order("submitted_at", { ascending: false }),
    db
      .from("game_results")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(100),
    db
      .from("vocabulary_mastery")
      .select("*")
      .eq("user_id", user.id)
      .order("next_review_at", { ascending: true }),
    db.from("lesson_progress").select("*").eq("user_id", user.id),
    db
      .from("lesson_call_receipts")
      .select("call_id, status, lesson_calls(*)")
      .eq("user_id", user.id)
      .eq("status", "ringing"),
    db
      .from("activity_logs")
      .select("id, event_type, details, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(20),
  ]);

  // Build role map & user directory
  const roleMap = new Map<string, PlatformRole[]>();
  for (const r of rolesRes.data || []) {
    const uid = String(r.user_id);
    const cur = roleMap.get(uid) || [];
    const role = String(r.role) as PlatformRole;
    if (!cur.includes(role)) cur.push(role);
    roleMap.set(uid, cur);
  }

  const userMap = new Map<
    string,
    {
      id: string;
      email: string;
      name: string;
      roles: PlatformRole[];
      avatarUrl: string | null;
      targetLevel: string;
      currentLevel: string;
      xpPoints: number;
      streakDays: number;
      isOnline: boolean;
      lastSeenAt: string;
    }
  >();

  for (const r of usersRes.data || []) {
    const id = String(r.id);
    const roles = roleMap.get(id) || ["STUDENT"];
    const lastSeenAt = String(r.last_seen_at || "");
    userMap.set(id, {
      id,
      email: String(r.email || ""),
      name: String(r.display_name || r.email || "Kullanıcı"),
      roles,
      avatarUrl: r.avatar_url ? String(r.avatar_url) : null,
      targetLevel: String(r.target_level || "B1"),
      currentLevel: String(r.current_level || "A2"),
      xpPoints: Number(r.xp_points || 0),
      streakDays: Number(r.streak_days || 1),
      isOnline: id === user.id || isRecentlyOnline(lastSeenAt),
      lastSeenAt,
    });
  }

  // Staff (Teachers & SuperAdmins) need visibility over active students to set CEFR levels, XP and assign classes
  const allStudents = Array.from(userMap.values()).filter((u) => !isExemptFromStudentRank(u.roles));
  const permRow = permRes.data as Record<string, unknown> | null;
  const maxVisibleLimit = permRow ? Number(permRow.max_students_visible || 100) : superAdmin ? 1000 : 100;
  const visibleStudents = staff
    ? superAdmin
      ? allStudents
      : allStudents.slice(0, maxVisibleLimit)
    : allStudents.filter((u) => scopedSet.has(u.id));
  const studentLeaderboard = [...allStudents]
    .sort((a, b) => b.xpPoints - a.xpPoints)
    .slice(0, 10)
    .map((s) => ({
      id: s.id,
      name: s.name,
      avatarUrl: s.avatarUrl,
      xpPoints: s.xpPoints,
      currentLevel: s.currentLevel,
      targetLevel: s.targetLevel,
    }));

  const teachers = Array.from(userMap.values()).filter((u) => u.roles.includes("TEACHER"));
  const permissions = permRow
    ? {
        profileName: String(permRow.profile_name || "Standard"),
        canViewGameMetrics: Boolean(permRow.can_view_game_metrics),
        canViewSpeakingStats: Boolean(permRow.can_view_speaking_stats),
        canViewErrorDetails: Boolean(permRow.can_view_error_details),
        canSendPdf: Boolean(permRow.can_send_pdf),
        canStartLessonCall: Boolean(permRow.can_start_lesson_call),
        maxStudentsVisible: Number(permRow.max_students_visible || 100),
        metricsWindowDays: Number(permRow.metrics_window_days || 30),
      }
    : {
        profileName: superAdmin ? "Lead" : "Standard",
        canViewGameMetrics: true,
        canViewSpeakingStats: true,
        canViewErrorDetails: true,
        canSendPdf: true,
        canStartLessonCall: true,
        maxStudentsVisible: superAdmin ? 1000 : 100,
        metricsWindowDays: superAdmin ? 365 : 30,
      };

  // Classes & Groups
  const ctRows = classTeachersRes.data || [];
  const csRows = classStudentsRes.data || [];
  const classes = (classesRes.data || [])
    .map((c: Record<string, unknown>) => {
      const id = String(c.id);
      const teacherIds = ctRows
        .filter((x: { class_id: string }) => String(x.class_id) === id)
        .map((x: { teacher_id: string }) => String(x.teacher_id));
      const studentIds = csRows
        .filter((x: { class_id: string }) => String(x.class_id) === id)
        .map((x: { student_id: string }) => String(x.student_id));
      return {
        id,
        name: String(c.name),
        level: String(c.level || "B1"),
        description: String(c.description || ""),
        createdBy: String(c.created_by || ""),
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

  const gmRows = groupMembersRes.data || [];
  const groups = (groupsRes.data || [])
    .map((g: Record<string, unknown>) => {
      const id = String(g.id);
      const memberIds = gmRows
        .filter((x: { group_id: string }) => String(x.group_id) === id)
        .map((x: { user_id: string }) => String(x.user_id));
      return {
        id,
        name: String(g.name),
        createdBy: String(g.created_by || ""),
        memberIds,
      };
    })
    .filter((g) => superAdmin || g.createdBy === user.id || g.memberIds.includes(user.id));

  // Speaking Rooms (strictly anonymize other students for student viewers!)
  const rmRows = roomMembersRes.data || [];
  const srRows = (spamRes.data || []) as Array<Record<string, unknown>>;
  let activeSpeakingRoomId: string | null = null;
  let myMicMuted = true;

  const speakingRooms = (roomsRes.data || [])
    .map((room: Record<string, unknown>) => {
      const id = String(room.id);
      const members = rmRows.filter((m: { room_id: string }) => String(m.room_id) === id);
      const me = members.find((m: { user_id: string }) => String(m.user_id) === user.id);
      if (me) {
        activeSpeakingRoomId = id;
        myMicMuted = Boolean(me.is_muted);
      }

      const roomTeachers = members
        .map((m: { user_id: string; is_muted: boolean }) => ({ m, u: userMap.get(String(m.user_id)) }))
        .filter((x) => x.u && x.u.roles.includes("TEACHER"))
        .map((x) => ({
          id: x.u!.id,
          name: x.u!.name,
          avatarUrl: x.u!.avatarUrl,
          isMuted: Boolean(x.m.is_muted),
        }));

      const roomStudents = members
        .map((m: { user_id: string; is_muted: boolean }) => ({ m, u: userMap.get(String(m.user_id)) }))
        .filter((x) => x.u && !x.u.roles.includes("TEACHER"));

      const participants = roomStudents.map((x, idx) => ({
        id: x.u!.id,
        label: staff || x.u!.id === user.id ? x.u!.name : `Katılımcı #${idx + 1}`,
        isMe: x.u!.id === user.id,
        isMuted: Boolean(x.m.is_muted),
      }));

      const spamReports = staff
        ? srRows
            .filter((sr) => String(sr.room_id) === id)
            .map((sr) => ({
              id: String(sr.id),
              reporterName: userMap.get(String(sr.reporter_id))?.name || "Öğrenci",
              targetName: userMap.get(String(sr.target_user_id))?.name || "Öğrenci",
              reason: String(sr.reason),
              createdAt: String(sr.created_at),
            }))
        : [];

      const parsedRoom = parseRoomTopicMeta(
        String(room.topic || ""),
        room.meeting_url,
        room.meeting_passcode
      );

      return {
        id,
        title: String(room.title),
        topic: parsedRoom.topic,
        level: String(room.level || "B1"),
        meetingUrl: parsedRoom.meetingUrl,
        meetingPasscode: parsedRoom.meetingPasscode,
        createdBy: String(room.created_by || ""),
        isRecordingActive: Boolean(room.is_recording_active),
        activeCount: members.length,
        teachers: roomTeachers,
        participants,
        spamReports,
      };
    })
    .sort((a, b) => b.activeCount - a.activeCount);

  // Events + Homework Submissions
  const myClassIds = new Set(classes.map((c) => c.id));
  const myGroupIds = new Set(groups.map((g) => g.id));
  const attendanceRows = attendancesRes.data || [];
  const submissionRows = (submissionsRes.data || []) as Array<Record<string, unknown>>;

  const events = (eventsRes.data || [])
    .map((e: Record<string, unknown>) => {
      const id = String(e.id);
      const customIds = Array.isArray(e.audience_student_ids)
        ? (e.audience_student_ids as string[]).map(String)
        : [];
      const topicVal = String(e.topic || e.topic_type || "LESSON") as
        | "GAME"
        | "FILM"
        | "SPEAKING_CLUB"
        | "LESSON";
      const deliveryVal = String(e.delivery || e.link_kind || "GOOGLE_MEET") as
        | "INTERNAL_GAME"
        | "SPEAKING_ROOM"
        | "GOOGLE_MEET";
      const targetLinkVal = String(e.target_link || e.link_target || "");
      const createdBy = String(e.created_by || "");

      const eventSubmissions = submissionRows
        .filter((s) => String(s.event_id) === id)
        .filter((s) => superAdmin || createdBy === user.id || String(s.student_id) === user.id)
        .map((s) => ({
          id: String(s.id),
          studentId: String(s.student_id),
          studentName: userMap.get(String(s.student_id))?.name || "Öğrenci",
          answerText: String(s.answer_text || ""),
          attachmentUrl: s.attachment_url ? String(s.attachment_url) : null,
          attachmentName: s.attachment_name ? String(s.attachment_name) : null,
          grade: typeof s.grade === "number" ? s.grade : null,
          teacherFeedback: s.teacher_feedback ? String(s.teacher_feedback) : null,
          submittedAt: String(s.submitted_at),
        }));

      const participantCount = attendanceRows.filter(
        (a: { event_id: string }) => String(a.event_id) === id
      ).length;
      const attended = attendanceRows.some(
        (a: { event_id: string; user_id: string }) =>
          String(a.event_id) === id && String(a.user_id) === user.id
      );

      const parsedEvtDesc = parseEventDescMeta(
        String(e.description || ""),
        e.meeting_passcode
      );

      return {
        id,
        title: String(e.title),
        description: parsedEvtDesc.description,
        topic: topicVal,
        delivery: deliveryVal,
        targetLink: targetLinkVal,
        meetingPasscode: parsedEvtDesc.meetingPasscode,
        coverImageUrl: e.cover_image_url ? String(e.cover_image_url) : null,
        startsAt: String(e.starts_at),
        status: String(e.status || "scheduled"),
        createdBy,
        creatorName: userMap.get(createdBy)?.name || "Eğitmen",
        audienceScope: String(e.audience_scope || "ALL"),
        audienceClassId: e.audience_class_id ? String(e.audience_class_id) : null,
        audienceGroupId: e.audience_group_id ? String(e.audience_group_id) : null,
        audienceStudentIds: customIds,
        homework: e.homework_title
          ? {
              title: String(e.homework_title),
              pdfUrl: e.homework_pdf_url ? String(e.homework_pdf_url) : null,
              pdfName: e.homework_pdf_name ? String(e.homework_pdf_name) : null,
            }
          : null,
        submissions: eventSubmissions,
        participantCount,
        attended,
        canManage: superAdmin || createdBy === user.id,
      };
    })
    .filter((evt) => {
      if (superAdmin || evt.createdBy === user.id) return true;
      if (evt.status === "cancelled") return false;
      if (evt.audienceScope === "ALL") return true;
      if (evt.audienceScope === "CLASS" && evt.audienceClassId) {
        return myClassIds.has(evt.audienceClassId);
      }
      if (evt.audienceScope === "GROUP" && evt.audienceGroupId) {
        return myGroupIds.has(evt.audienceGroupId);
      }
      if (evt.audienceScope === "CUSTOM") {
        return evt.audienceStudentIds.includes(user.id);
      }
      return false;
    });

  // Game Results (personal + scoped staff results)
  const mapGameRow = (g: Record<string, unknown>) => ({
    id: String(g.id),
    userId: String(g.user_id),
    userName: userMap.get(String(g.user_id))?.name || user.name,
    gameSlug: String(g.game_slug),
    gameTitle: String(g.game_title),
    topic: String(g.topic),
    cefrLevel: String(g.cefr_level || "B1"),
    score: Number(g.score || 0),
    totalQuestions: Number(g.total_questions || 1),
    accuracyPct: Number(g.accuracy_pct || 0),
    durationSeconds: Number(g.duration_seconds || 1),
    mistakes: Array.isArray(g.mistakes) ? (g.mistakes as string[]).map(String) : [],
    summaryText: String(g.summary_text || ""),
    createdAt: String(g.created_at),
  });

  const myGameResults = (myGamesRes.data || []).map(mapGameRow);

  let staffGameResults: ReturnType<typeof mapGameRow>[] = [];
  if (staff && permissions.canViewGameMetrics && scopedStudentIds.length > 0) {
    const windowStart = new Date(
      Date.now() - permissions.metricsWindowDays * 24 * 3600_000
    ).toISOString();
    const { data: staffRows } = await db
      .from("game_results")
      .select("*")
      .in("user_id", scopedStudentIds.slice(0, permissions.maxStudentsVisible))
      .gte("created_at", windowStart)
      .order("created_at", { ascending: false })
      .limit(150);

    staffGameResults = (staffRows || []).map((row: Record<string, unknown>) => {
      const mapped = mapGameRow(row);
      if (!permissions.canViewErrorDetails && !superAdmin) {
        mapped.mistakes = [];
      }
      return mapped;
    });
  }

  // Conversations list (Teachers + Classes + Groups + Scoped Students for staff)
  const { data: recentChatRows } = await db
    .from("chat_messages")
    .select("scope, target_id, body, pdf_name, created_at")
    .order("created_at", { ascending: false })
    .limit(250);

  const lastMsgMap = new Map<string, { text: string; at: string }>();
  for (const m of recentChatRows || []) {
    const key = `${m.scope}:${m.target_id}`;
    if (!lastMsgMap.has(key)) {
      lastMsgMap.set(key, {
        text: String(m.body || (m.pdf_name ? `PDF: ${m.pdf_name}` : "Mesaj")),
        at: String(m.created_at),
      });
    }
  }

  const conversations: Array<{
    key: string;
    scope: "DIRECT" | "CLASS" | "GROUP";
    targetId: string;
    name: string;
    subtitle: string;
    avatarUrl: string | null;
    isOnline: boolean;
    lastMessage: string | null;
    lastAt: string | null;
  }> = [];

  // Direct conversations with teachers (for everyone except self)
  for (const t of teachers) {
    if (t.id === user.id) continue;
    const directKey = makeDirectTargetKey(user.id, t.id);
    const last = lastMsgMap.get(`DIRECT:${directKey}`);
    conversations.push({
      key: `DIRECT:${t.id}`,
      scope: "DIRECT",
      targetId: t.id,
      name: t.name,
      subtitle: "Eğitmen",
      avatarUrl: t.avatarUrl,
      isOnline: t.isOnline,
      lastMessage: last?.text || null,
      lastAt: last?.at || null,
    });
  }

  // Staff can also DM their scoped students directly
  if (staff) {
    for (const s of visibleStudents) {
      if (s.id === user.id || conversations.some((c) => c.key === `DIRECT:${s.id}`)) continue;
      const directKey = makeDirectTargetKey(user.id, s.id);
      const last = lastMsgMap.get(`DIRECT:${directKey}`);
      conversations.push({
        key: `DIRECT:${s.id}`,
        scope: "DIRECT",
        targetId: s.id,
        name: s.name,
        subtitle: `Öğrenci · ${s.targetLevel}`,
        avatarUrl: s.avatarUrl,
        isOnline: s.isOnline,
        lastMessage: last?.text || null,
        lastAt: last?.at || null,
      });
    }
  }

  for (const c of classes) {
    const last = lastMsgMap.get(`CLASS:${c.id}`);
    conversations.push({
      key: `CLASS:${c.id}`,
      scope: "CLASS",
      targetId: c.id,
      name: c.name,
      subtitle: `Sınıf · ${c.level} (${c.studentIds.length} öğrenci)`,
      avatarUrl: null,
      isOnline: true,
      lastMessage: last?.text || null,
      lastAt: last?.at || null,
    });
  }

  for (const g of groups) {
    const last = lastMsgMap.get(`GROUP:${g.id}`);
    conversations.push({
      key: `GROUP:${g.id}`,
      scope: "GROUP",
      targetId: g.id,
      name: g.name,
      subtitle: `Özel Grup · ${g.memberIds.length} üye`,
      avatarUrl: null,
      isOnline: true,
      lastMessage: last?.text || null,
      lastAt: last?.at || null,
    });
  }

  // Active incoming Lesson Call
  let incomingCall: {
    id: string;
    eventId: string;
    eventTitle: string;
    callerName: string;
    delivery: string;
    targetLink: string;
    expiresAt: string;
  } | null = null;

  for (const receipt of (callsRes.data || []) as Array<Record<string, unknown>>) {
    const callObj = Array.isArray(receipt.lesson_calls)
      ? receipt.lesson_calls[0]
      : receipt.lesson_calls;
    if (!callObj) continue;
    const c = callObj as Record<string, unknown>;
    const expiresAt = String(c.expires_at || "");
    if (new Date(expiresAt).getTime() > Date.now() && String(c.status) === "ringing") {
      const matchedEvt = events.find((e) => e.id === String(c.event_id));
      incomingCall = {
        id: String(c.id),
        eventId: String(c.event_id),
        eventTitle: String(c.event_title),
        callerName: userMap.get(String(c.caller_id))?.name || "Eğitmen",
        delivery: matchedEvt?.delivery || "GOOGLE_MEET",
        targetLink: matchedEvt?.targetLink || "/events",
        expiresAt,
      };
      break;
    }
  }

  const vocabulary = (vocabRes.data || []).map((v: Record<string, unknown>) => ({
    word: String(v.word),
    translation: String(v.translation || ""),
    exampleSentence: String(v.example_sentence || ""),
    cefrLevel: String(v.cefr_level || "B1"),
    masteryScore: Number(v.mastery_score || 0),
    reviewCount: Number(v.review_count || 1),
    nextReviewAt: String(v.next_review_at || new Date().toISOString()),
  }));

  const completedLessons = (lessonProgRes.data || []).map((lp: Record<string, unknown>) => ({
    lessonSlug: String(lp.lesson_slug),
    cefrLevel: String(lp.cefr_level || "B1"),
    score: Number(lp.score || 0),
    maxScore: Number(lp.max_score || 100),
    completedAt: String(lp.completed_at),
  }));

  return NextResponse.json({
    user,
    permissions,
    speakingRooms,
    activeSpeakingRoomId,
    myMicMuted,
    events,
    classes,
    groups,
    teachers,
    visibleStudents,
    studentLeaderboard,
    myGameResults,
    staffGameResults,
    vocabulary,
    completedLessons,
    conversations,
    incomingCall,
    recentLogs: (logsRes.data || []).map((l: Record<string, unknown>) => ({
      id: String(l.id),
      event_type: String(l.event_type),
      details: String(l.details),
      created_at: String(l.created_at),
    })),
  });
}
