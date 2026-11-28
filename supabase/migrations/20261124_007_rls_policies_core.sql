-- 20261124_007_rls_policies_core.sql
-- Row Level Security (RLS) Policies for Identity, Profiles & Core Configuration
-- Conforms to Master Specification §3.1, §3.2, §4.3 and docs/PERMISSIONS.md

-- ==============================================================================
-- 1. USERS TABLE
-- ==============================================================================
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "users_select_policy" ON public.users;
CREATE POLICY "users_select_policy" ON public.users
    FOR SELECT
    USING (
        -- User can view own profile
        id = auth.uid()
        -- Super Admin can view all users
        OR public.is_super_admin(auth.uid())
        -- Teachers can view users (scoped queries handle specific class student visibility)
        OR public.is_teacher(auth.uid())
    );

DROP POLICY IF EXISTS "users_update_policy" ON public.users;
CREATE POLICY "users_update_policy" ON public.users
    FOR UPDATE
    USING (
        id = auth.uid()
        OR public.is_super_admin(auth.uid())
    )
    WITH CHECK (
        id = auth.uid()
        OR public.is_super_admin(auth.uid())
    );

-- ==============================================================================
-- 2. USER ROLES TABLE
-- ==============================================================================
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "user_roles_select_policy" ON public.user_roles;
CREATE POLICY "user_roles_select_policy" ON public.user_roles
    FOR SELECT
    USING (
        user_id = auth.uid()
        OR public.is_super_admin(auth.uid())
    );

DROP POLICY IF EXISTS "user_roles_admin_all" ON public.user_roles;
CREATE POLICY "user_roles_admin_all" ON public.user_roles
    FOR ALL
    USING (public.is_super_admin(auth.uid()))
    WITH CHECK (public.is_super_admin(auth.uid()));

-- ==============================================================================
-- 3. STUDENT PROFILES TABLE
-- ==============================================================================
ALTER TABLE public.student_profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "student_profiles_select_policy" ON public.student_profiles;
CREATE POLICY "student_profiles_select_policy" ON public.student_profiles
    FOR SELECT
    USING (
        user_id = auth.uid()
        OR public.is_teacher(auth.uid())
        OR public.is_super_admin(auth.uid())
    );

DROP POLICY IF EXISTS "student_profiles_update_policy" ON public.student_profiles;
CREATE POLICY "student_profiles_update_policy" ON public.student_profiles
    FOR UPDATE
    USING (
        user_id = auth.uid()
        OR public.is_super_admin(auth.uid())
    )
    WITH CHECK (
        user_id = auth.uid()
        OR public.is_super_admin(auth.uid())
    );

-- ==============================================================================
-- 4. TEACHER PROFILES TABLE
-- ==============================================================================
ALTER TABLE public.teacher_profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "teacher_profiles_select_policy" ON public.teacher_profiles;
CREATE POLICY "teacher_profiles_select_policy" ON public.teacher_profiles
    FOR SELECT
    USING (true); -- Authenticated users can see teacher profiles

DROP POLICY IF EXISTS "teacher_profiles_update_policy" ON public.teacher_profiles;
CREATE POLICY "teacher_profiles_update_policy" ON public.teacher_profiles
    FOR UPDATE
    USING (
        user_id = auth.uid()
        OR public.is_super_admin(auth.uid())
    )
    WITH CHECK (
        user_id = auth.uid()
        OR public.is_super_admin(auth.uid())
    );

-- ==============================================================================
-- 5. TEACHER PERMISSION PROFILES TABLE
-- ==============================================================================
ALTER TABLE public.teacher_permission_profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "teacher_permission_profiles_select" ON public.teacher_permission_profiles;
CREATE POLICY "teacher_permission_profiles_select" ON public.teacher_permission_profiles
    FOR SELECT
    USING (
        public.is_teacher(auth.uid())
        OR public.is_super_admin(auth.uid())
    );

DROP POLICY IF EXISTS "teacher_permission_profiles_admin_all" ON public.teacher_permission_profiles;
CREATE POLICY "teacher_permission_profiles_admin_all" ON public.teacher_permission_profiles
    FOR ALL
    USING (public.is_super_admin(auth.uid()))
    WITH CHECK (public.is_super_admin(auth.uid()));

-- ==============================================================================
-- 6. INVITATIONS TABLE
-- ==============================================================================
ALTER TABLE public.invitations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "invitations_select_policy" ON public.invitations;
CREATE POLICY "invitations_select_policy" ON public.invitations
    FOR SELECT
    USING (
        created_by = auth.uid()
        OR public.is_super_admin(auth.uid())
    );

DROP POLICY IF EXISTS "invitations_insert_policy" ON public.invitations;
CREATE POLICY "invitations_insert_policy" ON public.invitations
    FOR INSERT
    WITH CHECK (
        public.is_teacher(auth.uid())
        OR public.is_super_admin(auth.uid())
    );

DROP POLICY IF EXISTS "invitations_admin_all" ON public.invitations;
CREATE POLICY "invitations_admin_all" ON public.invitations
    FOR ALL
    USING (public.is_super_admin(auth.uid()))
    WITH CHECK (public.is_super_admin(auth.uid()));

-- ==============================================================================
-- 7. AUTH SESSIONS TABLE
-- ==============================================================================
ALTER TABLE public.auth_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "auth_sessions_select_policy" ON public.auth_sessions;
CREATE POLICY "auth_sessions_select_policy" ON public.auth_sessions
    FOR SELECT
    USING (
        user_id = auth.uid()
        OR public.is_super_admin(auth.uid())
    );

DROP POLICY IF EXISTS "auth_sessions_update_policy" ON public.auth_sessions;
CREATE POLICY "auth_sessions_update_policy" ON public.auth_sessions
    FOR UPDATE
    USING (
        user_id = auth.uid()
        OR public.is_super_admin(auth.uid())
    );

-- ==============================================================================
-- 8. MFA BACKUP CODES TABLE
-- ==============================================================================
ALTER TABLE public.mfa_backup_codes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "mfa_backup_codes_select_policy" ON public.mfa_backup_codes;
CREATE POLICY "mfa_backup_codes_select_policy" ON public.mfa_backup_codes
    FOR SELECT
    USING (
        user_id = auth.uid()
        OR public.is_super_admin(auth.uid())
    );

-- ==============================================================================
-- 9. SYSTEM SETTINGS TABLE
-- ==============================================================================
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "system_settings_select_policy" ON public.system_settings;
CREATE POLICY "system_settings_select_policy" ON public.system_settings
    FOR SELECT
    USING (true);

DROP POLICY IF EXISTS "system_settings_admin_all" ON public.system_settings;
CREATE POLICY "system_settings_admin_all" ON public.system_settings
    FOR ALL
    USING (public.is_super_admin(auth.uid()))
    WITH CHECK (public.is_super_admin(auth.uid()));
