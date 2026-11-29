-- 20261129_014_groups_table.sql
-- T-0043: Grup tablosu + migration
-- Spec refs: §3.3, §5.1, §6.1, §6.2, §11.3 / ERD.md "groups"
--
-- NOT: 20261124_008_scope_filter_functions.sql groups tablosunu iskelet olarak
-- oluşturmuştur. Bu migration tabloyu yeniden yaratmaz; constraint, index,
-- trigger, RLS ve invitations.group_id FK'sini ekler.

-- ==============================================================================
-- 1. Tablo (008 çalışmamış ortamlar için güvenli tekrar)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.groups (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL,
    type VARCHAR(30) NOT NULL DEFAULT 'custom',
    created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==============================================================================
-- 2. Savunmacı normalizasyon
-- ==============================================================================
UPDATE public.groups
SET type = 'custom'
WHERE type IS NULL OR type NOT IN ('custom', 'class_auto');

UPDATE public.groups
SET name = 'Adsız Grup'
WHERE name IS NULL OR btrim(name) = '';

-- ==============================================================================
-- 3. Constraint'ler (idempotent)
-- ==============================================================================
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'chk_groups_type'
    ) THEN
        ALTER TABLE public.groups
            ADD CONSTRAINT chk_groups_type
            CHECK (type IN ('custom', 'class_auto'));
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'chk_groups_name_not_blank'
    ) THEN
        ALTER TABLE public.groups
            ADD CONSTRAINT chk_groups_name_not_blank
            CHECK (char_length(btrim(name)) BETWEEN 2 AND 100);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'chk_groups_description_length'
    ) THEN
        ALTER TABLE public.groups
            ADD CONSTRAINT chk_groups_description_length
            CHECK (description IS NULL OR char_length(description) <= 2000);
    END IF;
END $$;

-- ==============================================================================
-- 4. İndeksler
-- ==============================================================================
CREATE INDEX IF NOT EXISTS idx_groups_created_by ON public.groups(created_by);
CREATE INDEX IF NOT EXISTS idx_groups_type ON public.groups(type);
CREATE INDEX IF NOT EXISTS idx_groups_created_at ON public.groups(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_groups_name_lower ON public.groups(lower(name));

-- ==============================================================================
-- 5. updated_at trigger
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS tr_groups_updated_at ON public.groups;
CREATE TRIGGER tr_groups_updated_at
    BEFORE UPDATE ON public.groups
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

-- ==============================================================================
-- 6. RLS yardımcı fonksiyonları (recursion-safe)
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.is_group_member(_group_id UUID, _user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.group_members
        WHERE group_id = _group_id
          AND user_id = _user_id
          AND left_at IS NULL
    );
$$;

CREATE OR REPLACE FUNCTION public.is_group_owner(_group_id UUID, _user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.groups
        WHERE id = _group_id AND created_by = _user_id
    );
$$;

-- ==============================================================================
-- 7. Row Level Security
-- ==============================================================================
ALTER TABLE public.groups ENABLE ROW LEVEL SECURITY;

-- SELECT: süper admin tümünü, sahip ve üyeler kendi grubunu görür.
DROP POLICY IF EXISTS "groups_select_policy" ON public.groups;
CREATE POLICY "groups_select_policy" ON public.groups
    FOR SELECT
    USING (
        public.is_super_admin(auth.uid())
        OR created_by = auth.uid()
        OR public.is_group_member(id, auth.uid())
    );

-- INSERT: öğretmen/süper admin, kaydı kendi adına oluşturarak.
DROP POLICY IF EXISTS "groups_insert_policy" ON public.groups;
CREATE POLICY "groups_insert_policy" ON public.groups
    FOR INSERT
    WITH CHECK (
        created_by = auth.uid()
        AND (public.is_teacher(auth.uid()) OR public.is_super_admin(auth.uid()))
    );

-- UPDATE: grup sahibi veya süper admin.
DROP POLICY IF EXISTS "groups_update_policy" ON public.groups;
CREATE POLICY "groups_update_policy" ON public.groups
    FOR UPDATE
    USING (
        created_by = auth.uid()
        OR public.is_super_admin(auth.uid())
    )
    WITH CHECK (
        created_by = auth.uid()
        OR public.is_super_admin(auth.uid())
    );

-- DELETE: yalnızca süper admin.
DROP POLICY IF EXISTS "groups_delete_policy" ON public.groups;
CREATE POLICY "groups_delete_policy" ON public.groups
    FOR DELETE
    USING (public.is_super_admin(auth.uid()));

-- ==============================================================================
-- 8. invitations.group_id FK (migration 002'de ertelenen bağlantı)
-- ==============================================================================
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = 'invitations'
    ) AND NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'fk_invitations_group_id'
    ) THEN
        ALTER TABLE public.invitations
            ADD CONSTRAINT fk_invitations_group_id
            FOREIGN KEY (group_id) REFERENCES public.groups(id) ON DELETE SET NULL;
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_invitations_group_id ON public.invitations(group_id);

-- ==============================================================================
-- 9. Dokümantasyon
-- ==============================================================================
COMMENT ON TABLE public.groups IS 'Özel çalışma grupları (E-GROUP).';
COMMENT ON COLUMN public.groups.type IS 'custom = elle oluşturulan grup, class_auto = sınıftan otomatik türetilen grup.';
COMMENT ON COLUMN public.groups.created_by IS 'Grubu oluşturan öğretmen/yönetici; kullanıcı silinirse NULL olur.';
