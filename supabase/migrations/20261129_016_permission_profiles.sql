-- 20261129_016_permission_profiles.sql
-- T-0047: Yetki profil tablosu (teacher_permission_profiles) + şablonlar
-- Spec refs: §3.3 (Öğretmen İzin Profilleri), §3.4 (İzin Matrisi), §11.3
-- Kaynak: docs/PERMISSIONS.md §3 (14 izin anahtarı, Junior/Standard/Lead şablonları)
--
-- 001'de oluşturulan tablo ve 6 anahtarlı örnek JSON, PERMISSIONS.md'deki tam
-- matrise genişletilir. Şablonlar idempotent olarak tohumlanır.

-- ==============================================================================
-- 1. Tablo (güvenli tekrar)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.teacher_permission_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(50) NOT NULL UNIQUE,
    permissions JSONB NOT NULL DEFAULT '{}'::jsonb,
    is_template BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==============================================================================
-- 2. Constraint'ler ve indeksler
-- ==============================================================================
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'chk_permission_profiles_object'
    ) THEN
        ALTER TABLE public.teacher_permission_profiles
            ADD CONSTRAINT chk_permission_profiles_object
            CHECK (jsonb_typeof(permissions) = 'object');
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'chk_permission_profiles_name'
    ) THEN
        ALTER TABLE public.teacher_permission_profiles
            ADD CONSTRAINT chk_permission_profiles_name
            CHECK (char_length(btrim(name)) BETWEEN 2 AND 50);
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_permission_profiles_template
    ON public.teacher_permission_profiles(is_template);

-- ==============================================================================
-- 3. updated_at trigger
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS tr_permission_profiles_updated_at ON public.teacher_permission_profiles;
CREATE TRIGGER tr_permission_profiles_updated_at
    BEFORE UPDATE ON public.teacher_permission_profiles
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

-- ==============================================================================
-- 4. Şablonlar (Junior / Standard / Lead) — PERMISSIONS.md §3
-- ==============================================================================
INSERT INTO public.teacher_permission_profiles (name, is_template, permissions)
VALUES
(
    'Junior',
    true,
    '{
        "view_student_game_metrics": "own_students",
        "view_student_session_logs": "summary",
        "view_student_speaking_stats": "summary",
        "view_student_error_analysis": false,
        "metrics_time_window": "7d",
        "view_student_pii": false,
        "can_create_events": true,
        "can_create_groups": true,
        "can_start_lesson_call": false,
        "can_send_pdf": true,
        "can_export_data": false,
        "can_view_speaking_recordings": false,
        "can_add_outside_students": false,
        "max_group_size": 25,
        "max_event_participants": 50
    }'::jsonb
),
(
    'Standard',
    true,
    '{
        "view_student_game_metrics": "own_students",
        "view_student_session_logs": "summary",
        "view_student_speaking_stats": "summary",
        "view_student_error_analysis": true,
        "metrics_time_window": "30d",
        "view_student_pii": false,
        "can_create_events": true,
        "can_create_groups": true,
        "can_start_lesson_call": true,
        "can_send_pdf": true,
        "can_export_data": false,
        "can_view_speaking_recordings": false,
        "can_add_outside_students": false,
        "max_group_size": 25,
        "max_event_participants": 50
    }'::jsonb
),
(
    'Lead',
    true,
    '{
        "view_student_game_metrics": "all_class",
        "view_student_session_logs": "detailed",
        "view_student_speaking_stats": "detailed",
        "view_student_error_analysis": true,
        "metrics_time_window": "90d",
        "view_student_pii": false,
        "can_create_events": true,
        "can_create_groups": true,
        "can_start_lesson_call": true,
        "can_send_pdf": true,
        "can_export_data": true,
        "can_view_speaking_recordings": false,
        "can_add_outside_students": true,
        "max_group_size": 100,
        "max_event_participants": 100
    }'::jsonb
)
ON CONFLICT (name) DO UPDATE SET
    is_template = true,
    permissions = EXCLUDED.permissions;

-- ==============================================================================
-- 5. Dokümantasyon
-- ==============================================================================
COMMENT ON TABLE public.teacher_permission_profiles IS 'Öğretmen izin profilleri (şablon veya özel). Anahtarlar: docs/PERMISSIONS.md §3.';
COMMENT ON COLUMN public.teacher_permission_profiles.is_template IS 'true = sistem şablonu (Junior/Standard/Lead); false = öğretmene özel profil.';
