-- 20261129_015_group_scope_rls.sql
-- T-0045: Grup scope kuralları ve RLS
-- Spec refs: §3.2, §3.3, §5.1, §6.2, §11.3 / ERD.md "group_members"
--
-- group_members tablosu 008'de oluşturulmuştu. Bu migration:
--  - ERD'deki role_in_group alanını ekler
--  - ters indeksleri ekler
--  - recursion-safe RLS politikalarını tanımlar

-- ==============================================================================
-- 1. Tablo (güvenli tekrar)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.group_members (
    group_id UUID NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    left_at TIMESTAMPTZ,
    PRIMARY KEY (group_id, user_id)
);

-- ==============================================================================
-- 2. role_in_group alanı (ERD: admin | member)
-- ==============================================================================
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'group_members'
          AND column_name = 'role_in_group'
    ) THEN
        ALTER TABLE public.group_members
            ADD COLUMN role_in_group VARCHAR(20) NOT NULL DEFAULT 'member';
    END IF;
END $$;

UPDATE public.group_members
SET role_in_group = 'member'
WHERE role_in_group IS NULL OR role_in_group NOT IN ('admin', 'member');

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'chk_group_members_role'
    ) THEN
        ALTER TABLE public.group_members
            ADD CONSTRAINT chk_group_members_role
            CHECK (role_in_group IN ('admin', 'member'));
    END IF;
END $$;

-- ==============================================================================
-- 3. İndeksler
-- ==============================================================================
CREATE INDEX IF NOT EXISTS idx_group_members_user_id ON public.group_members(user_id);
CREATE INDEX IF NOT EXISTS idx_group_members_active
    ON public.group_members(group_id) WHERE left_at IS NULL;

-- ==============================================================================
-- 4. Row Level Security
--    Erişim kontrolleri SECURITY DEFINER yardımcılarıyla yapılır:
--    is_group_member (T-0043) ve is_group_owner (T-0043).
-- ==============================================================================
ALTER TABLE public.group_members ENABLE ROW LEVEL SECURITY;

-- Üye listesi: kendi kaydı, süper admin, grup sahibi veya aktif üyeler.
DROP POLICY IF EXISTS "group_members_select_policy" ON public.group_members;
CREATE POLICY "group_members_select_policy" ON public.group_members
    FOR SELECT
    USING (
        user_id = auth.uid()
        OR public.is_super_admin(auth.uid())
        OR public.is_group_owner(group_id, auth.uid())
        OR public.is_group_member(group_id, auth.uid())
    );

-- Üye ekleme: grup sahibi veya süper admin.
DROP POLICY IF EXISTS "group_members_insert_policy" ON public.group_members;
CREATE POLICY "group_members_insert_policy" ON public.group_members
    FOR INSERT
    WITH CHECK (
        public.is_super_admin(auth.uid())
        OR public.is_group_owner(group_id, auth.uid())
    );

-- Üyelik güncelleme (left_at, role_in_group): grup sahibi veya süper admin.
DROP POLICY IF EXISTS "group_members_update_policy" ON public.group_members;
CREATE POLICY "group_members_update_policy" ON public.group_members
    FOR UPDATE
    USING (
        public.is_super_admin(auth.uid())
        OR public.is_group_owner(group_id, auth.uid())
    )
    WITH CHECK (
        public.is_super_admin(auth.uid())
        OR public.is_group_owner(group_id, auth.uid())
    );

-- Üye silme: grup sahibi veya süper admin (uygulama soft leave kullanır).
DROP POLICY IF EXISTS "group_members_delete_policy" ON public.group_members;
CREATE POLICY "group_members_delete_policy" ON public.group_members
    FOR DELETE
    USING (
        public.is_super_admin(auth.uid())
        OR public.is_group_owner(group_id, auth.uid())
    );

-- ==============================================================================
-- 5. Dokümantasyon
-- ==============================================================================
COMMENT ON TABLE public.group_members IS 'Grup üyelikleri; left_at dolu ise üye ayrılmıştır.';
COMMENT ON COLUMN public.group_members.role_in_group IS 'Grup içi rol: admin | member (sahiplik groups.created_by ile belirlenir).';
COMMENT ON COLUMN public.group_members.left_at IS 'Üyenin gruptan ayrılma zamanı; NULL = aktif üyelik.';
