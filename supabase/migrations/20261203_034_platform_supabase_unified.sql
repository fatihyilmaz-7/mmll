-- ============================================================================
-- LangRoom — Complete Supabase PostgreSQL Schema, RLS, Triggers & Storage
-- ZERO FAKE/SEED USERS OR TEST DATA. 100% Production-Ready.
-- Run this script once in your Supabase Dashboard -> SQL Editor.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. CORE IDENTITY & MULTI-ROLE RBAC
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.users (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email VARCHAR(255) NOT NULL UNIQUE,
    display_name VARCHAR(120) NOT NULL,
    first_name VARCHAR(100),
    last_name VARCHAR(100),
    avatar_url TEXT,
    locale VARCHAR(10) NOT NULL DEFAULT 'tr',
    target_level VARCHAR(5) NOT NULL DEFAULT 'B1' CHECK (target_level IN ('A1', 'A2', 'B1', 'B2', 'C1', 'C2')),
    current_level VARCHAR(5) NOT NULL DEFAULT 'A2' CHECK (current_level IN ('A1', 'A2', 'B1', 'B2', 'C1', 'C2')),
    target_language VARCHAR(80) NOT NULL DEFAULT 'English (British)',
    three_month_goal TEXT NOT NULL DEFAULT '',
    streak_days INTEGER NOT NULL DEFAULT 1,
    xp_points INTEGER NOT NULL DEFAULT 0,
    status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('pending', 'active', 'frozen', 'suspended')),
    frozen_until TIMESTAMPTZ,
    email_verified_at TIMESTAMPTZ,
    last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);

-- Ensure columns exist if upgrading from an earlier migration
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS target_level VARCHAR(5) NOT NULL DEFAULT 'B1';
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS current_level VARCHAR(5) NOT NULL DEFAULT 'A2';
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS target_language VARCHAR(80) NOT NULL DEFAULT 'English (British)';
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS three_month_goal TEXT NOT NULL DEFAULT '';
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS streak_days INTEGER NOT NULL DEFAULT 1;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS xp_points INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS frozen_until TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS public.user_roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    role VARCHAR(30) NOT NULL CHECK (role IN ('STUDENT', 'TEACHER', 'SUPER_ADMIN')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_user_roles_user_role UNIQUE (user_id, role)
);

CREATE INDEX IF NOT EXISTS idx_user_roles_user_id ON public.user_roles(user_id);

CREATE TABLE IF NOT EXISTS public.teacher_permissions (
    teacher_id UUID PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
    profile_name VARCHAR(50) NOT NULL DEFAULT 'Standard',
    can_view_game_metrics BOOLEAN NOT NULL DEFAULT true,
    can_view_speaking_stats BOOLEAN NOT NULL DEFAULT true,
    can_view_error_details BOOLEAN NOT NULL DEFAULT true,
    can_send_pdf BOOLEAN NOT NULL DEFAULT true,
    can_start_lesson_call BOOLEAN NOT NULL DEFAULT true,
    max_students_visible INTEGER NOT NULL DEFAULT 100,
    metrics_window_days INTEGER NOT NULL DEFAULT 30,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Helper role functions for RLS
CREATE OR REPLACE FUNCTION public.is_super_admin(_uid UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.user_roles
        WHERE user_id = _uid AND role = 'SUPER_ADMIN'
    );
$$;

CREATE OR REPLACE FUNCTION public.is_teacher(_uid UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.user_roles
        WHERE user_id = _uid AND role IN ('TEACHER', 'SUPER_ADMIN')
    );
$$;

-- Trigger: Automatically provision public.users on Supabase Auth signup.
-- First real user on a fresh DB automatically becomes SUPER_ADMIN + TEACHER.
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    has_any_admin BOOLEAN;
    derived_name TEXT;
BEGIN
    SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'SUPER_ADMIN') INTO has_any_admin;

    derived_name := COALESCE(
        NULLIF(BTRIM(NEW.raw_user_meta_data->>'display_name'), ''),
        NULLIF(BTRIM(NEW.raw_user_meta_data->>'name'), ''),
        split_part(NEW.email, '@', 1)
    );

    INSERT INTO public.users (
        id,
        email,
        display_name,
        target_level,
        current_level,
        target_language,
        three_month_goal,
        status,
        email_verified_at,
        last_seen_at
    ) VALUES (
        NEW.id,
        NEW.email,
        derived_name,
        COALESCE(NULLIF(NEW.raw_user_meta_data->>'target_level', ''), 'B1'),
        COALESCE(NULLIF(NEW.raw_user_meta_data->>'current_level', ''), 'A2'),
        COALESCE(NULLIF(NEW.raw_user_meta_data->>'target_language', ''), 'English (British)'),
        COALESCE(NEW.raw_user_meta_data->>'three_month_goal', ''),
        'active',
        NEW.email_confirmed_at,
        NOW()
    )
    ON CONFLICT (id) DO UPDATE SET
        email = EXCLUDED.email,
        last_seen_at = NOW();

    IF NOT has_any_admin THEN
        INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'SUPER_ADMIN') ON CONFLICT DO NOTHING;
        INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'TEACHER') ON CONFLICT DO NOTHING;
        INSERT INTO public.teacher_permissions (teacher_id, profile_name, max_students_visible, metrics_window_days)
        VALUES (NEW.id, 'Lead', 1000, 365)
        ON CONFLICT (teacher_id) DO NOTHING;
    ELSE
        INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'STUDENT') ON CONFLICT DO NOTHING;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_new_auth_user();

-- ----------------------------------------------------------------------------
-- 2. CLASSES & CUSTOM GROUPS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.classes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(120) NOT NULL,
    level VARCHAR(5) NOT NULL DEFAULT 'B1' CHECK (level IN ('A1', 'A2', 'B1', 'B2', 'C1', 'C2')),
    description TEXT NOT NULL DEFAULT '',
    status VARCHAR(20) NOT NULL DEFAULT 'active',
    created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.class_teachers (
    class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
    teacher_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    PRIMARY KEY (class_id, teacher_id)
);

CREATE TABLE IF NOT EXISTS public.class_students (
    class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (class_id, student_id)
);

CREATE TABLE IF NOT EXISTS public.custom_groups (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(120) NOT NULL,
    created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.custom_group_members (
    group_id UUID NOT NULL REFERENCES public.custom_groups(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    PRIMARY KEY (group_id, user_id)
);

-- ----------------------------------------------------------------------------
-- 3. SPEAKING CLUB ROOMS, MEMBERS & SPAM AUTO-RECORDING
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.speaking_rooms (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(160) NOT NULL,
    topic TEXT NOT NULL,
    level VARCHAR(5) NOT NULL DEFAULT 'B1',
    meeting_url TEXT,
    meeting_passcode VARCHAR(64),
    created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    is_recording_active BOOLEAN NOT NULL DEFAULT false,
    status VARCHAR(20) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.speaking_rooms ADD COLUMN IF NOT EXISTS level VARCHAR(5) NOT NULL DEFAULT 'B1';
ALTER TABLE public.speaking_rooms ADD COLUMN IF NOT EXISTS meeting_url TEXT;
ALTER TABLE public.speaking_rooms ADD COLUMN IF NOT EXISTS meeting_passcode VARCHAR(64);
ALTER TABLE public.speaking_rooms ADD COLUMN IF NOT EXISTS is_recording_active BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS public.speaking_room_members (
    room_id UUID NOT NULL REFERENCES public.speaking_rooms(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    is_muted BOOLEAN NOT NULL DEFAULT true,
    joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (room_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.speaking_spam_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    room_id UUID NOT NULL REFERENCES public.speaking_rooms(id) ON DELETE CASCADE,
    reporter_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    target_user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    reason TEXT NOT NULL,
    recording_started BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 4. EVENTS, AUDIENCE TARGETING & INTERACTIVE HOMEWORK SUBMISSIONS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(200) NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    topic VARCHAR(30) NOT NULL DEFAULT 'LESSON' CHECK (topic IN ('GAME', 'FILM', 'SPEAKING_CLUB', 'LESSON')),
    delivery VARCHAR(30) NOT NULL DEFAULT 'GOOGLE_MEET' CHECK (delivery IN ('INTERNAL_GAME', 'SPEAKING_ROOM', 'GOOGLE_MEET')),
    target_link TEXT NOT NULL,
    meeting_passcode VARCHAR(64),
    cover_image_url TEXT,
    starts_at TIMESTAMPTZ NOT NULL,
    ends_at TIMESTAMPTZ,
    status VARCHAR(20) NOT NULL DEFAULT 'scheduled' CHECK (status IN ('draft', 'scheduled', 'live', 'ended', 'cancelled')),
    created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    audience_scope VARCHAR(20) NOT NULL DEFAULT 'ALL' CHECK (audience_scope IN ('ALL', 'CLASS', 'GROUP', 'CUSTOM')),
    audience_class_id UUID REFERENCES public.classes(id) ON DELETE SET NULL,
    audience_group_id UUID REFERENCES public.custom_groups(id) ON DELETE SET NULL,
    audience_student_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
    homework_title TEXT,
    homework_pdf_url TEXT,
    homework_pdf_name TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Compatibility columns if events table existed from earlier migration
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS topic VARCHAR(30) NOT NULL DEFAULT 'LESSON';
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS delivery VARCHAR(30) NOT NULL DEFAULT 'GOOGLE_MEET';
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS target_link TEXT NOT NULL DEFAULT 'https://meet.google.com/';
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS meeting_passcode VARCHAR(64);
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS audience_scope VARCHAR(20) NOT NULL DEFAULT 'ALL';
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS audience_class_id UUID REFERENCES public.classes(id) ON DELETE SET NULL;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS audience_group_id UUID REFERENCES public.custom_groups(id) ON DELETE SET NULL;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS audience_student_ids JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS homework_title TEXT;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS homework_pdf_url TEXT;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS homework_pdf_name TEXT;
-- Allow SuperAdmin full freedom to change event status in any direction
DROP TRIGGER IF EXISTS tr_events_status_transition ON public.events;

CREATE TABLE IF NOT EXISTS public.event_attendances (
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (event_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.homework_submissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    answer_text TEXT NOT NULL DEFAULT '',
    attachment_url TEXT,
    attachment_name TEXT,
    grade INTEGER CHECK (grade IS NULL OR (grade >= 0 AND grade <= 100)),
    teacher_feedback TEXT,
    graded_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    graded_at TIMESTAMPTZ,
    CONSTRAINT uq_homework_event_student UNIQUE (event_id, student_id)
);

-- ----------------------------------------------------------------------------
-- 5. GAME SPACE, VOCABULARY SRS & CEFR ACADEMY PROGRESS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.game_results (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    game_slug VARCHAR(60) NOT NULL,
    game_title VARCHAR(140) NOT NULL,
    topic VARCHAR(100) NOT NULL,
    cefr_level VARCHAR(5) NOT NULL DEFAULT 'B1',
    score INTEGER NOT NULL DEFAULT 0,
    total_questions INTEGER NOT NULL DEFAULT 1,
    accuracy_pct INTEGER NOT NULL DEFAULT 0,
    duration_seconds INTEGER NOT NULL DEFAULT 1,
    mistakes JSONB NOT NULL DEFAULT '[]'::jsonb,
    summary_text TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_game_results_user_created ON public.game_results(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.vocabulary_mastery (
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    word VARCHAR(140) NOT NULL,
    translation VARCHAR(200) NOT NULL DEFAULT '',
    example_sentence TEXT NOT NULL DEFAULT '',
    cefr_level VARCHAR(5) NOT NULL DEFAULT 'B1',
    mastery_score INTEGER NOT NULL DEFAULT 20 CHECK (mastery_score >= 0 AND mastery_score <= 100),
    review_count INTEGER NOT NULL DEFAULT 1,
    last_reviewed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    next_review_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, word)
);

ALTER TABLE public.vocabulary_mastery ADD COLUMN IF NOT EXISTS example_sentence TEXT NOT NULL DEFAULT '';
ALTER TABLE public.vocabulary_mastery ADD COLUMN IF NOT EXISTS cefr_level VARCHAR(5) NOT NULL DEFAULT 'B1';

CREATE TABLE IF NOT EXISTS public.lesson_progress (
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    lesson_slug VARCHAR(80) NOT NULL,
    cefr_level VARCHAR(5) NOT NULL DEFAULT 'B1',
    score INTEGER NOT NULL DEFAULT 0,
    max_score INTEGER NOT NULL DEFAULT 100,
    completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, lesson_slug)
);

-- ----------------------------------------------------------------------------
-- 6. REALTIME CHAT, TEACHER PDFS, LESSON CALLS, NOTIFICATIONS & LOGS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.chat_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    scope VARCHAR(20) NOT NULL CHECK (scope IN ('DIRECT', 'GROUP', 'CLASS', 'EVENT')),
    target_id TEXT NOT NULL,
    sender_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    receiver_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
    body TEXT,
    pdf_url TEXT,
    pdf_name TEXT,
    pdf_size TEXT,
    lesson_call_id UUID,
    lesson_call_event_id UUID,
    lesson_call_event_title TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_chat_messages_lookup ON public.chat_messages(scope, target_id, created_at ASC);

CREATE TABLE IF NOT EXISTS public.lesson_calls (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    event_title VARCHAR(200) NOT NULL,
    caller_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    scope VARCHAR(20) NOT NULL CHECK (scope IN ('DIRECT', 'GROUP', 'CLASS')),
    target_id TEXT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'ringing' CHECK (status IN ('ringing', 'active', 'ended')),
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.lesson_call_receipts (
    call_id UUID NOT NULL REFERENCES public.lesson_calls(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    status VARCHAR(20) NOT NULL DEFAULT 'ringing' CHECK (status IN ('ringing', 'answered', 'declined', 'missed')),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (call_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    type VARCHAR(50) NOT NULL DEFAULT 'system',
    payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    read_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.activity_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
    user_name VARCHAR(140) NOT NULL,
    user_roles TEXT NOT NULL DEFAULT 'STUDENT',
    event_type VARCHAR(80) NOT NULL,
    details TEXT NOT NULL,
    ip VARCHAR(64),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_activity_logs_created ON public.activity_logs(created_at DESC);

-- ----------------------------------------------------------------------------
-- 7. ROW LEVEL SECURITY (RLS) POLICIES
-- ----------------------------------------------------------------------------
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teacher_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.class_teachers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.class_students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.custom_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.custom_group_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.speaking_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.speaking_room_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.speaking_spam_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_attendances ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.homework_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vocabulary_mastery ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lesson_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lesson_calls ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lesson_call_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;

-- Users & Roles
DROP POLICY IF EXISTS "users_read_authenticated" ON public.users;
CREATE POLICY "users_read_authenticated" ON public.users FOR SELECT USING (auth.uid() IS NOT NULL);
DROP POLICY IF EXISTS "users_update_self_or_admin" ON public.users;
CREATE POLICY "users_update_self_or_admin" ON public.users FOR UPDATE
    USING (id = auth.uid() OR public.is_super_admin(auth.uid()))
    WITH CHECK (id = auth.uid() OR public.is_super_admin(auth.uid()));
DROP POLICY IF EXISTS "users_insert_self" ON public.users;
CREATE POLICY "users_insert_self" ON public.users FOR INSERT WITH CHECK (id = auth.uid() OR public.is_super_admin(auth.uid()));

DROP POLICY IF EXISTS "user_roles_read_auth" ON public.user_roles;
CREATE POLICY "user_roles_read_auth" ON public.user_roles FOR SELECT USING (auth.uid() IS NOT NULL);
DROP POLICY IF EXISTS "user_roles_admin_write" ON public.user_roles;
CREATE POLICY "user_roles_admin_write" ON public.user_roles FOR ALL
    USING (public.is_super_admin(auth.uid()))
    WITH CHECK (public.is_super_admin(auth.uid()));

DROP POLICY IF EXISTS "teacher_perms_read" ON public.teacher_permissions;
CREATE POLICY "teacher_perms_read" ON public.teacher_permissions FOR SELECT
    USING (teacher_id = auth.uid() OR public.is_super_admin(auth.uid()));
DROP POLICY IF EXISTS "teacher_perms_admin" ON public.teacher_permissions;
CREATE POLICY "teacher_perms_admin" ON public.teacher_permissions FOR ALL
    USING (public.is_super_admin(auth.uid()))
    WITH CHECK (public.is_super_admin(auth.uid()));

-- Classes & Groups
DROP POLICY IF EXISTS "classes_read_auth" ON public.classes;
CREATE POLICY "classes_read_auth" ON public.classes FOR SELECT USING (auth.uid() IS NOT NULL);
DROP POLICY IF EXISTS "classes_staff_write" ON public.classes;
CREATE POLICY "classes_staff_write" ON public.classes FOR ALL
    USING (public.is_teacher(auth.uid()))
    WITH CHECK (public.is_teacher(auth.uid()));

DROP POLICY IF EXISTS "class_teachers_read" ON public.class_teachers;
CREATE POLICY "class_teachers_read" ON public.class_teachers FOR SELECT USING (auth.uid() IS NOT NULL);
DROP POLICY IF EXISTS "class_teachers_write" ON public.class_teachers;
CREATE POLICY "class_teachers_write" ON public.class_teachers FOR ALL
    USING (public.is_teacher(auth.uid()))
    WITH CHECK (public.is_teacher(auth.uid()));

DROP POLICY IF EXISTS "class_students_read" ON public.class_students;
CREATE POLICY "class_students_read" ON public.class_students FOR SELECT USING (auth.uid() IS NOT NULL);
DROP POLICY IF EXISTS "class_students_write" ON public.class_students;
CREATE POLICY "class_students_write" ON public.class_students FOR ALL
    USING (public.is_teacher(auth.uid()))
    WITH CHECK (public.is_teacher(auth.uid()));

DROP POLICY IF EXISTS "custom_groups_read" ON public.custom_groups;
CREATE POLICY "custom_groups_read" ON public.custom_groups FOR SELECT USING (auth.uid() IS NOT NULL);
DROP POLICY IF EXISTS "custom_groups_write" ON public.custom_groups;
CREATE POLICY "custom_groups_write" ON public.custom_groups FOR ALL
    USING (public.is_teacher(auth.uid()))
    WITH CHECK (public.is_teacher(auth.uid()));

DROP POLICY IF EXISTS "custom_group_members_read" ON public.custom_group_members;
CREATE POLICY "custom_group_members_read" ON public.custom_group_members FOR SELECT USING (auth.uid() IS NOT NULL);
DROP POLICY IF EXISTS "custom_group_members_write" ON public.custom_group_members;
CREATE POLICY "custom_group_members_write" ON public.custom_group_members FOR ALL
    USING (public.is_teacher(auth.uid()))
    WITH CHECK (public.is_teacher(auth.uid()));

-- Speaking Rooms (Only Teachers/SuperAdmin can manage rooms; Spam auto-activates recording via DB trigger)
DROP POLICY IF EXISTS "speaking_rooms_read" ON public.speaking_rooms;
CREATE POLICY "speaking_rooms_read" ON public.speaking_rooms FOR SELECT USING (auth.uid() IS NOT NULL);
DROP POLICY IF EXISTS "speaking_rooms_write" ON public.speaking_rooms;
DROP POLICY IF EXISTS "speaking_rooms_staff_write" ON public.speaking_rooms;
CREATE POLICY "speaking_rooms_staff_write" ON public.speaking_rooms FOR ALL
    USING (public.is_teacher(auth.uid()))
    WITH CHECK (public.is_teacher(auth.uid()));

CREATE OR REPLACE FUNCTION public.activate_speaking_room_recording_on_spam()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    UPDATE public.speaking_rooms
    SET is_recording_active = true
    WHERE id = NEW.room_id;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS tr_speaking_spam_recording ON public.speaking_spam_reports;
CREATE TRIGGER tr_speaking_spam_recording
    AFTER INSERT ON public.speaking_spam_reports
    FOR EACH ROW
    EXECUTE FUNCTION public.activate_speaking_room_recording_on_spam();

DROP POLICY IF EXISTS "speaking_members_all" ON public.speaking_room_members;
CREATE POLICY "speaking_members_all" ON public.speaking_room_members FOR ALL
    USING (auth.uid() IS NOT NULL)
    WITH CHECK (user_id = auth.uid() OR public.is_teacher(auth.uid()));

DROP POLICY IF EXISTS "speaking_spam_insert" ON public.speaking_spam_reports;
CREATE POLICY "speaking_spam_insert" ON public.speaking_spam_reports FOR INSERT WITH CHECK (reporter_id = auth.uid());
DROP POLICY IF EXISTS "speaking_spam_select" ON public.speaking_spam_reports;
CREATE POLICY "speaking_spam_select" ON public.speaking_spam_reports FOR SELECT
    USING (public.is_teacher(auth.uid()) OR reporter_id = auth.uid());

-- Events (SuperAdmin can Edit/Update/Delete ANY event; Teachers can Create & Update own; drafts/cancelled hidden from students)
DROP POLICY IF EXISTS "events_read_auth" ON public.events;
CREATE POLICY "events_read_auth" ON public.events FOR SELECT
    USING (
        public.is_super_admin(auth.uid())
        OR created_by = auth.uid()
        OR (auth.uid() IS NOT NULL AND status NOT IN ('draft', 'cancelled'))
    );
DROP POLICY IF EXISTS "events_staff_insert" ON public.events;
CREATE POLICY "events_staff_insert" ON public.events FOR INSERT
    WITH CHECK (public.is_teacher(auth.uid()));
DROP POLICY IF EXISTS "events_staff_update" ON public.events;
CREATE POLICY "events_staff_update" ON public.events FOR UPDATE
    USING (public.is_super_admin(auth.uid()) OR created_by = auth.uid())
    WITH CHECK (public.is_super_admin(auth.uid()) OR created_by = auth.uid());
DROP POLICY IF EXISTS "events_admin_or_owner_delete" ON public.events;
CREATE POLICY "events_admin_or_owner_delete" ON public.events FOR DELETE
    USING (public.is_super_admin(auth.uid()) OR created_by = auth.uid());

DROP POLICY IF EXISTS "event_attendances_all" ON public.event_attendances;
CREATE POLICY "event_attendances_all" ON public.event_attendances FOR ALL
    USING (auth.uid() IS NOT NULL)
    WITH CHECK (user_id = auth.uid() OR public.is_teacher(auth.uid()));

DROP POLICY IF EXISTS "homework_submissions_read" ON public.homework_submissions;
CREATE POLICY "homework_submissions_read" ON public.homework_submissions FOR SELECT
    USING (student_id = auth.uid() OR public.is_teacher(auth.uid()));
DROP POLICY IF EXISTS "homework_submissions_student_upsert" ON public.homework_submissions;
CREATE POLICY "homework_submissions_student_upsert" ON public.homework_submissions FOR INSERT
    WITH CHECK (student_id = auth.uid() OR public.is_teacher(auth.uid()));
DROP POLICY IF EXISTS "homework_submissions_update" ON public.homework_submissions;
CREATE POLICY "homework_submissions_update" ON public.homework_submissions FOR UPDATE
    USING (student_id = auth.uid() OR public.is_teacher(auth.uid()))
    WITH CHECK (student_id = auth.uid() OR public.is_teacher(auth.uid()));

-- Games, Vocabulary SRS & Lessons
DROP POLICY IF EXISTS "game_results_read" ON public.game_results;
CREATE POLICY "game_results_read" ON public.game_results FOR SELECT
    USING (user_id = auth.uid() OR public.is_teacher(auth.uid()));
DROP POLICY IF EXISTS "game_results_insert" ON public.game_results;
CREATE POLICY "game_results_insert" ON public.game_results FOR INSERT
    WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "vocab_mastery_all" ON public.vocabulary_mastery;
CREATE POLICY "vocab_mastery_all" ON public.vocabulary_mastery FOR ALL
    USING (user_id = auth.uid() OR public.is_teacher(auth.uid()))
    WITH CHECK (user_id = auth.uid() OR public.is_teacher(auth.uid()));

DROP POLICY IF EXISTS "lesson_progress_all" ON public.lesson_progress;
CREATE POLICY "lesson_progress_all" ON public.lesson_progress FOR ALL
    USING (user_id = auth.uid() OR public.is_teacher(auth.uid()))
    WITH CHECK (user_id = auth.uid() OR public.is_teacher(auth.uid()));

-- Chat, Calls, Notifications & Activity Logs
DROP POLICY IF EXISTS "chat_messages_read" ON public.chat_messages;
CREATE POLICY "chat_messages_read" ON public.chat_messages FOR SELECT
    USING (
        public.is_super_admin(auth.uid())
        OR sender_id = auth.uid()
        OR receiver_id = auth.uid()
        OR (
            scope = 'CLASS' AND (
                EXISTS (SELECT 1 FROM public.class_students cs WHERE cs.class_id::text = target_id AND cs.student_id = auth.uid())
                OR EXISTS (SELECT 1 FROM public.class_teachers ct WHERE ct.class_id::text = target_id AND ct.teacher_id = auth.uid())
            )
        )
        OR (
            scope = 'GROUP' AND (
                EXISTS (SELECT 1 FROM public.custom_group_members gm WHERE gm.group_id::text = target_id AND gm.user_id = auth.uid())
                OR EXISTS (SELECT 1 FROM public.custom_groups g WHERE g.id::text = target_id AND g.created_by = auth.uid())
            )
        )
    );
DROP POLICY IF EXISTS "chat_messages_insert" ON public.chat_messages;
CREATE POLICY "chat_messages_insert" ON public.chat_messages FOR INSERT WITH CHECK (sender_id = auth.uid());

DROP POLICY IF EXISTS "lesson_calls_read" ON public.lesson_calls;
CREATE POLICY "lesson_calls_read" ON public.lesson_calls FOR SELECT
    USING (
        public.is_teacher(auth.uid())
        OR EXISTS (
            SELECT 1 FROM public.lesson_call_receipts lcr
            WHERE lcr.call_id = id AND lcr.user_id = auth.uid()
        )
    );
DROP POLICY IF EXISTS "lesson_calls_write" ON public.lesson_calls;
CREATE POLICY "lesson_calls_write" ON public.lesson_calls FOR ALL
    USING (public.is_teacher(auth.uid()))
    WITH CHECK (public.is_teacher(auth.uid()));

DROP POLICY IF EXISTS "lesson_call_receipts_all" ON public.lesson_call_receipts;
CREATE POLICY "lesson_call_receipts_all" ON public.lesson_call_receipts FOR ALL
    USING (user_id = auth.uid() OR public.is_teacher(auth.uid()))
    WITH CHECK (user_id = auth.uid() OR public.is_teacher(auth.uid()));

DROP POLICY IF EXISTS "notifications_own" ON public.notifications;
CREATE POLICY "notifications_own" ON public.notifications FOR ALL
    USING (user_id = auth.uid() OR public.is_super_admin(auth.uid()))
    WITH CHECK (user_id = auth.uid() OR public.is_teacher(auth.uid()));

DROP POLICY IF EXISTS "activity_logs_insert" ON public.activity_logs;
CREATE POLICY "activity_logs_insert" ON public.activity_logs FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);
DROP POLICY IF EXISTS "activity_logs_select" ON public.activity_logs;
CREATE POLICY "activity_logs_select" ON public.activity_logs FOR SELECT
    USING (user_id = auth.uid() OR public.is_super_admin(auth.uid()));

-- ----------------------------------------------------------------------------
-- 8. SUPABASE STORAGE BUCKET (platform-uploads)
-- ----------------------------------------------------------------------------
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'storage') THEN
        INSERT INTO storage.buckets (id, name, public, file_size_limit)
        VALUES ('platform-uploads', 'platform-uploads', true, 20971520)
        ON CONFLICT (id) DO NOTHING;

        DROP POLICY IF EXISTS "platform_uploads_public_read" ON storage.objects;
        CREATE POLICY "platform_uploads_public_read" ON storage.objects
            FOR SELECT USING (bucket_id = 'platform-uploads');

        DROP POLICY IF EXISTS "platform_uploads_auth_insert" ON storage.objects;
        CREATE POLICY "platform_uploads_auth_insert" ON storage.objects
            FOR INSERT WITH CHECK (bucket_id = 'platform-uploads' AND auth.uid() IS NOT NULL);
    END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 9. REALTIME PUBLICATION
-- ----------------------------------------------------------------------------
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
        BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.speaking_rooms; EXCEPTION WHEN duplicate_object THEN NULL; END;
        BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.events; EXCEPTION WHEN duplicate_object THEN NULL; END;
        BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_messages; EXCEPTION WHEN duplicate_object THEN NULL; END;
        BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.lesson_calls; EXCEPTION WHEN duplicate_object THEN NULL; END;
        BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.lesson_call_receipts; EXCEPTION WHEN duplicate_object THEN NULL; END;
        BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications; EXCEPTION WHEN duplicate_object THEN NULL; END;
    END IF;
END $$;
