import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

/**
 * LangRoom Persistent SQLite Database Engine (Node 22+/26 native node:sqlite)
 * Stores real users, sessions, classes, groups, speaking rooms, spam recordings,
 * events, PDF assignments, game attempts/mistakes, WhatsApp-style messages,
 * lesson calls, teacher permissions, and immutable activity logs on disk.
 */

const DATA_DIR = path.join(process.cwd(), ".data");
const DB_PATH = path.join(DATA_DIR, "langroom.sqlite");

let dbInstance: DatabaseSync | null = null;

export function hashPasswordSync(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${derived}`;
}

export function verifyPasswordSync(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, salt, hexKey] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(hexKey, "hex");
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

function initSchema(db: DatabaseSync) {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      name TEXT NOT NULL,
      roles_json TEXT NOT NULL DEFAULT '["STUDENT"]',
      avatar_url TEXT,
      target_level TEXT NOT NULL DEFAULT 'B1',
      target_language TEXT NOT NULL DEFAULT 'English (British)',
      three_month_goal TEXT NOT NULL DEFAULT 'Günlük konuşma akıcılığını artırmak',
      streak_days INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'active',
      last_seen_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS auth_sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL UNIQUE,
      ip TEXT,
      user_agent TEXT,
      created_at TEXT NOT NULL,
      last_used_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      revoked_at TEXT
    );

    CREATE TABLE IF NOT EXISTS login_attempts (
      key TEXT PRIMARY KEY,
      attempts INTEGER NOT NULL DEFAULT 0,
      locked_until TEXT
    );

    CREATE TABLE IF NOT EXISTS teacher_permissions (
      teacher_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      profile_name TEXT NOT NULL DEFAULT 'Standard',
      can_view_game_metrics INTEGER NOT NULL DEFAULT 1,
      can_view_speaking_stats INTEGER NOT NULL DEFAULT 1,
      can_view_error_details INTEGER NOT NULL DEFAULT 1,
      can_send_pdf INTEGER NOT NULL DEFAULT 1,
      can_start_lesson_call INTEGER NOT NULL DEFAULT 1,
      max_students_visible INTEGER NOT NULL DEFAULT 100,
      metrics_window_days INTEGER NOT NULL DEFAULT 30,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS classes (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      level TEXT NOT NULL DEFAULT 'B1',
      description TEXT,
      created_by TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS class_teachers (
      class_id TEXT NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
      teacher_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      PRIMARY KEY (class_id, teacher_id)
    );

    CREATE TABLE IF NOT EXISTS class_students (
      class_id TEXT NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
      student_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      joined_at TEXT NOT NULL,
      PRIMARY KEY (class_id, student_id)
    );

    CREATE TABLE IF NOT EXISTS custom_groups (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      created_by TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS custom_group_members (
      group_id TEXT NOT NULL REFERENCES custom_groups(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      PRIMARY KEY (group_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS speaking_rooms (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      topic TEXT NOT NULL,
      level TEXT NOT NULL DEFAULT 'B1',
      created_by TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      is_recording_active INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'open',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS speaking_room_members (
      room_id TEXT NOT NULL REFERENCES speaking_rooms(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      is_muted INTEGER NOT NULL DEFAULT 1,
      joined_at TEXT NOT NULL,
      PRIMARY KEY (room_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS speaking_spam_reports (
      id TEXT PRIMARY KEY,
      room_id TEXT NOT NULL REFERENCES speaking_rooms(id) ON DELETE CASCADE,
      reporter_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      target_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      reason TEXT NOT NULL,
      recording_started INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS events (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      topic TEXT NOT NULL CHECK (topic IN ('GAME', 'FILM', 'SPEAKING_CLUB', 'LESSON')),
      delivery TEXT NOT NULL CHECK (delivery IN ('INTERNAL_GAME', 'SPEAKING_ROOM', 'GOOGLE_MEET')),
      target_link TEXT NOT NULL,
      cover_image_url TEXT,
      starts_at TEXT NOT NULL,
      created_by TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      audience_scope TEXT NOT NULL DEFAULT 'ALL' CHECK (audience_scope IN ('ALL', 'CLASS', 'GROUP', 'CUSTOM')),
      audience_class_id TEXT REFERENCES classes(id) ON DELETE SET NULL,
      audience_group_id TEXT REFERENCES custom_groups(id) ON DELETE SET NULL,
      audience_student_ids_json TEXT NOT NULL DEFAULT '[]',
      homework_title TEXT,
      homework_pdf_url TEXT,
      homework_pdf_name TEXT,
      status TEXT NOT NULL DEFAULT 'scheduled',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS event_attendances (
      event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      joined_at TEXT NOT NULL,
      PRIMARY KEY (event_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS game_results (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      game_slug TEXT NOT NULL,
      game_title TEXT NOT NULL,
      topic TEXT NOT NULL,
      score INTEGER NOT NULL,
      total_questions INTEGER NOT NULL,
      accuracy_pct INTEGER NOT NULL,
      duration_seconds INTEGER NOT NULL,
      mistakes_json TEXT NOT NULL DEFAULT '[]',
      summary_text TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS chat_messages (
      id TEXT PRIMARY KEY,
      scope TEXT NOT NULL CHECK (scope IN ('DIRECT', 'GROUP', 'CLASS', 'EVENT')),
      target_id TEXT NOT NULL,
      sender_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      receiver_id TEXT REFERENCES users(id) ON DELETE CASCADE,
      body TEXT,
      pdf_url TEXT,
      pdf_name TEXT,
      pdf_size TEXT,
      lesson_call_id TEXT,
      lesson_call_event_id TEXT,
      lesson_call_event_title TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS lesson_calls (
      id TEXT PRIMARY KEY,
      event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      event_title TEXT NOT NULL,
      caller_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      scope TEXT NOT NULL CHECK (scope IN ('DIRECT', 'GROUP', 'CLASS')),
      target_id TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'ringing' CHECK (status IN ('ringing', 'active', 'ended')),
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS lesson_call_receipts (
      call_id TEXT NOT NULL REFERENCES lesson_calls(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      status TEXT NOT NULL DEFAULT 'ringing' CHECK (status IN ('ringing', 'answered', 'declined', 'missed')),
      updated_at TEXT NOT NULL,
      PRIMARY KEY (call_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS activity_logs (
      id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      user_name TEXT NOT NULL,
      user_roles TEXT NOT NULL,
      event_type TEXT NOT NULL,
      details TEXT NOT NULL,
      ip TEXT,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_chat_messages_scope ON chat_messages(scope, target_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_activity_logs_created ON activity_logs(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_game_results_user ON game_results(user_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_lesson_call_receipts_user ON lesson_call_receipts(user_id, status);
  `);
}

function seedInitialDataIfEmpty(db: DatabaseSync) {
  const countRow = db.prepare("SELECT COUNT(*) as cnt FROM users").get() as { cnt: number };
  if (countRow.cnt > 0) return;

  const now = new Date().toISOString();
  const hoursAgo = (h: number) => new Date(Date.now() - h * 3600_000).toISOString();
  const hoursLater = (h: number) => new Date(Date.now() + h * 3600_000).toISOString();

  // Default secure passwords (scrypt hashed) for initial institutional accounts
  const adminHash = hashPasswordSync("Admin123!");
  const teacherHash = hashPasswordSync("Teacher123!");
  const studentHash = hashPasswordSync("Student123!");

  const insertUser = db.prepare(`
    INSERT INTO users (id, email, password_hash, name, roles_json, target_level, target_language, three_month_goal, streak_days, status, last_seen_at, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)
  `);

  insertUser.run(
    "u-admin",
    "admin@langroom.app",
    adminHash,
    "Selin Kaya (SuperAdmin)",
    JSON.stringify(["SUPER_ADMIN", "TEACHER"]),
    "C2",
    "English (British)",
    "Platform kalitesini ve sınıf performansını yönetmek",
    14,
    now,
    hoursAgo(240)
  );
  insertUser.run(
    "u-teacher-1",
    "teacher@langroom.app",
    teacherHash,
    "Emre Aydın",
    JSON.stringify(["TEACHER"]),
    "C2",
    "English (British)",
    "B1-A ve B2-Pro sınıflarını akıcı konuşmaya taşımak",
    9,
    now,
    hoursAgo(200)
  );
  insertUser.run(
    "u-teacher-2",
    "claire@langroom.app",
    teacherHash,
    "Claire Bennett",
    JSON.stringify(["TEACHER"]),
    "C2",
    "English (American)",
    "Speaking Club ve dinleme atölyelerini yönetmek",
    11,
    hoursAgo(1),
    hoursAgo(190)
  );
  insertUser.run(
    "u-student-1",
    "fatih@langroom.app",
    studentHash,
    "Fatih Yılmaz",
    JSON.stringify(["STUDENT"]),
    "B2",
    "English (American)",
    "3 ayda iş görüşmelerinde akıcı İngilizce konuşmak",
    5,
    now,
    hoursAgo(120)
  );
  insertUser.run(
    "u-student-2",
    "zeynep@langroom.app",
    studentHash,
    "Zeynep Demir",
    JSON.stringify(["STUDENT"]),
    "B1",
    "English (British)",
    "IELTS Speaking bölümünden 7.0 almak",
    7,
    hoursAgo(1),
    hoursAgo(110)
  );
  insertUser.run(
    "u-student-3",
    "kaan@langroom.app",
    studentHash,
    "Kaan Özkan",
    JSON.stringify(["STUDENT"]),
    "A2",
    "English (American)",
    "Günlük seyahat konuşmalarını rahatça yapmak",
    3,
    hoursAgo(2),
    hoursAgo(95)
  );
  insertUser.run(
    "u-student-4",
    "elif@langroom.app",
    studentHash,
    "Elif Şahin",
    JSON.stringify(["STUDENT"]),
    "C1",
    "English (British)",
    "Akademik sunumları hatasız yapmak",
    12,
    hoursAgo(3),
    hoursAgo(90)
  );

  // Teacher permissions
  const insertPerm = db.prepare(`
    INSERT INTO teacher_permissions (teacher_id, profile_name, can_view_game_metrics, can_view_speaking_stats, can_view_error_details, can_send_pdf, can_start_lesson_call, max_students_visible, metrics_window_days, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertPerm.run("u-admin", "Lead", 1, 1, 1, 1, 1, 500, 365, now);
  insertPerm.run("u-teacher-1", "Standard", 1, 1, 1, 1, 1, 50, 30, now);
  insertPerm.run("u-teacher-2", "Junior", 1, 1, 0, 1, 1, 20, 14, now);

  // Classes
  const insertClass = db.prepare(
    "INSERT INTO classes (id, name, level, description, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?)"
  );
  insertClass.run("cls-b1-a", "B1-A Akşam Grubu", "B1", "Haftada 3 gün konuşma ve dilbilgisi sınıfı", "u-teacher-1", hoursAgo(150));
  insertClass.run("cls-b2-pro", "B2 Business Pro", "B2", "İş İngilizcesi ve sunum odaklı ileri sınıf", "u-teacher-2", hoursAgo(140));

  db.prepare("INSERT INTO class_teachers (class_id, teacher_id) VALUES (?, ?)").run("cls-b1-a", "u-teacher-1");
  db.prepare("INSERT INTO class_teachers (class_id, teacher_id) VALUES (?, ?)").run("cls-b2-pro", "u-teacher-2");

  const insertStudentClass = db.prepare("INSERT INTO class_students (class_id, student_id, joined_at) VALUES (?, ?, ?)");
  insertStudentClass.run("cls-b1-a", "u-student-1", hoursAgo(120));
  insertStudentClass.run("cls-b1-a", "u-student-2", hoursAgo(110));
  insertStudentClass.run("cls-b1-a", "u-student-3", hoursAgo(95));
  insertStudentClass.run("cls-b2-pro", "u-student-4", hoursAgo(90));

  // Custom group (cross-class mix)
  db.prepare("INSERT INTO custom_groups (id, name, created_by, created_at) VALUES (?, ?, ?, ?)").run(
    "grp-ielts",
    "IELTS Speaking Sprint",
    "u-teacher-1",
    hoursAgo(70)
  );
  db.prepare("INSERT INTO custom_group_members (group_id, user_id) VALUES (?, ?)").run("grp-ielts", "u-student-1");
  db.prepare("INSERT INTO custom_group_members (group_id, user_id) VALUES (?, ?)").run("grp-ielts", "u-student-2");
  db.prepare("INSERT INTO custom_group_members (group_id, user_id) VALUES (?, ?)").run("grp-ielts", "u-student-4");

  // Speaking Rooms
  const insertRoom = db.prepare(
    "INSERT INTO speaking_rooms (id, title, topic, level, created_by, is_recording_active, status, created_at) VALUES (?, ?, ?, ?, ?, 0, 'open', ?)"
  );
  insertRoom.run("room-coffee", "Morning Coffee & Daily English", "Ordering food, small talk & daily routines", "B1", "u-teacher-1", hoursAgo(4));
  insertRoom.run("room-interview", "Tech & Job Interview Clinic", "Behavioral questions & STAR method answers", "B2", "u-teacher-2", hoursAgo(3));
  insertRoom.run("room-movies", "Cinema & Storytelling Lounge", "Discussing favorite plots, genres & reviews", "B1", "u-teacher-1", hoursAgo(2));
  insertRoom.run("room-travel", "Airport & Travel Survival", "Check-in, hotel issues & asking for directions", "A2", "u-teacher-2", hoursAgo(1));

  const insertMember = db.prepare("INSERT INTO speaking_room_members (room_id, user_id, is_muted, joined_at) VALUES (?, ?, ?, ?)");
  insertMember.run("room-coffee", "u-teacher-1", 0, hoursAgo(1));
  insertMember.run("room-coffee", "u-student-2", 1, hoursAgo(1));
  insertMember.run("room-coffee", "u-student-3", 1, hoursAgo(1));
  insertMember.run("room-interview", "u-teacher-2", 0, hoursAgo(1));
  insertMember.run("room-interview", "u-student-4", 1, hoursAgo(1));
  insertMember.run("room-movies", "u-teacher-1", 0, hoursAgo(1));
  insertMember.run("room-travel", "u-teacher-2", 0, hoursAgo(1));

  // Events (4 distinct topics with default SVGs)
  const insertEvent = db.prepare(`
    INSERT INTO events (id, title, description, topic, delivery, target_link, cover_image_url, starts_at, created_by, audience_scope, audience_class_id, audience_group_id, audience_student_ids_json, homework_title, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'scheduled', ?)
  `);
  insertEvent.run(
    "evt-past-lesson",
    "Simple Past & Storytelling Canlı Dersi",
    "Düzensiz fiiller, hikaye anlatımı ve canlı Google Meet pratik oturumu.",
    "LESSON",
    "GOOGLE_MEET",
    "https://meet.google.com/abc-defg-hij",
    "/assets/event-defaults/lesson.svg",
    hoursLater(2),
    "u-teacher-1",
    "CLASS",
    "cls-b1-a",
    null,
    "[]",
    "Simple Past Worksheet (PDF)",
    hoursAgo(24)
  );
  insertEvent.run(
    "evt-speaking-night",
    "B1/B2 Akşam Speaking Club Buluşması",
    "Konu: Modern çalışma hayatı ve uzaktan çalışma kültürü.",
    "SPEAKING_CLUB",
    "SPEAKING_ROOM",
    "room-coffee",
    "/assets/event-defaults/speaking.svg",
    hoursLater(5),
    "u-teacher-1",
    "ALL",
    null,
    null,
    "[]",
    null,
    hoursAgo(20)
  );
  insertEvent.run(
    "evt-film-club",
    "Film Analiz Kulübü: The Pursuit of Happyness",
    "Seçili sahneler üzerinden deyimler, tonlama ve doğal Amerikan İngilizcesi analizi.",
    "FILM",
    "GOOGLE_MEET",
    "https://meet.google.com/xyz-uvwx-rst",
    "/assets/event-defaults/film.svg",
    hoursLater(26),
    "u-teacher-2",
    "GROUP",
    null,
    "grp-ielts",
    "[]",
    "Film Vocabulary Notes",
    hoursAgo(18)
  );
  insertEvent.run(
    "evt-game-battle",
    "Haftalık Quiz Battle & Kelime Turnuvası",
    "Simple Past ve Phrasal Verbs hız yarışması — en yüksek puan liderlik tablosuna işlenir.",
    "GAME",
    "INTERNAL_GAME",
    "quiz-battle",
    "/assets/event-defaults/game.svg",
    hoursLater(8),
    "u-teacher-1",
    "CUSTOM",
    null,
    null,
    JSON.stringify(["u-student-1", "u-student-2", "u-student-3", "u-student-4"]),
    null,
    hoursAgo(12)
  );

  // Realistic initial game metrics
  const insertGame = db.prepare(`
    INSERT INTO game_results (id, user_id, game_slug, game_title, topic, score, total_questions, accuracy_pct, duration_seconds, mistakes_json, summary_text, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertGame.run(
    "gr-1",
    "u-student-1",
    "quiz-battle",
    "Quiz Battle — Simple Past",
    "Simple Past",
    5,
    10,
    50,
    145,
    JSON.stringify(["go -> went", "buy -> bought", "teach -> taught", "catch -> caught", "write -> wrote"]),
    "Fatih Yılmaz Simple Past konusunda 5/10 yaptı",
    hoursAgo(10)
  );
  insertGame.run(
    "gr-2",
    "u-student-1",
    "word-match",
    "Word Match — Phrasal Verbs",
    "Phrasal Verbs",
    4,
    5,
    80,
    78,
    JSON.stringify(["put off"]),
    "Fatih Yılmaz Phrasal Verbs konusunda 4/5 yaptı",
    hoursAgo(6)
  );
  insertGame.run(
    "gr-3",
    "u-student-2",
    "quiz-battle",
    "Quiz Battle — Simple Past",
    "Simple Past",
    8,
    10,
    80,
    112,
    JSON.stringify(["bring -> brought", "think -> thought"]),
    "Zeynep Demir Simple Past konusunda 8/10 yaptı",
    hoursAgo(8)
  );
  insertGame.run(
    "gr-4",
    "u-student-3",
    "sentence-builder",
    "Sentence Builder",
    "Sentence Structure",
    3,
    4,
    75,
    95,
    JSON.stringify(["Passive Voice word order"]),
    "Kaan Özkan Sentence Structure konusunda 3/4 yaptı",
    hoursAgo(5)
  );
  insertGame.run(
    "gr-5",
    "u-student-4",
    "listening-challenge",
    "Listening Challenge",
    "Listening Comprehension",
    4,
    4,
    100,
    88,
    JSON.stringify([]),
    "Elif Şahin Listening Comprehension konusunda 4/4 yaptı",
    hoursAgo(3)
  );

  // Initial chat messages
  const insertMsg = db.prepare(`
    INSERT INTO chat_messages (id, scope, target_id, sender_id, receiver_id, body, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  insertMsg.run(
    "msg-1",
    "DIRECT",
    "u-student-1:u-teacher-1",
    "u-teacher-1",
    "u-student-1",
    "Merhaba Fatih! Simple Past oyununda 5/10 yapmışsın, bugünkü canlı derste düzensiz fiillerin üzerinden geçelim.",
    hoursAgo(4)
  );
  insertMsg.run(
    "msg-2",
    "CLASS",
    "cls-b1-a",
    "u-teacher-1",
    null,
    "B1-A sınıfı merhaba! Bu akşamki dersten önce etkinlik kartındaki ödevi incelemeyi unutmayın.",
    hoursAgo(3)
  );

  // Initial activity logs
  const insertLog = db.prepare(`
    INSERT INTO activity_logs (id, user_id, user_name, user_roles, event_type, details, ip, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertLog.run("log-1", "u-student-1", "Fatih Yılmaz", "STUDENT", "GAME_COMPLETED", "Fatih Yılmaz Simple Past konusunda 5/10 yaptı (145 sn)", "127.0.0.1", hoursAgo(10));
  insertLog.run("log-2", "u-student-2", "Zeynep Demir", "STUDENT", "SPEAKING_JOIN", "Morning Coffee & Daily English odasına katıldı", "127.0.0.1", hoursAgo(4));
  insertLog.run("log-3", "u-teacher-1", "Emre Aydın", "TEACHER", "EVENT_CREATED", "Simple Past & Storytelling Canlı Dersi oluşturuldu (B1-A)", "127.0.0.1", hoursAgo(24));
  insertLog.run("log-4", "u-admin", "Selin Kaya (SuperAdmin)", "SUPER_ADMIN,TEACHER", "PERMISSION_UPDATED", "Emre Aydın için Standard öğretmen izin profili atandı", "127.0.0.1", hoursAgo(30));
}

export function getDb(): DatabaseSync {
  if (!dbInstance) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    dbInstance = new DatabaseSync(DB_PATH);
    initSchema(dbInstance);
    seedInitialDataIfEmpty(dbInstance);
  }
  return dbInstance;
}

export function makeDirectTargetKey(userA: string, userB: string): string {
  return [userA, userB].sort().join(":");
}
