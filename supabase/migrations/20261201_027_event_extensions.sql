-- 20261201_027_event_extensions.sql
-- P4 Extensions: Assignment Submissions (T-0075), Event Reminders (T-0077), Recurring Events (T-0078)

-- 1. Recurring event columns on events (T-0078)
ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS recurrence_rule TEXT,
  ADD COLUMN IF NOT EXISTS parent_event_id UUID REFERENCES public.events(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_events_parent_event_id ON public.events(parent_event_id);

-- 2. Assignment Submissions Table (T-0075)
CREATE TABLE IF NOT EXISTS public.event_assignment_submissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    assignment_id UUID NOT NULL REFERENCES public.event_assignments(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    content_text TEXT,
    file_id UUID REFERENCES public.files(id) ON DELETE SET NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'submitted' CHECK (status IN ('pending', 'submitted', 'reviewed')),
    teacher_feedback TEXT,
    score INTEGER CHECK (score IS NULL OR (score >= 0 AND score <= 100)),
    submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    reviewed_at TIMESTAMPTZ,
    CONSTRAINT uq_assignment_submission UNIQUE (assignment_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_assignment_submissions_assignment ON public.event_assignment_submissions(assignment_id);
CREATE INDEX IF NOT EXISTS idx_assignment_submissions_student ON public.event_assignment_submissions(student_id);

ALTER TABLE public.event_assignment_submissions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "assignment_submissions_select" ON public.event_assignment_submissions;
CREATE POLICY "assignment_submissions_select" ON public.event_assignment_submissions
    FOR SELECT
    USING (
        student_id = auth.uid()
        OR public.is_super_admin(auth.uid())
        OR public.is_teacher(auth.uid())
    );

DROP POLICY IF EXISTS "assignment_submissions_insert_self" ON public.event_assignment_submissions;
CREATE POLICY "assignment_submissions_insert_self" ON public.event_assignment_submissions
    FOR INSERT
    WITH CHECK (student_id = auth.uid() OR public.is_super_admin(auth.uid()));

DROP POLICY IF EXISTS "assignment_submissions_update" ON public.event_assignment_submissions;
CREATE POLICY "assignment_submissions_update" ON public.event_assignment_submissions
    FOR UPDATE
    USING (
        student_id = auth.uid()
        OR public.is_teacher(auth.uid())
        OR public.is_super_admin(auth.uid())
    );

-- 3. Event Reminders Table (T-0077)
CREATE TABLE IF NOT EXISTS public.event_reminders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    remind_before_minutes INTEGER NOT NULL DEFAULT 15 CHECK (remind_before_minutes > 0),
    scheduled_for TIMESTAMPTZ NOT NULL,
    sent_at TIMESTAMPTZ,
    recipient_count INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_event_reminders_pending ON public.event_reminders(scheduled_for) WHERE sent_at IS NULL;

ALTER TABLE public.event_reminders ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "event_reminders_select" ON public.event_reminders;
CREATE POLICY "event_reminders_select" ON public.event_reminders
    FOR SELECT
    USING (
        public.is_super_admin(auth.uid())
        OR public.can_view_event(auth.uid(), event_id)
    );

DROP POLICY IF EXISTS "event_reminders_manage" ON public.event_reminders;
CREATE POLICY "event_reminders_manage" ON public.event_reminders
    FOR ALL
    USING (public.is_super_admin(auth.uid()) OR public.is_teacher(auth.uid()))
    WITH CHECK (public.is_super_admin(auth.uid()) OR public.is_teacher(auth.uid()));
