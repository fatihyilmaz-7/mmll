# Permissions & Role-Based Access Control (RBAC) Specification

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

---

## 6. Class & Group Scope Rules (P2 — T-0038, T-0040, T-0043, T-0045)

RLS policies never reference another policy-protected table directly; they call
`SECURITY DEFINER` helpers to avoid infinite recursion:

| Helper | Purpose |
|---|---|
| `is_super_admin(user_id)` | Global bypass check |
| `is_teacher(user_id)` / `is_student(user_id)` | Role checks |
| `is_class_owner(class_id, user_id)` | `classes.created_by = user_id` |
| `is_class_teacher(class_id, user_id)` | Row exists in `class_teachers` |
| `is_class_student(class_id, user_id)` | Active row in `class_students` (`left_at IS NULL`) |
| `is_group_owner(group_id, user_id)` | `groups.created_by = user_id` |
| `is_group_member(group_id, user_id)` | Active row in `group_members` |

### classes
| Operation | Allowed when |
|---|---|
| SELECT | SuperAdmin, owner teacher, assigned teacher, enrolled student |
| INSERT | Teacher/SuperAdmin and `created_by = auth.uid()` |
| UPDATE | Owner teacher or SuperAdmin |
| DELETE | SuperAdmin only (teachers archive via `status = 'archived'`) |

### class_teachers / class_students
| Operation | Allowed when |
|---|---|
| SELECT | Anyone who can see the class (member, owner, SuperAdmin) |
| INSERT / UPDATE / DELETE | Class owner or SuperAdmin |

### groups
| Operation | Allowed when |
|---|---|
| SELECT | SuperAdmin, owner, active member |
| INSERT | Teacher/SuperAdmin and `created_by = auth.uid()` |
| UPDATE | Owner or SuperAdmin |
| DELETE | SuperAdmin only |

### group_members
| Operation | Allowed when |
|---|---|
| SELECT | Self, SuperAdmin, group owner, active group members |
| INSERT / UPDATE / DELETE | Group owner or SuperAdmin |

**Soft leave semantics:** both `class_students` and `group_members` keep history via
`left_at`. Re-adding a member clears `left_at`, restoring membership. The
`teacher_students` scope view only counts rows where `left_at IS NULL`, so leaving a
group/class immediately removes the teacher's access to that student (except while a
shared event is live).
