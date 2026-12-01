-- 20261201_029_lesson_calls.sql
-- Phase P6: Lesson Calls Signaling, Receipts & Call History

CREATE TABLE IF NOT EXISTS public.lesson_calls (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID REFERENCES public.events(id) ON DELETE SET NULL,
    caller_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    scope_type VARCHAR(20) NOT NULL CHECK (scope_type IN ('DIRECT', 'GROUP', 'CLASS')),
    target_id UUID NOT NULL,
    title VARCHAR(200) NOT NULL,
    livekit_room_name VARCHAR(120) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'ringing' CHECK (status IN ('ringing', 'active', 'ended', 'cancelled', 'timeout')),
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ended_at TIMESTAMPTZ,
    expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '45 seconds')
);

CREATE INDEX IF NOT EXISTS idx_lesson_calls_caller ON public.lesson_calls(caller_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_lesson_calls_status ON public.lesson_calls(status);

ALTER TABLE public.lesson_calls ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "lesson_calls_select" ON public.lesson_calls;
CREATE POLICY "lesson_calls_select" ON public.lesson_calls
    FOR SELECT
    USING (
        caller_id = auth.uid()
        OR public.is_super_admin(auth.uid())
        OR EXISTS (
            SELECT 1 FROM public.lesson_call_receipts r
            WHERE r.call_id = id AND r.recipient_id = auth.uid()
        )
    );

DROP POLICY IF EXISTS "lesson_calls_manage" ON public.lesson_calls;
CREATE POLICY "lesson_calls_manage" ON public.lesson_calls
    FOR ALL
    USING (caller_id = auth.uid() OR public.is_super_admin(auth.uid()))
    WITH CHECK (public.is_teacher(auth.uid()) OR public.is_super_admin(auth.uid()));

-- Call Receipts Table
CREATE TABLE IF NOT EXISTS public.lesson_call_receipts (
    call_id UUID NOT NULL REFERENCES public.lesson_calls(id) ON DELETE CASCADE,
    recipient_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    status VARCHAR(20) NOT NULL DEFAULT 'ringing' CHECK (status IN ('ringing', 'delivered', 'answered', 'declined', 'busy', 'missed')),
    delivered_at TIMESTAMPTZ,
    responded_at TIMESTAMPTZ,
    joined_at TIMESTAMPTZ,
    left_at TIMESTAMPTZ,
    PRIMARY KEY (call_id, recipient_id)
);

CREATE INDEX IF NOT EXISTS idx_lesson_call_receipts_recipient ON public.lesson_call_receipts(recipient_id, status);

ALTER TABLE public.lesson_call_receipts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "lesson_call_receipts_select" ON public.lesson_call_receipts;
CREATE POLICY "lesson_call_receipts_select" ON public.lesson_call_receipts
    FOR SELECT
    USING (
        recipient_id = auth.uid()
        OR public.is_super_admin(auth.uid())
        OR EXISTS (
            SELECT 1 FROM public.lesson_calls c
            WHERE c.id = call_id AND c.caller_id = auth.uid()
        )
    );

DROP POLICY IF EXISTS "lesson_call_receipts_update_self" ON public.lesson_call_receipts;
CREATE POLICY "lesson_call_receipts_update_self" ON public.lesson_call_receipts
    FOR UPDATE
    USING (recipient_id = auth.uid() OR public.is_super_admin(auth.uid()));

-- Enable Realtime on lesson calls & receipts for signaling
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
        BEGIN
            ALTER PUBLICATION supabase_realtime ADD TABLE public.lesson_calls;
        EXCEPTION WHEN duplicate_object THEN NULL;
        END;
        BEGIN
            ALTER PUBLICATION supabase_realtime ADD TABLE public.lesson_call_receipts;
        EXCEPTION WHEN duplicate_object THEN NULL;
        END;
    END IF;
END $$;
