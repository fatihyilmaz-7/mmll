-- 20261201_033_feedback.sql
-- Phase P10: Pilot Feedback Collection Table (T-0152)

CREATE TABLE IF NOT EXISTS public.user_feedback (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    category VARCHAR(30) NOT NULL DEFAULT 'ux' CHECK (category IN ('bug', 'feature', 'ux', 'content')),
    rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
    message TEXT NOT NULL,
    page_path VARCHAR(200),
    status VARCHAR(20) NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'reviewed', 'resolved')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_feedback_created ON public.user_feedback(created_at DESC);

ALTER TABLE public.user_feedback ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "user_feedback_select" ON public.user_feedback;
CREATE POLICY "user_feedback_select" ON public.user_feedback
    FOR SELECT
    USING (user_id = auth.uid() OR public.is_super_admin(auth.uid()));

DROP POLICY IF EXISTS "user_feedback_insert_self" ON public.user_feedback;
CREATE POLICY "user_feedback_insert_self" ON public.user_feedback
    FOR INSERT WITH CHECK (user_id = auth.uid());
