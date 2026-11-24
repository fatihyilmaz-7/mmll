-- 20261124_001_identity_profiles.sql
-- Migration for User Profiles, Roles, and Teacher/Student Profile extensions
-- Conforms to Master Specification §4.1, §5.1 and ERD.md

-- 1. Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 2. Users Table (Core Identity Profile)
CREATE TABLE IF NOT EXISTS public.users (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email VARCHAR(255) NOT NULL UNIQUE,
    display_name VARCHAR(100) NOT NULL,
    first_name VARCHAR(100),
    last_name VARCHAR(100),
    avatar_url TEXT,
    birth_date_enc TEXT,
    phone_enc TEXT,
    locale VARCHAR(10) NOT NULL DEFAULT 'tr',
    status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('pending', 'active', 'suspended')),
    email_verified_at TIMESTAMPTZ,
    last_seen_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);

-- Indexing for high-frequency queries
CREATE INDEX IF NOT EXISTS idx_users_email ON public.users(email);
CREATE INDEX IF NOT EXISTS idx_users_status ON public.users(status) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_users_deleted_at ON public.users(deleted_at);

-- 3. Profiles View (Backward compatibility and convenience alias)
CREATE OR REPLACE VIEW public.profiles AS
SELECT 
    id,
    email,
    display_name,
    first_name,
    last_name,
    avatar_url,
    birth_date_enc,
    phone_enc,
    locale,
    status,
    email_verified_at,
    last_seen_at,
    created_at,
    updated_at,
    deleted_at
FROM public.users;

-- 4. User Roles Table (Supports multi-role assignment §3.1)
CREATE TABLE IF NOT EXISTS public.user_roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    role VARCHAR(30) NOT NULL CHECK (role IN ('STUDENT', 'TEACHER', 'SUPER_ADMIN')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_user_roles_user_role UNIQUE (user_id, role)
);

CREATE INDEX IF NOT EXISTS idx_user_roles_user_id ON public.user_roles(user_id);
CREATE INDEX IF NOT EXISTS idx_user_roles_role ON public.user_roles(role);

-- 5. Student Profiles Extension (§5.1)
CREATE TABLE IF NOT EXISTS public.student_profiles (
    user_id UUID PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
    target_level VARCHAR(5) CHECK (target_level IN ('A1', 'A2', 'B1', 'B2', 'C1', 'C2')),
    current_level VARCHAR(5) CHECK (current_level IN ('A1', 'A2', 'B1', 'B2', 'C1', 'C2')),
    target_language_variant VARCHAR(20) DEFAULT 'British' CHECK (target_language_variant IN ('British', 'American')),
    three_month_goal_text TEXT,
    goal_set_at TIMESTAMPTZ,
    goal_progress INTEGER DEFAULT 0 CHECK (goal_progress >= 0 AND goal_progress <= 100),
    bio TEXT,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Teacher Permission Profiles (§3.3)
CREATE TABLE IF NOT EXISTS public.teacher_permission_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(50) NOT NULL UNIQUE,
    permissions JSONB NOT NULL DEFAULT '{}'::jsonb,
    is_template BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Seed default teacher templates (§3.3 Junior / Standard / Lead)
INSERT INTO public.teacher_permission_profiles (name, is_template, permissions)
VALUES 
(
    'Junior',
    true,
    '{
        "can_call_class": false,
        "can_export_metrics": false,
        "can_view_ai_analysis": false,
        "can_create_events": true,
        "can_open_speaking_rooms": true,
        "can_send_direct_messages": true
    }'::jsonb
),
(
    'Standard',
    true,
    '{
        "can_call_class": true,
        "can_export_metrics": false,
        "can_view_ai_analysis": true,
        "can_create_events": true,
        "can_open_speaking_rooms": true,
        "can_send_direct_messages": true
    }'::jsonb
),
(
    'Lead',
    true,
    '{
        "can_call_class": true,
        "can_export_metrics": true,
        "can_view_ai_analysis": true,
        "can_create_events": true,
        "can_open_speaking_rooms": true,
        "can_send_direct_messages": true,
        "can_manage_class_invites": true
    }'::jsonb
)
ON CONFLICT (name) DO NOTHING;

-- 7. Teacher Profiles Extension (§5.1)
CREATE TABLE IF NOT EXISTS public.teacher_profiles (
    user_id UUID PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
    bio TEXT,
    specialties TEXT[] DEFAULT ARRAY[]::TEXT[],
    permission_profile_id UUID REFERENCES public.teacher_permission_profiles(id) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Updated At Trigger Function
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS tr_users_updated_at ON public.users;
CREATE TRIGGER tr_users_updated_at
    BEFORE UPDATE ON public.users
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS tr_student_profiles_updated_at ON public.student_profiles;
CREATE TRIGGER tr_student_profiles_updated_at
    BEFORE UPDATE ON public.student_profiles
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS tr_teacher_profiles_updated_at ON public.teacher_profiles;
CREATE TRIGGER tr_teacher_profiles_updated_at
    BEFORE UPDATE ON public.teacher_profiles
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

-- 9. Trigger on auth.users for new signups
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER AS $$
DECLARE
    default_role VARCHAR(30);
    raw_role VARCHAR(30);
BEGIN
    raw_role := COALESCE(NEW.raw_user_meta_data->>'role', 'STUDENT');
    IF raw_role NOT IN ('STUDENT', 'TEACHER', 'SUPER_ADMIN') THEN
        default_role := 'STUDENT';
    ELSE
        default_role := raw_role;
    END IF;

    -- Insert into public.users
    INSERT INTO public.users (
        id,
        email,
        display_name,
        first_name,
        last_name,
        avatar_url,
        locale,
        status,
        email_verified_at,
        created_at,
        updated_at
    ) VALUES (
        NEW.id,
        NEW.email,
        COALESCE(NEW.raw_user_meta_data->>'display_name', split_part(NEW.email, '@', 1)),
        NEW.raw_user_meta_data->>'first_name',
        NEW.raw_user_meta_data->>'last_name',
        NEW.raw_user_meta_data->>'avatar_url',
        COALESCE(NEW.raw_user_meta_data->>'locale', 'tr'),
        'active',
        CASE WHEN NEW.email_confirmed_at IS NOT NULL THEN NEW.email_confirmed_at ELSE NULL END,
        NOW(),
        NOW()
    ) ON CONFLICT (id) DO UPDATE SET
        email = EXCLUDED.email,
        updated_at = NOW();

    -- Assign initial role
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, default_role)
    ON CONFLICT (user_id, role) DO NOTHING;

    -- Initialize student profile if role is STUDENT
    IF default_role = 'STUDENT' THEN
        INSERT INTO public.student_profiles (user_id, target_level, current_level)
        VALUES (NEW.id, 'B1', 'A2')
        ON CONFLICT (user_id) DO NOTHING;
    END IF;

    -- Initialize teacher profile if role is TEACHER
    IF default_role = 'TEACHER' THEN
        INSERT INTO public.teacher_profiles (user_id)
        VALUES (NEW.id)
        ON CONFLICT (user_id) DO NOTHING;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Connect trigger to auth.users if auth schema exists
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'auth') THEN
        DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
        CREATE TRIGGER on_auth_user_created
            AFTER INSERT ON auth.users
            FOR EACH ROW
            EXECUTE FUNCTION public.handle_new_auth_user();
    END IF;
END $$;
