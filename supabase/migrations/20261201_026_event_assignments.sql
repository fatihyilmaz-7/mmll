-- 20261201_026_event_assignments.sql
-- T-0073: Event-assignment tablosu + teslim tarihi mantığı
-- ERD.md: event_assignments { id, event_id, title, description, pdf_file_id, due_at, created_by, created_at }
-- Teslim tarihi iş kuralları (gelecek tarih zorunluluğu, geçmiş ödev durumu)
-- uygulama katmanında: src/lib/assignments/due-date.ts

CREATE TABLE IF NOT EXISTS public.event_assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    description TEXT,
    pdf_file_id UUID REFERENCES public.files(id) ON DELETE SET NULL,
    due_at TIMESTAMPTZ,
    created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_event_assignments_title') THEN
        ALTER TABLE public.event_assignments ADD CONSTRAINT chk_event_assignments_title
            CHECK (char_length(btrim(title)) BETWEEN 3 AND 200);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_event_assignments_description') THEN
        ALTER TABLE public.event_assignments ADD CONSTRAINT chk_event_assignments_description
            CHECK (description IS NULL OR char_length(description) <= 4000);
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_event_assignments_event ON public.event_assignments(event_id);
CREATE INDEX IF NOT EXISTS idx_event_assignments_due_at ON public.event_assignments(due_at);
CREATE INDEX IF NOT EXISTS idx_event_assignments_pdf ON public.event_assignments(pdf_file_id);

-- ==============================================================================
-- RLS
-- ==============================================================================
ALTER TABLE public.event_assignments ENABLE ROW LEVEL SECURITY;

-- Ödevi, etkinliği görebilen herkes okuyabilir.
DROP POLICY IF EXISTS "event_assignments_select_policy" ON public.event_assignments;
CREATE POLICY "event_assignments_select_policy" ON public.event_assignments
    FOR SELECT
    USING (
        public.is_super_admin(auth.uid())
        OR public.can_view_event(event_id, auth.uid())
    );

DROP POLICY IF EXISTS "event_assignments_insert_policy" ON public.event_assignments;
CREATE POLICY "event_assignments_insert_policy" ON public.event_assignments
    FOR INSERT
    WITH CHECK (
        public.is_super_admin(auth.uid())
        OR public.is_event_owner(event_id, auth.uid())
    );

DROP POLICY IF EXISTS "event_assignments_update_policy" ON public.event_assignments;
CREATE POLICY "event_assignments_update_policy" ON public.event_assignments
    FOR UPDATE
    USING (
        public.is_super_admin(auth.uid())
        OR public.is_event_owner(event_id, auth.uid())
    )
    WITH CHECK (
        public.is_super_admin(auth.uid())
        OR public.is_event_owner(event_id, auth.uid())
    );

DROP POLICY IF EXISTS "event_assignments_delete_policy" ON public.event_assignments;
CREATE POLICY "event_assignments_delete_policy" ON public.event_assignments
    FOR DELETE
    USING (
        public.is_super_admin(auth.uid())
        OR public.is_event_owner(event_id, auth.uid())
    );

COMMENT ON TABLE public.event_assignments IS 'Etkinliğe bağlı ödev/PDF atamaları. due_at NULL = teslim tarihi yok.';
COMMENT ON COLUMN public.event_assignments.due_at IS 'Teslim tarihi (UTC). API, oluştururken gelecek bir tarih zorunlu kılar.';
