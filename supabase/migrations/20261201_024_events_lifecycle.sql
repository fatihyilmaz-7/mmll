-- 20261201_024_events_lifecycle.sql
-- T-0068: Event tablosu + yaşam döngüsü (draft → scheduled → live → ended)
-- ERD.md: events, event_participants
--
-- 008'deki iskelet tablo korunur; constraint, indeks, trigger, RLS ve geçiş
-- doğrulaması eklenir. event_audiences (T-0070) sonrasında can_view_event
-- fonksiyonu genişletilecektir.

-- ==============================================================================
-- 1. Tablolar (güvenli tekrar)
-- ==============================================================================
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

-- ==============================================================================
-- 2. Savunmacı normalizasyon + constraint'ler
-- ==============================================================================
UPDATE public.events SET status = 'draft'
WHERE status IS NULL OR status NOT IN ('draft', 'scheduled', 'live', 'ended', 'cancelled');

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_events_topic_type') THEN
        ALTER TABLE public.events ADD CONSTRAINT chk_events_topic_type
            CHECK (topic_type IN ('GAME', 'FILM', 'SPEAKING_CLUB', 'LESSON'));
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_events_link_kind') THEN
        ALTER TABLE public.events ADD CONSTRAINT chk_events_link_kind
            CHECK (link_kind IN ('INTERNAL_GAME', 'SPEAKING_ROOM', 'GOOGLE_MEET'));
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_events_status') THEN
        ALTER TABLE public.events ADD CONSTRAINT chk_events_status
            CHECK (status IN ('draft', 'scheduled', 'live', 'ended', 'cancelled'));
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_events_title') THEN
        ALTER TABLE public.events ADD CONSTRAINT chk_events_title
            CHECK (char_length(btrim(title)) BETWEEN 3 AND 200);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_events_time_range') THEN
        ALTER TABLE public.events ADD CONSTRAINT chk_events_time_range
            CHECK (ends_at IS NULL OR ends_at > starts_at);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_events_max_participants') THEN
        ALTER TABLE public.events ADD CONSTRAINT chk_events_max_participants
            CHECK (max_participants IS NULL OR max_participants > 0);
    END IF;
END $$;

-- ==============================================================================
-- 3. İndeksler ve updated_at trigger
-- ==============================================================================
CREATE INDEX IF NOT EXISTS idx_events_status_starts ON public.events(status, starts_at);
CREATE INDEX IF NOT EXISTS idx_events_created_by ON public.events(created_by);
CREATE INDEX IF NOT EXISTS idx_events_starts_at ON public.events(starts_at);
CREATE INDEX IF NOT EXISTS idx_event_participants_user ON public.event_participants(user_id);
CREATE INDEX IF NOT EXISTS idx_event_participants_active
    ON public.event_participants(event_id) WHERE left_at IS NULL;

CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS tr_events_updated_at ON public.events;
CREATE TRIGGER tr_events_updated_at
    BEFORE UPDATE ON public.events
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

-- ==============================================================================
-- 4. Yaşam döngüsü geçiş doğrulaması
--    draft → scheduled | cancelled
--    scheduled → live | cancelled
--    live → ended
--    ended/cancelled → terminal (değişiklik yok)
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.validate_event_status_transition()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.status = OLD.status THEN
        RETURN NEW;
    END IF;

    IF OLD.status = 'draft' AND NEW.status IN ('scheduled', 'cancelled') THEN
        RETURN NEW;
    ELSIF OLD.status = 'scheduled' AND NEW.status IN ('live', 'cancelled') THEN
        RETURN NEW;
    ELSIF OLD.status = 'live' AND NEW.status = 'ended' THEN
        RETURN NEW;
    END IF;

    RAISE EXCEPTION 'Geçersiz etkinlik durum geçişi: % → %', OLD.status, NEW.status;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS tr_events_status_transition ON public.events;
CREATE TRIGGER tr_events_status_transition
    BEFORE UPDATE OF status ON public.events
    FOR EACH ROW
    EXECUTE FUNCTION public.validate_event_status_transition();

-- ==============================================================================
-- 5. Görünürlük yardımcıları
--    can_view_event: T-0070'te event_audiences desteğiyle genişletilecek.
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.is_event_participant(_event_id UUID, _user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.event_participants
        WHERE event_id = _event_id AND user_id = _user_id AND left_at IS NULL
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

    -- Taslaklar yalnızca sahibine ve yöneticiye açık.
    IF _event.status = 'draft' THEN
        RETURN false;
    END IF;

    -- Öğretmenler yayınlanmış etkinlikleri görebilir (kendi öğrenci kapsamı uygulama
    -- katmanında ayrıca daraltılır).
    IF public.is_teacher(_user_id) THEN
        RETURN true;
    END IF;

    RETURN public.is_event_participant(_event_id, _user_id);
END;
$$;

-- ==============================================================================
-- 6. RLS
-- ==============================================================================
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "events_select_policy" ON public.events;
CREATE POLICY "events_select_policy" ON public.events
    FOR SELECT
    USING (public.can_view_event(id, auth.uid()));

DROP POLICY IF EXISTS "events_insert_policy" ON public.events;
CREATE POLICY "events_insert_policy" ON public.events
    FOR INSERT
    WITH CHECK (
        created_by = auth.uid()
        AND (public.is_teacher(auth.uid()) OR public.is_super_admin(auth.uid()))
    );

DROP POLICY IF EXISTS "events_update_policy" ON public.events;
CREATE POLICY "events_update_policy" ON public.events
    FOR UPDATE
    USING (
        created_by = auth.uid()
        OR public.is_super_admin(auth.uid())
    )
    WITH CHECK (
        created_by = auth.uid()
        OR public.is_super_admin(auth.uid())
    );

DROP POLICY IF EXISTS "events_delete_policy" ON public.events;
CREATE POLICY "events_delete_policy" ON public.events
    FOR DELETE
    USING (public.is_super_admin(auth.uid()));

ALTER TABLE public.event_participants ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "event_participants_select_policy" ON public.event_participants;
CREATE POLICY "event_participants_select_policy" ON public.event_participants
    FOR SELECT
    USING (
        user_id = auth.uid()
        OR public.is_super_admin(auth.uid())
        OR EXISTS (
            SELECT 1 FROM public.events e
            WHERE e.id = event_id AND e.created_by = auth.uid()
        )
    );

DROP POLICY IF EXISTS "event_participants_insert_policy" ON public.event_participants;
CREATE POLICY "event_participants_insert_policy" ON public.event_participants
    FOR INSERT
    WITH CHECK (
        public.is_super_admin(auth.uid())
        OR user_id = auth.uid()
        OR EXISTS (
            SELECT 1 FROM public.events e
            WHERE e.id = event_id AND e.created_by = auth.uid()
        )
    );

DROP POLICY IF EXISTS "event_participants_update_policy" ON public.event_participants;
CREATE POLICY "event_participants_update_policy" ON public.event_participants
    FOR UPDATE
    USING (
        public.is_super_admin(auth.uid())
        OR user_id = auth.uid()
        OR EXISTS (
            SELECT 1 FROM public.events e
            WHERE e.id = event_id AND e.created_by = auth.uid()
        )
    )
    WITH CHECK (
        public.is_super_admin(auth.uid())
        OR user_id = auth.uid()
        OR EXISTS (
            SELECT 1 FROM public.events e
            WHERE e.id = event_id AND e.created_by = auth.uid()
        )
    );

DROP POLICY IF EXISTS "event_participants_delete_policy" ON public.event_participants;
CREATE POLICY "event_participants_delete_policy" ON public.event_participants
    FOR DELETE
    USING (
        public.is_super_admin(auth.uid())
        OR EXISTS (
            SELECT 1 FROM public.events e
            WHERE e.id = event_id AND e.created_by = auth.uid()
        )
    );

COMMENT ON TABLE public.events IS 'Etkinlikler (GAME/FILM/SPEAKING_CLUB/LESSON). Yaşam döngüsü: draft → scheduled → live → ended (+cancelled).';
COMMENT ON COLUMN public.events.link_kind IS 'INTERNAL_GAME | SPEAKING_ROOM | GOOGLE_MEET — katılım yönlendirmesi.';
COMMENT ON TABLE public.event_participants IS 'Etkinlik katılımcıları; left_at dolu ise ayrılmıştır.';
