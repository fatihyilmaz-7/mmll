-- 20261124_008_scope_filter_functions.sql
-- Scope calculation view and helper functions for Teacher/Class/Group/Student isolation
-- Conforms to Master Specification §3.2, §4.3 and docs/PERMISSIONS.md

-- 1. Ensure classes, class_teachers, class_students, groups, group_members exist
CREATE TABLE IF NOT EXISTS public.classes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL,
    level VARCHAR(5) NOT NULL DEFAULT 'B1',
    description TEXT,
    created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'active',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.class_teachers (
    class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
    teacher_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (class_id, teacher_id)
);

CREATE TABLE IF NOT EXISTS public.class_students (
    class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    left_at TIMESTAMPTZ,
    PRIMARY KEY (class_id, student_id)
);

CREATE TABLE IF NOT EXISTS public.groups (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL,
    type VARCHAR(30) NOT NULL DEFAULT 'custom',
    created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.group_members (
    group_id UUID NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    left_at TIMESTAMPTZ,
    PRIMARY KEY (group_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(200) NOT NULL,
    topic_type VARCHAR(30) NOT NULL,
    link_kind VARCHAR(30) NOT NULL,
    link_target TEXT NOT NULL,
    cover_image_url TEXT,
    description TEXT,
    starts_at TIMESTAMPTZ NOT NULL,
    ends_at TIMESTAMPTZ,
    status VARCHAR(20) NOT NULL DEFAULT 'scheduled',
    created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    max_participants INTEGER,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.event_participants (
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    left_at TIMESTAMPTZ,
    PRIMARY KEY (event_id, user_id)
);

-- 2. Canonical teacher_students Scope View (§3.2)
CREATE OR REPLACE VIEW public.teacher_students AS
SELECT DISTINCT
    ct.teacher_id,
    cs.student_id
FROM public.class_teachers ct
JOIN public.class_students cs ON ct.class_id = cs.class_id
WHERE cs.left_at IS NULL
UNION
SELECT DISTINCT
    g.created_by AS teacher_id,
    gm.user_id AS student_id
FROM public.groups g
JOIN public.group_members gm ON g.id = gm.group_id
WHERE gm.left_at IS NULL AND g.created_by IS NOT NULL
UNION
SELECT DISTINCT
    e.created_by AS teacher_id,
    ep.user_id AS student_id
FROM public.events e
JOIN public.event_participants ep ON e.id = ep.event_id
WHERE e.status = 'live' AND ep.left_at IS NULL AND e.created_by IS NOT NULL;

-- 3. Security Definer Helper: can_teacher_access_student
CREATE OR REPLACE FUNCTION public.can_teacher_access_student(_teacher_id UUID, _student_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.teacher_students
        WHERE teacher_id = _teacher_id AND student_id = _student_id
    );
$$;

-- 4. Security Definer Helper: get_teacher_student_ids
CREATE OR REPLACE FUNCTION public.get_teacher_student_ids(_teacher_id UUID)
RETURNS UUID[]
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT COALESCE(array_agg(student_id), ARRAY[]::UUID[])
    FROM public.teacher_students
    WHERE teacher_id = _teacher_id;
$$;
