#!/usr/bin/env node
/**
 * RLS / Migration Doğrulama (T-0053 — P2 kapanışı)
 *
 * Veritabanı gerektirmeden migration dosyaları üzerinde şunları denetler:
 *  1. Kritik tablolarda `ENABLE ROW LEVEL SECURITY` var mı?
 *  2. Bu tabloların en az bir `CREATE POLICY` kaydı var mı?
 *  3. Recursion-safe SECURITY DEFINER yardımcıları tanımlı mı?
 *  4. Junior/Standard/Lead izin şablonları tohumlanmış mı?
 *  5. classes/groups constraint ve FK bağlantıları mevcut mu?
 *
 * Kullanım: npm run verify:rls
 */
import { readdirSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const migrationsDir = join(root, "supabase", "migrations");

const files = readdirSync(migrationsDir)
  .filter((file) => file.endsWith(".sql"))
  .sort();

if (files.length === 0) {
  console.error("❌ Migration dosyası bulunamadı.");
  process.exit(1);
}

const sql = files.map((file) => readFileSync(join(migrationsDir, file), "utf8")).join("\n");

const REQUIRED_RLS_TABLES = [
  "users",
  "user_roles",
  "student_profiles",
  "teacher_profiles",
  "teacher_permission_profiles",
  "invitations",
  "auth_sessions",
  "mfa_backup_codes",
  "system_settings",
  "audit_logs",
  "activity_events",
  "classes",
  "class_teachers",
  "class_students",
  "groups",
  "group_members",
  "conversations",
  "conversation_members",
  "messages",
  "files",
  "notifications",
  "push_subscriptions",
  "notification_preferences",
  "events",
  "event_participants",
  "event_audiences",
  "event_assignments",
  "event_assignment_submissions",
  "event_reminders",
  "speaking_rooms",
  "speaking_room_presence",
  "speaking_room_pseudonyms",
  "spam_reports",
  "room_recordings",
  "lesson_calls",
  "lesson_call_receipts",
  "games",
  "topics",
  "game_sessions",
  "game_attempts",
  "vocabulary_mastery",
  "seasons",
  "leaderboards",
  "user_sessions_web",
  "topic_performance_daily",
  "platform_daily_stats",
  "badges",
  "user_badges",
  "user_streaks",
  "user_consents",
  "account_deletion_requests",
  "user_feedback",
];

const REQUIRED_HELPERS = [
  "is_super_admin",
  "is_teacher",
  "is_class_owner",
  "is_class_teacher",
  "is_class_student",
  "is_group_owner",
  "is_group_member",
  "is_conversation_member",
  "can_view_event",
];

const failures = [];
const passes = [];

function check(label, condition) {
  if (condition) {
    passes.push(label);
  } else {
    failures.push(label);
  }
}

for (const table of REQUIRED_RLS_TABLES) {
  const enablePattern = new RegExp(
    `ALTER TABLE public\\.${table} ENABLE ROW LEVEL SECURITY`,
    "i"
  );
  const policyPattern = new RegExp(`CREATE POLICY "[^"]+" ON public\\.${table}\\b`, "i");

  check(`RLS aktif: ${table}`, enablePattern.test(sql));
  check(`En az bir policy: ${table}`, policyPattern.test(sql));
}

for (const helper of REQUIRED_HELPERS) {
  const pattern = new RegExp(
    `CREATE OR REPLACE FUNCTION public\\.${helper}\\([\\s\\S]*?SECURITY DEFINER`,
    "i"
  );
  check(`SECURITY DEFINER yardımcı: ${helper}`, pattern.test(sql));
}

for (const template of ["Junior", "Standard", "Lead"]) {
  check(
    `İzin şablonu tohumlandı: ${template}`,
    sql.includes(`'${template}'`) && sql.includes("teacher_permission_profiles")
  );
}

check("classes CEFR constraint", sql.includes("chk_classes_level"));
check("classes status constraint", sql.includes("chk_classes_status"));
check("groups type constraint", sql.includes("chk_groups_type"));
check("invitations → classes FK", sql.includes("fk_invitations_class_id"));
check("invitations → groups FK", sql.includes("fk_invitations_group_id"));
check("group_members role_in_group", sql.includes("role_in_group"));
check(
  "classes updated_at trigger",
  /CREATE TRIGGER tr_classes_updated_at/i.test(sql)
);
check("groups updated_at trigger", /CREATE TRIGGER tr_groups_updated_at/i.test(sql));

console.log(`\n🔎 RLS Doğrulama — ${files.length} migration dosyası tarandı\n`);
for (const label of passes) {
  console.log(`  ✅ ${label}`);
}
for (const label of failures) {
  console.log(`  ❌ ${label}`);
}
console.log(`\nToplam: ${passes.length} başarılı, ${failures.length} hata\n`);

process.exit(failures.length > 0 ? 1 : 0);
