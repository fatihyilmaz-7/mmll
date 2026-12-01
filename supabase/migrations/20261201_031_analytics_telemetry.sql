-- 20261201_031_analytics_telemetry.sql
-- Phase P8: Web Sessions, Daily Aggregates, Materialized Views & Refresh Jobs

-- 1. User Web Sessions
CREATE TABLE IF NOT EXISTS public.user_sessions_web (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ended_at TIMESTAMPTZ,
    duration_seconds INTEGER NOT NULL DEFAULT 0 CHECK (duration_seconds >= 0),
    pages_viewed INTEGER NOT NULL DEFAULT 1,
    device_type VARCHAR(30) DEFAULT 'mobile'
);

CREATE INDEX IF NOT EXISTS idx_user_sessions_web_user ON public.user_sessions_web(user_id, started_at DESC);

ALTER TABLE public.user_sessions_web ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "user_sessions_web_select" ON public.user_sessions_web;
CREATE POLICY "user_sessions_web_select" ON public.user_sessions_web
    FOR SELECT
    USING (
        user_id = auth.uid()
        OR public.is_super_admin(auth.uid())
        OR (public.is_teacher(auth.uid()) AND public.can_teacher_access_student(auth.uid(), user_id))
    );

DROP POLICY IF EXISTS "user_sessions_web_insert_self" ON public.user_sessions_web;
CREATE POLICY "user_sessions_web_insert_self" ON public.user_sessions_web
    FOR INSERT WITH CHECK (user_id = auth.uid() OR public.is_super_admin(auth.uid()));

-- 2. Daily Topic Performance Aggregate Table
CREATE TABLE IF NOT EXISTS public.topic_performance_daily (
    day DATE NOT NULL,
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    topic_slug VARCHAR(60) NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    correct INTEGER NOT NULL DEFAULT 0,
    accuracy_pct INTEGER NOT NULL DEFAULT 0,
    avg_response_ms INTEGER NOT NULL DEFAULT 0,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (day, user_id, topic_slug)
);

CREATE INDEX IF NOT EXISTS idx_topic_perf_daily_user ON public.topic_performance_daily(user_id, day DESC);

ALTER TABLE public.topic_performance_daily ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "topic_perf_daily_select" ON public.topic_performance_daily;
CREATE POLICY "topic_perf_daily_select" ON public.topic_performance_daily
    FOR SELECT
    USING (
        user_id = auth.uid()
        OR public.is_super_admin(auth.uid())
        OR (public.is_teacher(auth.uid()) AND public.can_teacher_access_student(auth.uid(), user_id))
    );

-- 3. Platform Daily Stats (SuperAdmin KPIs)
CREATE TABLE IF NOT EXISTS public.platform_daily_stats (
    day DATE PRIMARY KEY,
    active_users INTEGER NOT NULL DEFAULT 0,
    game_sessions_count INTEGER NOT NULL DEFAULT 0,
    speaking_joins_count INTEGER NOT NULL DEFAULT 0,
    messages_sent_count INTEGER NOT NULL DEFAULT 0,
    avg_accuracy_pct INTEGER NOT NULL DEFAULT 0,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.platform_daily_stats ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "platform_daily_stats_admin" ON public.platform_daily_stats;
CREATE POLICY "platform_daily_stats_admin" ON public.platform_daily_stats
    FOR SELECT USING (public.is_super_admin(auth.uid()));

-- 4. Materialized View for fast topic rollups (T-0125)
CREATE MATERIALIZED VIEW IF NOT EXISTS public.mv_topic_performance_daily AS
SELECT
    DATE(created_at) AS day,
    user_id,
    topic_slug,
    COUNT(*)::INTEGER AS attempts,
    SUM(CASE WHEN is_correct THEN 1 ELSE 0 END)::INTEGER AS correct,
    ROUND(100.0 * SUM(CASE WHEN is_correct THEN 1 ELSE 0 END) / GREATEST(COUNT(*), 1))::INTEGER AS accuracy_pct,
    ROUND(AVG(response_time_ms))::INTEGER AS avg_response_ms
FROM public.game_attempts
GROUP BY DATE(created_at), user_id, topic_slug;

CREATE UNIQUE INDEX IF NOT EXISTS idx_mv_topic_perf_pk
    ON public.mv_topic_performance_daily(day, user_id, topic_slug);

-- 5. Aggregation Refresh Procedure (T-0124)
CREATE OR REPLACE FUNCTION public.refresh_analytics_aggregates()
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    REFRESH MATERIALIZED VIEW CONCURRENTLY public.mv_topic_performance_daily;

    INSERT INTO public.topic_performance_daily (day, user_id, topic_slug, attempts, correct, accuracy_pct, avg_response_ms, updated_at)
    SELECT day, user_id, topic_slug, attempts, correct, accuracy_pct, avg_response_ms, NOW()
    FROM public.mv_topic_performance_daily
    ON CONFLICT (day, user_id, topic_slug)
    DO UPDATE SET
        attempts = EXCLUDED.attempts,
        correct = EXCLUDED.correct,
        accuracy_pct = EXCLUDED.accuracy_pct,
        avg_response_ms = EXCLUDED.avg_response_ms,
        updated_at = NOW();

    INSERT INTO public.platform_daily_stats (day, active_users, game_sessions_count, speaking_joins_count, messages_sent_count, avg_accuracy_pct, updated_at)
    SELECT
        CURRENT_DATE,
        (SELECT COUNT(DISTINCT user_id)::INTEGER FROM public.activity_events WHERE created_at >= CURRENT_DATE),
        (SELECT COUNT(*)::INTEGER FROM public.game_sessions WHERE started_at >= CURRENT_DATE),
        (SELECT COUNT(*)::INTEGER FROM public.speaking_room_presence WHERE joined_at >= CURRENT_DATE),
        (SELECT COUNT(*)::INTEGER FROM public.messages WHERE created_at >= CURRENT_DATE),
        COALESCE((SELECT ROUND(AVG(accuracy_pct))::INTEGER FROM public.game_sessions WHERE started_at >= CURRENT_DATE), 0),
        NOW()
    ON CONFLICT (day)
    DO UPDATE SET
        active_users = EXCLUDED.active_users,
        game_sessions_count = EXCLUDED.game_sessions_count,
        speaking_joins_count = EXCLUDED.speaking_joins_count,
        messages_sent_count = EXCLUDED.messages_sent_count,
        avg_accuracy_pct = EXCLUDED.avg_accuracy_pct,
        updated_at = NOW();
END;
$$;
