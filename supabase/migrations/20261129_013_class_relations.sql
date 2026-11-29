-- 20261129_013_class_relations.sql
-- T-0040: Sınıf-öğretmen ve sınıf-öğrenci ilişki tabloları + RLS
-- Spec refs: §3.3, §5.1, §6.1, §6.2, §11.3 / ERD.md class_teachers & class_students
--
-- NOT: 20261124_008_scope_filter_functions.sql tabloları iskelet olarak oluşturmuştur.
-- Bu migration tabloları yeniden yaratmaz; indeks, RLS ve yardımcı fonksiyon ekler.

-- ==============================================================================
-- 1. Tablolar (008 çalışmamış ortamlar için güvenli tekrar)
-- ==============================================================================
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

-- ==============================================================================
-- 2. İndeksler (PK sınıf bazlı; kullanıcı bazlı sorgular için ters indeksler)
-- ==============================================================================
CREATE INDEX IF NOT EXISTS idx_class_teachers_teacher_id
    ON public.class_teachers(teacher_id);
CREATE INDEX IF NOT EXISTS idx_class_students_student_id
    ON public.class_students(student_id);
CREATE INDEX IF NOT EXISTS idx_class_students_active
    ON public.class_students(class_id) WHERE left_at IS NULL;

-- ==============================================================================
-- 3. Yardımcı fonksiyon: sınıf sahibi (recursion-safe)
--    classes policy'leri class_teachers'a, class_teachers policy'leri classes'a
--    bakar; her iki yön de SECURITY DEFINER fonksiyonlarla çözülür.
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.is_class_owner(_class_id UUID, _user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.classes
        WHERE id = _class_id AND created_by = _user_id
    );
$$;

-- ==============================================================================
-- 4. class_teachers RLS
-- ==============================================================================
ALTER TABLE public.class_teachers ENABLE ROW LEVEL SECURITY;

-- Sınıfı görebilen herkes öğretmen listesini görebilir.
DROP POLICY IF EXISTS "class_teachers_select_policy" ON public.class_teachers;
CREATE POLICY "class_teachers_select_policy" ON public.class_teachers
    FOR SELECT
    USING (
        teacher_id = auth.uid()
        OR public.is_super_admin(auth.uid())
        OR public.is_class_teacher(class_id, auth.uid())
        OR public.is_class_student(class_id, auth.uid())
    );

-- Öğretmen ataması yalnızca sınıf sahibi veya süper admin.
DROP POLICY IF EXISTS "class_teachers_insert_policy" ON public.class_teachers;
CREATE POLICY "class_teachers_insert_policy" ON public.class_teachers
    FOR INSERT
    WITH CHECK (
        public.is_super_admin(auth.uid())
        OR public.is_class_owner(class_id, auth.uid())
    );

DROP POLICY IF EXISTS "class_teachers_delete_policy" ON public.class_teachers;
CREATE POLICY "class_teachers_delete_policy" ON public.class_teachers
    FOR DELETE
    USING (
        public.is_super_admin(auth.uid())
        OR public.is_class_owner(class_id, auth.uid())
    );

-- ==============================================================================
-- 5. class_students RLS
-- ==============================================================================
ALTER TABLE public.class_students ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "class_students_select_policy" ON public.class_students;
CREATE POLICY "class_students_select_policy" ON public.class_students
    FOR SELECT
    USING (
        student_id = auth.uid()
        OR public.is_super_admin(auth.uid())
        OR public.is_class_teacher(class_id, auth.uid())
    );

DROP POLICY IF EXISTS "class_students_insert_policy" ON public.class_students;
CREATE POLICY "class_students_insert_policy" ON public.class_students
    FOR INSERT
    WITH CHECK (
        public.is_super_admin(auth.uid())
        OR public.is_class_owner(class_id, auth.uid())
    );

DROP POLICY IF EXISTS "class_students_update_policy" ON public.class_students;
CREATE POLICY "class_students_update_policy" ON public.class_students
    FOR UPDATE
    USING (
        public.is_super_admin(auth.uid())
        OR public.is_class_owner(class_id, auth.uid())
    )
    WITH CHECK (
        public.is_super_admin(auth.uid())
        OR public.is_class_owner(class_id, auth.uid())
    );

DROP POLICY IF EXISTS "class_students_delete_policy" ON public.class_students;
CREATE POLICY "class_students_delete_policy" ON public.class_students
    FOR DELETE
    USING (
        public.is_super_admin(auth.uid())
        OR public.is_class_owner(class_id, auth.uid())
    );

-- ==============================================================================
-- 6. Dokümantasyon
-- ==============================================================================
COMMENT ON TABLE public.class_teachers IS 'Sınıf-öğretmen atamaları (E-CLASS).';
COMMENT ON TABLE public.class_students IS 'Sınıf-öğrenci kayıtları; left_at dolu ise öğrenci ayrılmıştır.';
COMMENT ON COLUMN public.class_students.left_at IS 'Öğrencinin sınıftan ayrılma zamanı; NULL = aktif üyelik.';
