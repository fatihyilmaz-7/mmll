-- 20261201_025_event_audiences.sql
-- T-0070: Hedef kitle çözümleme (audience resolution)
-- ERD.md: event_audiences { id, event_id, audience_type, audience_id }
-- can_view_event (T-0068) artık hedef kitle kurallarını da değerlendiriyor.

-- ==============================================================================
-- 1. event_audiences
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.event_audiences (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    audience_type VARCHAR(10) NOT NULL,
    audience_id UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_event_audiences_type') THEN
        ALTER TABLE public.event_audiences ADD CONSTRAINT chk_event_audiences_type
            CHECK (audience_type IN ('USER', 'GROUP', 'CLASS', 'ALL'));
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_event_audiences_target') THEN
        ALTER TABLE public.event_audiences ADD CONSTRAINT chk_event_audiences_target
            CHECK (
                (audience_type = 'ALL' AND audience_id IS NULL)
                OR (audience_type <> 'ALL' AND audience_id IS NOT NULL)
            );
    END IF;
END $$;

-- Aynı etkinlikte aynı hedef iki kez eklenemez (ALL için NULL güvenli).
CREATE UNIQUE INDEX IF NOT EXISTS uq_event_audiences_target
    ON public.event_audiences(
        event_id,
        audience_type,
        COALESCE(audience_id, '00000000-0000-0000-0000-000000000000'::uuid)
    );

CREATE INDEX IF NOT EXISTS idx_event_audiences_event ON public.event_audiences(event_id);
CREATE INDEX IF NOT EXISTS idx_event_audiences_target ON public.event_audiences(audience_id);

-- ==============================================================================
-- 2. Sahiplik yardımcısı ve can_view_event genişletmesi
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.is_event_owner(_event_id UUID, _user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.events WHERE id = _event_id AND created_by = _user_id
    );
$$;

CREATE OR REPLACE FUNCTION public.can_view_event(_event_id UUID, _user_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    _event RECORD;
BEGIN
    IF public.is_super_admin(_user_id) THEN
        RETURN true;
    END IF;

    SELECT id, created_by, status INTO _event FROM public.events WHERE id = _event_id;
    IF NOT FOUND THEN
        RETURN false;
    END IF;

    IF _event.created_by = _user_id THEN
        RETURN true;
    END IF;

    IF _event.status = 'draft' THEN
        RETURN false;
    END IF;

    IF public.is_teacher(_user_id) THEN
        RETURN true;
    END IF;

    IF public.is_event_participant(_event_id, _user_id) THEN
        RETURN true;
    END IF;

    -- Hedef kitle kuralları
    IF EXISTS (
        SELECT 1 FROM public.event_audiences
        WHERE event_id = _event_id AND audience_type = 'ALL'
    ) THEN
        RETURN true;
    END IF;

    IF EXISTS (
        SELECT 1 FROM public.event_audiences
        WHERE event_id = _event_id
          AND audience_type = 'USER'
          AND audience_id = _user_id
    ) THEN
        RETURN true;
    END IF;

    IF EXISTS (
        SELECT 1
        FROM public.event_audiences ea
        JOIN public.class_students cs ON cs.class_id = ea.audience_id
        WHERE ea.event_id = _event_id
          AND ea.audience_type = 'CLASS'
          AND cs.student_id = _user_id
          AND cs.left_at IS NULL
    ) THEN
        RETURN true;
    END IF;

    IF EXISTS (
        SELECT 1
        FROM public.event_audiences ea
        JOIN public.group_members gm ON gm.group_id = ea.audience_id
        WHERE ea.event_id = _event_id
          AND ea.audience_type = 'GROUP'
          AND gm.user_id = _user_id
          AND gm.left_at IS NULL
    ) THEN
        RETURN true;
    END IF;

    RETURN false;
END;
$$;

-- ==============================================================================
-- 3. RLS
-- ==============================================================================
ALTER TABLE public.event_audiences ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "event_audiences_select_policy" ON public.event_audiences;
CREATE POLICY "event_audiences_select_policy" ON public.event_audiences
    FOR SELECT
    USING (
        public.is_super_admin(auth.uid())
        OR public.is_event_owner(event_id, auth.uid())
        OR public.can_view_event(event_id, auth.uid())
    );

DROP POLICY IF EXISTS "event_audiences_insert_policy" ON public.event_audiences;
CREATE POLICY "event_audiences_insert_policy" ON public.event_audiences
    FOR INSERT
    WITH CHECK (
        public.is_super_admin(auth.uid())
        OR public.is_event_owner(event_id, auth.uid())
    );

DROP POLICY IF EXISTS "event_audiences_update_policy" ON public.event_audiences;
CREATE POLICY "event_audiences_update_policy" ON public.event_audiences
    FOR UPDATE
    USING (
        public.is_super_admin(auth.uid())
        OR public.is_event_owner(event_id, auth.uid())
    )
    WITH CHECK (
        public.is_super_admin(auth.uid())
        OR public.is_event_owner(event_id, auth.uid())
    );

DROP POLICY IF EXISTS "event_audiences_delete_policy" ON public.event_audiences;
CREATE POLICY "event_audiences_delete_policy" ON public.event_audiences
    FOR DELETE
    USING (
        public.is_super_admin(auth.uid())
        OR public.is_event_owner(event_id, auth.uid())
    );

COMMENT ON TABLE public.event_audiences IS 'Etkinlik hedef kitleleri: USER (tek kullanıcı), CLASS, GROUP veya ALL (herkes).';
COMMENT ON COLUMN public.event_audiences.audience_id IS 'USER → users.id, CLASS → classes.id, GROUP → groups.id; ALL için NULL.';
