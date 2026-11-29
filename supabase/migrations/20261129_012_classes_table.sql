-- 20261129_012_classes_table.sql
-- T-0038: Sınıf tablosu (classes) + migration
-- Spec refs: §3.3 (öğretmen izin profilleri), §5.1 (kimlik/organizasyon tabloları),
--            §6.1-§6.2 (sınıflar ve gruplar), §11.3 (veri bütünlüğü)
-- ERD.md: classes { id, name, level, description, created_by, status, created_at, updated_at }
--
-- NOT: 20261124_008_scope_filter_functions.sql bu tabloyu iskelet olarak oluşturmuştur.
-- Bu migration tabloyu yeniden yaratmaz; constraint, index, trigger, RLS ve FK ekler.

-- ==============================================================================
-- 1. Tablo (008 çalışmamış ortamlar için güvenli tekrar)
-- ==============================================================================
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

-- ==============================================================================
-- 2. Mevcut veriyi constraint'lere hazırla (savunmacı normalizasyon)
-- ==============================================================================
UPDATE public.classes
SET level = 'B1'
WHERE level IS NULL OR level NOT IN ('A1', 'A2', 'B1', 'B2', 'C1', 'C2');

UPDATE public.classes
SET status = 'active'
WHERE status IS NULL OR status NOT IN ('active', 'archived');

UPDATE public.classes
SET name = 'Adsız Sınıf'
WHERE name IS NULL OR btrim(name) = '';

-- ==============================================================================
-- 3. Constraint'ler (idempotent)
-- ==============================================================================
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'chk_classes_level'
    ) THEN
        ALTER TABLE public.classes
            ADD CONSTRAINT chk_classes_level
            CHECK (level IN ('A1', 'A2', 'B1', 'B2', 'C1', 'C2'));
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'chk_classes_status'
    ) THEN
        ALTER TABLE public.classes
            ADD CONSTRAINT chk_classes_status
            CHECK (status IN ('active', 'archived'));
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'chk_classes_name_not_blank'
    ) THEN
        ALTER TABLE public.classes
            ADD CONSTRAINT chk_classes_name_not_blank
            CHECK (char_length(btrim(name)) BETWEEN 2 AND 100);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'chk_classes_description_length'
    ) THEN
        ALTER TABLE public.classes
            ADD CONSTRAINT chk_classes_description_length
            CHECK (description IS NULL OR char_length(description) <= 2000);
    END IF;
END $$;

-- ==============================================================================
-- 4. İndeksler
-- ==============================================================================
CREATE INDEX IF NOT EXISTS idx_classes_created_by ON public.classes(created_by);
CREATE INDEX IF NOT EXISTS idx_classes_status ON public.classes(status);
CREATE INDEX IF NOT EXISTS idx_classes_level ON public.classes(level);
CREATE INDEX IF NOT EXISTS idx_classes_created_at ON public.classes(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_classes_name_lower ON public.classes(lower(name));

-- ==============================================================================
-- 5. updated_at trigger (handle_updated_at: 20261124_001_identity_profiles.sql)
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS tr_classes_updated_at ON public.classes;
CREATE TRIGGER tr_classes_updated_at
    BEFORE UPDATE ON public.classes
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

-- ==============================================================================
-- 6. RLS yardımcı fonksiyonları (recursion-safe, SECURITY DEFINER)
--    classes policy'leri class_teachers/class_students tablolarına bakar;
--    T-0040 bu tablolara kendi policy'lerini eklediğinde çapraz referans
--    sonsuz döngüye girmesin diye erişim kontrolleri definer fonksiyonlardadır.
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.is_class_teacher(_class_id UUID, _user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.class_teachers
        WHERE class_id = _class_id AND teacher_id = _user_id
    );
$$;

CREATE OR REPLACE FUNCTION public.is_class_student(_class_id UUID, _user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.class_students
        WHERE class_id = _class_id
          AND student_id = _user_id
          AND left_at IS NULL
    );
$$;

-- ==============================================================================
-- 7. Row Level Security
-- ==============================================================================
ALTER TABLE public.classes ENABLE ROW LEVEL SECURITY;

-- SELECT: süper admin tümünü, öğretmen atandığı, öğrenci kayıtlı olduğu sınıfı görür.
DROP POLICY IF EXISTS "classes_select_policy" ON public.classes;
CREATE POLICY "classes_select_policy" ON public.classes
    FOR SELECT
    USING (
        public.is_super_admin(auth.uid())
        OR created_by = auth.uid()
        OR public.is_class_teacher(id, auth.uid())
        OR public.is_class_student(id, auth.uid())
    );

-- INSERT: yalnızca öğretmen/süper admin ve kaydı kendi adına oluşturarak.
DROP POLICY IF EXISTS "classes_insert_policy" ON public.classes;
CREATE POLICY "classes_insert_policy" ON public.classes
    FOR INSERT
    WITH CHECK (
        created_by = auth.uid()
        AND (public.is_teacher(auth.uid()) OR public.is_super_admin(auth.uid()))
    );

-- UPDATE: sınıf sahibi veya süper admin.
DROP POLICY IF EXISTS "classes_update_policy" ON public.classes;
CREATE POLICY "classes_update_policy" ON public.classes
    FOR UPDATE
    USING (
        created_by = auth.uid()
        OR public.is_super_admin(auth.uid())
    )
    WITH CHECK (
        created_by = auth.uid()
        OR public.is_super_admin(auth.uid())
    );

-- DELETE: yalnızca süper admin (öğretmenler arşivler: status = 'archived').
DROP POLICY IF EXISTS "classes_delete_policy" ON public.classes;
CREATE POLICY "classes_delete_policy" ON public.classes
    FOR DELETE
    USING (public.is_super_admin(auth.uid()));

-- ==============================================================================
-- 8. invitations.class_id FK (migration 002'de ertelenen bağlantı)
-- ==============================================================================
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = 'invitations'
    ) AND NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'fk_invitations_class_id'
    ) THEN
        ALTER TABLE public.invitations
            ADD CONSTRAINT fk_invitations_class_id
            FOREIGN KEY (class_id) REFERENCES public.classes(id) ON DELETE SET NULL;
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_invitations_class_id ON public.invitations(class_id);

-- ==============================================================================
-- 9. Dokümantasyon
-- ==============================================================================
COMMENT ON TABLE public.classes IS 'Sınıf kayıtları (E-CLASS). Öğretmenler oluşturur, öğrenciler üye olur.';
COMMENT ON COLUMN public.classes.level IS 'CEFR seviyesi: A1, A2, B1, B2, C1, C2.';
COMMENT ON COLUMN public.classes.status IS 'active = kullanımda, archived = arşiv (fiziksel silme yerine).';
COMMENT ON COLUMN public.classes.created_by IS 'Sınıfı oluşturan öğretmen/yönetici; kullanıcı silinirse NULL olur.';
