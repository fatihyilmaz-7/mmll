-- 20261124_011_activity_events.sql
-- Activity events and telemetry table for user behavior, learning metrics & analytics
-- Conforms to Master Specification §5.1, §10, and ERD.md

CREATE TABLE IF NOT EXISTS public.activity_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    event_type VARCHAR(100) NOT NULL,
    session_id UUID,
    entity_type VARCHAR(50),
    entity_id UUID,
    payload JSONB DEFAULT '{}'::jsonb,
    client_timestamp TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexing for telemetry dashboards, analytics aggregations & timeline lookups
CREATE INDEX IF NOT EXISTS idx_activity_events_user_id ON public.activity_events(user_id);
CREATE INDEX IF NOT EXISTS idx_activity_events_event_type ON public.activity_events(event_type);
CREATE INDEX IF NOT EXISTS idx_activity_events_created_at ON public.activity_events(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_activity_events_entity ON public.activity_events(entity_type, entity_id);

-- RLS Enforcement
ALTER TABLE public.activity_events ENABLE ROW LEVEL SECURITY;

-- Users can view their own activity events
DROP POLICY IF EXISTS "activity_events_self_select" ON public.activity_events;
CREATE POLICY "activity_events_self_select" ON public.activity_events
    FOR SELECT
    USING (
        user_id = auth.uid()
        OR public.is_super_admin(auth.uid())
        OR (public.is_teacher(auth.uid()) AND public.can_teacher_access_student(auth.uid(), user_id))
    );

-- Users can insert their own activity events
DROP POLICY IF EXISTS "activity_events_insert" ON public.activity_events;
CREATE POLICY "activity_events_insert" ON public.activity_events
    FOR INSERT
    WITH CHECK (
        user_id = auth.uid()
        OR public.is_super_admin(auth.uid())
    );
