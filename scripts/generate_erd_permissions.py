import os

DOCS_DIR = "/Users/fatihyilmaz/Desktop/MyMultiLangLab/docs"

erd_content = """# Data Model & Entity Relationship Diagram (ERD)

> **Database:** PostgreSQL 16 (+ Row Level Security)
> **Managed Platform:** Supabase (EU Central 1 - Frankfurt)
> **Spec Reference:** Bölüm 5 (Veri Modeli)

---

## 1. Mermaid Entity-Relationship Diagram

```mermaid
erDiagram
    %% Identity and Org
    users ||--o{ user_roles : "has"
    users ||--o{ auth_sessions : "maintains"
    users ||--o{ mfa_credentials : "has"
    users ||--o| student_profiles : "has"
    users ||--o| teacher_profiles : "has"
    teacher_permission_profiles ||--o{ teacher_profiles : "assigned to"
    users ||--o{ invitations : "created by"

    %% Classes and Groups
    classes ||--o{ class_teachers : "taught by"
    users ||--o{ class_teachers : "teaches"
    classes ||--o{ class_students : "enrolled in"
    users ||--o{ class_students : "studies in"
    groups ||--o{ group_members : "contains"
    users ||--o{ group_members : "belongs to"

    %% Events & Lessons
    events ||--o{ event_audiences : "targeted to"
    events ||--o{ event_participants : "attended by"
    users ||--o{ event_participants : "participates in"
    events ||--o{ event_assignments : "has assignment"
    files ||--o{ event_assignments : "attaches"
    events ||--o{ lesson_calls : "triggers"
    lesson_calls ||--o{ lesson_call_receipts : "tracked by"
    users ||--o{ lesson_call_receipts : "receives"

    %% Speaking Club
    speaking_rooms ||--o{ speaking_room_presence : "tracks"
    users ||--o{ speaking_room_presence : "present in"
    speaking_rooms ||--o{ speaking_room_pseudonyms : "assigns"
    users ||--o{ speaking_room_pseudonyms : "masked by"
    speaking_rooms ||--o{ spam_reports : "reported in"
    users ||--o{ spam_reports : "reported by / reported target"
    spam_reports ||--o| room_recordings : "initiates"

    %% Games and Metrics
    games ||--o{ game_sessions : "played in"
    users ||--o{ game_sessions : "plays"
    topics ||--o{ game_attempts : "categorizes"
    game_sessions ||--o{ game_attempts : "contains"
    users ||--o{ topic_performance_daily : "aggregated for"
    topics ||--o{ topic_performance_daily : "tracks"
    users ||--o{ vocabulary_mastery : "learns"
    games ||--o{ leaderboards : "ranked on"
    users ||--o{ leaderboards : "ranks"

    %% Messaging
    conversations ||--o{ conversation_members : "includes"
    users ||--o{ conversation_members : "chats in"
    conversations ||--o{ messages : "contains"
    users ||--o{ messages : "sends"
    files ||--o{ messages : "attached to"
    messages ||--o{ message_reports : "reported"

    %% Telemetry & Notifications
    users ||--o{ activity_events : "generates"
    users ||--o{ user_sessions_web : "logs"
    users ||--o{ audit_logs : "audited"
    users ||--o{ notifications : "receives"
    users ||--o{ push_subscriptions : "subscribes"

    users {
        uuid id PK
        string email UK
        string password_hash
        string display_name
        string first_name
        string last_name
        string avatar_url
        text birth_date_enc "Encrypted AES-256"
        text phone_enc "Encrypted AES-256"
        string locale "tr | en"
        string status "pending | active | suspended"
        timestamp email_verified_at
        timestamp last_seen_at
        timestamp created_at
        timestamp updated_at
        timestamp deleted_at "Soft delete"
    }

    user_roles {
        uuid id PK
        uuid user_id FK
        string role "STUDENT | TEACHER | SUPER_ADMIN"
        timestamp created_at
    }

    auth_sessions {
        uuid id PK
        uuid user_id FK
        string refresh_token_hash
        uuid family_id "Rotation family"
        jsonb device_info
        string ip
        string user_agent
        timestamp created_at
        timestamp last_used_at
        timestamp revoked_at
    }

    mfa_credentials {
        uuid id PK
        uuid user_id FK
        string type "TOTP"
        text secret_enc "Encrypted KMS"
        text_array backup_codes_hash
        timestamp verified_at
        timestamp created_at
    }

    invitations {
        uuid id PK
        string token_hash UK
        string role "STUDENT | TEACHER"
        uuid class_id FK "Nullable"
        uuid group_id FK "Nullable"
        uuid created_by FK
        timestamp expires_at
        timestamp used_at
        timestamp created_at
    }

    student_profiles {
        uuid user_id PK, FK
        string target_level "A1 | A2 | B1 | B2 | C1 | C2"
        string current_level "A1 | A2 | B1 | B2 | C1 | C2"
        string target_language_variant "British | American"
        text three_month_goal_text
        timestamp goal_set_at
        int goal_progress "0-100"
        text bio
        timestamp updated_at
    }

    teacher_profiles {
        uuid user_id PK, FK
        text bio
        text_array specialties
        uuid permission_profile_id FK
        timestamp updated_at
    }

    teacher_permission_profiles {
        uuid id PK
        string name "Junior | Standard | Lead | Custom"
        jsonb permissions "Full flags matrix §3.3"
        boolean is_template
        timestamp created_at
        timestamp updated_at
    }

    classes {
        uuid id PK
        string name
        string level "A1-C2"
        text description
        uuid created_by FK
        string status "active | archived"
        timestamp created_at
        timestamp updated_at
    }

    class_teachers {
        uuid class_id PK, FK
        uuid teacher_id PK, FK
        timestamp created_at
    }

    class_students {
        uuid class_id PK, FK
        uuid student_id PK, FK
        timestamp joined_at
        timestamp left_at "Nullable"
    }

    groups {
        uuid id PK
        string name
        string type "custom | class_auto"
        uuid created_by FK
        text description
        timestamp created_at
        timestamp updated_at
    }

    group_members {
        uuid group_id PK, FK
        uuid user_id PK, FK
        string role_in_group "admin | member"
        timestamp joined_at
        timestamp left_at "Nullable"
    }

    events {
        uuid id PK
        string title
        string topic_type "GAME | FILM | SPEAKING_CLUB | LESSON"
        string link_kind "INTERNAL_GAME | SPEAKING_ROOM | GOOGLE_MEET"
        string link_target
        string cover_image_url "Nullable -> Default SVG"
        text description
        timestamp starts_at
        timestamp ends_at
        string status "draft | scheduled | live | ended | cancelled"
        uuid created_by FK
        int max_participants
        timestamp created_at
        timestamp updated_at
    }

    event_audiences {
        uuid id PK
        uuid event_id FK
        string audience_type "USER | GROUP | CLASS | ALL"
        uuid audience_id "Target ID"
    }

    event_participants {
        uuid id PK
        uuid event_id FK
        uuid user_id FK
        string status "invited | joined | left"
        timestamp joined_at
        timestamp left_at
        int duration_seconds
    }

    event_assignments {
        uuid id PK
        uuid event_id FK
        string title
        text description
        uuid pdf_file_id FK
        timestamp due_at
        uuid created_by FK
        timestamp created_at
    }

    lesson_calls {
        uuid id PK
        uuid event_id FK
        uuid started_by FK
        jsonb target_audiences
        timestamp started_at
        timestamp ended_at
        string status "ringing | active | ended"
    }

    lesson_call_receipts {
        uuid id PK
        uuid call_id FK
        uuid user_id FK
        timestamp delivered_at
        timestamp ringing_seen_at
        timestamp answered_at
        timestamp declined_at
    }

    speaking_rooms {
        uuid id PK
        string title
        string topic_text
        string level "A1-C2"
        uuid created_by_teacher FK
        string status "open | closed"
        string livekit_room_name UK
        int capacity
        timestamp started_at
        timestamp ended_at
    }

    speaking_room_presence {
        uuid id PK
        uuid room_id FK
        uuid user_id FK
        timestamp joined_at
        timestamp left_at
        int speaking_seconds
        int muted_seconds
        string role "teacher | student"
    }

    speaking_room_pseudonyms {
        uuid id PK
        uuid room_id FK
        uuid user_id FK
        string alias "Student 7 | Purple Fox"
        timestamp created_at
    }

    spam_reports {
        uuid id PK
        uuid room_id FK
        uuid reporter_id FK
        uuid reported_user_id FK
        string reported_alias
        string reason "spam | abusive | noise | inappropriate | other"
        string status "open | reviewed | dismissed | actioned"
        uuid reviewed_by FK "Nullable"
        uuid recording_id FK "Nullable"
        timestamp created_at
        timestamp updated_at
    }

    room_recordings {
        uuid id PK
        uuid room_id FK
        uuid spam_report_id FK "Nullable"
        string storage_key
        timestamp started_at
        timestamp ended_at
        timestamp expires_at "30 days retention"
        string consent_notice_version
    }

    games {
        uuid id PK
        string slug UK
        string name
        string category "vocabulary | grammar | listening | spelling | battle"
        string mode "solo | competitive"
        string cefr_range "A1-B2"
        jsonb config
        boolean is_active
        timestamp created_at
    }

    topics {
        uuid id PK
        string name "Simple Past | Present Perfect"
        string type "GRAMMAR | VOCAB | LISTENING | PHRASAL | IDIOM"
        string cefr_level "A1 | A2 | B1 | B2 | C1 | C2"
        uuid parent_id FK "Nullable"
    }

    game_sessions {
        uuid id PK
        uuid user_id FK
        uuid game_id FK
        uuid event_id FK "Nullable"
        timestamp started_at
        timestamp ended_at
        int duration_seconds
        int score
        int max_score
        string result "win | lose | draw"
        uuid_array opponent_ids
    }

    game_attempts {
        uuid id PK
        uuid session_id FK
        uuid user_id FK
        uuid topic_id FK
        string item_ref "Question / Word ID"
        string question_type "multiple_choice | match | arrange | voice"
        boolean is_correct
        int response_time_ms
        text user_answer
        text correct_answer
        timestamp attempted_at
    }

    topic_performance_daily {
        uuid user_id PK, FK
        uuid topic_id PK, FK
        date date PK
        int attempts
        int correct
        int avg_response_ms
        timestamp updated_at
    }

    vocabulary_mastery {
        uuid user_id PK, FK
        string word_id PK
        float strength "Spaced Repetition SM-2"
        timestamp last_seen_at
        timestamp next_review_at
    }

    leaderboards {
        uuid id PK
        uuid game_id FK
        string scope "class | global | weekly"
        string period "2026-W47"
        uuid user_id FK
        int score
        int rank
        timestamp updated_at
    }

    conversations {
        uuid id PK
        string type "DIRECT | GROUP | CLASS | EVENT"
        uuid ref_id "Class ID | Event ID | Group ID"
        timestamp created_at
        timestamp updated_at
    }

    conversation_members {
        uuid conversation_id PK, FK
        uuid user_id PK, FK
        uuid last_read_message_id FK "Nullable"
        timestamp muted_until "Nullable"
        timestamp joined_at
    }

    messages {
        uuid id PK
        uuid conversation_id FK
        uuid sender_id FK
        string kind "TEXT | PDF | SYSTEM | CALL_INVITE"
        text body
        uuid file_id FK "Nullable"
        uuid call_id FK "Nullable"
        timestamp created_at
        timestamp edited_at "Nullable"
        timestamp deleted_at "Soft delete"
    }

    files {
        uuid id PK
        uuid owner_id FK
        string kind "PDF | AVATAR"
        string storage_key
        string mime
        int size "Bytes"
        string sha256
        string av_scan_status "pending | clean | infected"
        timestamp created_at
    }

    message_reports {
        uuid id PK
        uuid message_id FK
        uuid reporter_id FK
        string reason
        string status "open | reviewed | dismissed | actioned"
        timestamp created_at
    }

    activity_events {
        uuid id PK
        uuid user_id FK
        uuid session_id
        timestamp occurred_at "Partition key"
        string type "auth.login | room.join | game.answer | ..."
        jsonb context
        string ip_hash
        string device
        string route
    }

    user_sessions_web {
        uuid id PK
        uuid user_id FK
        timestamp started_at
        timestamp ended_at
        int active_seconds
        string device
        string app_version
    }

    audit_logs {
        uuid id PK
        uuid actor_id FK
        string action "role.change | permission.update | data.export | ..."
        string target_type
        uuid target_id
        jsonb diff
        string ip
        timestamp created_at "Append-only"
    }

    notifications {
        uuid id PK
        uuid user_id FK
        string type "new_message | event_reminder | lesson_call | ..."
        jsonb payload
        timestamp delivered_at
        timestamp read_at
        timestamp created_at
    }

    push_subscriptions {
        uuid id PK
        uuid user_id FK
        text endpoint UK
        jsonb keys "p256dh, auth"
        string platform "web | ios | android"
        timestamp created_at
    }
```

---

## 2. Partitioning, Indexing & Retention Policies

1. **`activity_events` Partitioning:**
   - Table is partitioned by month (`RANGE (occurred_at)`).
   - Raw logs retained for 13 months, then archived and summarized into daily/weekly aggregations.
2. **Materialized Views / Aggregates:**
   - `topic_performance_daily` provides instant sub-10ms queries for queries like *"Fatih Yılmaz Simple Past: 5/10 (%50)"*.
   - Refresh job runs via pg_cron every midnight + incremental trigger on `game_attempts`.
3. **Audit Log Immutability:**
   - `audit_logs` is append-only. UPDATE and DELETE operations are denied by PostgreSQL trigger and RLS.
4. **Encryption at Rest:**
   - `birth_date_enc`, `phone_enc`, and `mfa_credentials.secret_enc` are encrypted using AES-256-GCM.
"""

with open(os.path.join(DOCS_DIR, "ERD.md"), "w", encoding="utf-8") as f:
    f.write(erd_content)
print("Created docs/ERD.md")

# 3. PERMISSIONS.md
permissions_content = """# Permissions & Role-Based Access Control (RBAC) Specification

> **Spec Reference:** Bölüm 3 (Roller ve Yetki Modeli) & Bölüm 4 (Güvenlik Gereksinimleri)

---

## 1. Roles

Platform recognizes three core user roles. A user may possess multiple roles (e.g., `TEACHER` + `SUPER_ADMIN`):
- `STUDENT`: English learner. Sees own data, enrolled classes, invited events, active speaking clubs.
- `TEACHER`: Educator. Scoped strictly to own classes, groups, and assigned students. Features governed by permission profile.
- `SUPER_ADMIN`: System operator. Unrestricted visibility across all tenants, audit logs, configuration, and users.
- `COMBINED (TEACHER + SUPER_ADMIN)`: Full platform control plus pedagogical capabilities (events, calls, PDF dispatch).

---

## 2. Two-Layer Authorization Architecture

Authorization enforces **(1) Role / Permission (What can the actor do?)** and **(2) Scope (Whom or what can the actor target?)**.

### Scope Calculation: `teacher_students` View
```sql
CREATE OR REPLACE VIEW teacher_students AS
SELECT DISTINCT
    ct.teacher_id,
    cs.student_id
FROM class_teachers ct
JOIN class_students cs ON ct.class_id = cs.class_id
WHERE cs.left_at IS NULL
UNION
SELECT DISTINCT
    g.created_by AS teacher_id,
    gm.user_id AS student_id
FROM groups g
JOIN group_members gm ON g.id = gm.group_id
WHERE gm.left_at IS NULL
UNION
SELECT DISTINCT
    e.created_by AS teacher_id,
    ep.user_id AS student_id
FROM events e
JOIN event_participants ep ON e.id = ep.event_id
WHERE e.status = 'live' AND ep.left_at IS NULL;
```
*Note on Event Scope:* When students from outside a teacher's classes attend an event, they are visible to the teacher **only while the event is live**. Once ended, scope access expires.

---

## 3. Teacher Permission Profiles (§3.3)

Each teacher is associated with a `teacher_permission_profiles` entry (custom or template):

| Permission Key | Type / Options | Description | Default (Standard) |
|---|---|---|---|
| `view_student_game_metrics` | `none` \| `own_students` \| `all_class` | Access to student quiz/game results | `own_students` |
| `view_student_session_logs` | `none` \| `summary` \| `detailed` | Visibility into student login & activity time | `summary` |
| `view_student_speaking_stats` | `none` \| `summary` \| `detailed` | Mic open time, speaking/listening duration | `summary` |
| `view_student_error_analysis` | `boolean` | Breakdown of most frequent grammar/vocab errors | `true` |
| `metrics_time_window` | `7d` \| `30d` \| `90d` \| `unlimited` | Historical reporting window | `30d` |
| `view_student_pii` | `boolean` | Decrypted access to student email / phone | `false` |
| `can_create_events` | `boolean` | Ability to schedule and launch events | `true` |
| `can_create_groups` | `boolean` | Ability to create ad-hoc communication groups | `true` |
| `can_start_lesson_call` | `boolean` | Privilege to ring student devices for live lessons | `true` |
| `can_send_pdf` | `boolean` | Privilege to upload and distribute educational PDFs | `true` |
| `can_export_data` | `boolean` | Ability to download CSV / report exports | `false` |
| `can_view_speaking_recordings` | `boolean` | Privilege to listen to spam-triggered voice records | `false` |
| `can_add_outside_students` | `boolean` | Privilege to invite cross-class students to events | `false` |
| `max_group_size` | `integer` | Cap on members per custom group | `25` |
| `max_event_participants` | `integer` | Cap on participants for teacher-created events | `50` |

### Built-in Templates:
1. **Junior Teacher:** Limited to own students, 7d metric window, no PII, no recording access, no data export.
2. **Standard Teacher:** 30d window, full analytics on own students, lesson calls, PDF dispatch, group cap 25.
3. **Lead Teacher:** 90d window, cross-class student invites (`can_add_outside_students=true`), CSV export, group cap 100.

---

## 4. Master Permission Matrix

| Action | Student | Teacher | SuperAdmin | Enforced By |
|---|---|---|---|---|
| View own metrics & stats | ✅ | ✅ | ✅ | RLS + App Guard |
| View student performance metrics | ❌ | Scoped (Profile) | ✅ Global | RLS (`teacher_students`) + Guard |
| View student PII (email, phone) | ❌ | Profile (`false` def) | ✅ Global | Application Crypto + Guard |
| Create / edit class | ❌ | Assigned classes | ✅ Global | RLS + Guard |
| Create / schedule event | ❌ | Profile permitted | ✅ Global | Guard + Event Service |
| Trigger Lesson Call | ❌ | Profile permitted | ✅ Global | Rate Limiter + Socket Guard |
| Send PDF document | ❌ | Profile permitted | ✅ Global | ClamAV + Guard |
| Start Speaking Room | ❌ | ✅ | ✅ | LiveKit Token Service |
| Submit Spam Report | ✅ | ❌ | ❌ | Rate Limiter + RLS |
| Review Spam Reports | ❌ | Own rooms | ✅ Global | RLS + Guard |
| Access Audio Recordings | ❌ | Profile permitted | ✅ Global | Audit Logged + Signed URLs |
| Manage User Roles & Permissions | ❌ | ❌ | ✅ Global | Audit Logged + Admin Guard |
| View System Logs & Audit Timeline | ❌ | ❌ | ✅ Global | Admin Guard |

---

## 5. PostgreSQL Row-Level Security (RLS) Strategy

- Every PostgreSQL table has `ALTER TABLE <table> ENABLE ROW LEVEL SECURITY;`.
- SuperAdmin bypasses RLS using PostgreSQL role `service_role` in administrative Edge Functions, while client operations run as authenticated user with JWT claim `sub` and `role`.
- Student isolation: `auth.uid() = user_id` for private records.
- Teacher isolation: `EXISTS (SELECT 1 FROM teacher_students WHERE teacher_id = auth.uid() AND student_id = user_id)`.
"""

with open(os.path.join(DOCS_DIR, "PERMISSIONS.md"), "w", encoding="utf-8") as f:
    f.write(permissions_content)
print("Created docs/PERMISSIONS.md")
