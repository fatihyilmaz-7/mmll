-- 20261201_030_game_space.sql
-- Phase P7: Game Engine Tables, Attempts, Vocabulary Mastery, Seasons & Leaderboards

-- 1. Games Catalog
CREATE TABLE IF NOT EXISTS public.games (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug VARCHAR(60) NOT NULL UNIQUE,
    name VARCHAR(120) NOT NULL,
    category VARCHAR(40) NOT NULL,
    mode VARCHAR(20) NOT NULL DEFAULT 'solo' CHECK (mode IN ('solo', 'competitive')),
    cefr_range VARCHAR(20) NOT NULL DEFAULT 'A1-C1',
    config JSONB NOT NULL DEFAULT '{}'::jsonb,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.games (slug, name, category, mode, cefr_range)
VALUES
    ('word-match', 'Word Match', 'vocabulary', 'solo', 'A1-B2'),
    ('quiz-battle', 'Quiz Battle', 'grammar', 'competitive', 'A2-C1'),
    ('sentence-builder', 'Sentence Builder', 'grammar', 'solo', 'A2-B2'),
    ('listening-challenge', 'Listening Challenge', 'listening', 'solo', 'A2-C1'),
    ('speed-spelling', 'Speed Spelling', 'spelling', 'competitive', 'A1-B2')
ON CONFLICT (slug) DO NOTHING;

ALTER TABLE public.games ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "games_select_all" ON public.games;
CREATE POLICY "games_select_all" ON public.games FOR SELECT USING (true);

DROP POLICY IF EXISTS "games_admin_manage" ON public.games;
CREATE POLICY "games_admin_manage" ON public.games
    FOR ALL USING (public.is_super_admin(auth.uid()))
    WITH CHECK (public.is_super_admin(auth.uid()));

-- 2. Topics Table
CREATE TABLE IF NOT EXISTS public.topics (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug VARCHAR(60) NOT NULL UNIQUE,
    name VARCHAR(120) NOT NULL,
    category VARCHAR(40) NOT NULL,
    cefr_level VARCHAR(5) NOT NULL DEFAULT 'B1'
);

INSERT INTO public.topics (slug, name, category, cefr_level)
VALUES
    ('past-simple', 'Past Simple & Irregular Verbs', 'grammar', 'A2'),
    ('phrasal-verbs', 'Phrasal Verbs', 'vocabulary', 'B1'),
    ('business-vocab', 'Business English Vocabulary', 'vocabulary', 'B2'),
    ('sentence-order', 'Sentence Structure & Clauses', 'grammar', 'B1'),
    ('listening-daily', 'Daily Conversation Listening', 'listening', 'A2'),
    ('spelling-core', 'Core Academic Spelling', 'spelling', 'B1')
ON CONFLICT (slug) DO NOTHING;

ALTER TABLE public.topics ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "topics_select_all" ON public.topics;
CREATE POLICY "topics_select_all" ON public.topics FOR SELECT USING (true);

-- 3. Game Sessions Table
CREATE TABLE IF NOT EXISTS public.game_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    game_id UUID REFERENCES public.games(id) ON DELETE SET NULL,
    game_slug VARCHAR(60) NOT NULL,
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    mode VARCHAR(20) NOT NULL DEFAULT 'solo',
    score INTEGER NOT NULL DEFAULT 0 CHECK (score >= 0),
    max_score INTEGER NOT NULL DEFAULT 0 CHECK (max_score >= 0),
    accuracy_pct INTEGER NOT NULL DEFAULT 0 CHECK (accuracy_pct >= 0 AND accuracy_pct <= 100),
    duration_seconds INTEGER NOT NULL DEFAULT 0 CHECK (duration_seconds >= 0),
    status VARCHAR(20) NOT NULL DEFAULT 'completed' CHECK (status IN ('in_progress', 'completed', 'abandoned')),
    anti_cheat_flag BOOLEAN NOT NULL DEFAULT false,
    anti_cheat_reason TEXT,
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    finished_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_game_sessions_user ON public.game_sessions(user_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_game_sessions_game ON public.game_sessions(game_slug, score DESC);

ALTER TABLE public.game_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "game_sessions_select" ON public.game_sessions;
CREATE POLICY "game_sessions_select" ON public.game_sessions
    FOR SELECT
    USING (
        user_id = auth.uid()
        OR public.is_super_admin(auth.uid())
        OR (public.is_teacher(auth.uid()) AND public.can_teacher_access_student(auth.uid(), user_id))
    );

DROP POLICY IF EXISTS "game_sessions_insert_self" ON public.game_sessions;
CREATE POLICY "game_sessions_insert_self" ON public.game_sessions
    FOR INSERT WITH CHECK (user_id = auth.uid() OR public.is_super_admin(auth.uid()));

-- 4. Game Attempts Table
CREATE TABLE IF NOT EXISTS public.game_attempts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID NOT NULL REFERENCES public.game_sessions(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    topic_slug VARCHAR(60) NOT NULL,
    prompt_text TEXT NOT NULL,
    expected_answer TEXT NOT NULL,
    submitted_answer TEXT,
    is_correct BOOLEAN NOT NULL DEFAULT false,
    response_time_ms INTEGER NOT NULL DEFAULT 0 CHECK (response_time_ms >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_game_attempts_user_topic ON public.game_attempts(user_id, topic_slug);
CREATE INDEX IF NOT EXISTS idx_game_attempts_session ON public.game_attempts(session_id);

ALTER TABLE public.game_attempts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "game_attempts_select" ON public.game_attempts;
CREATE POLICY "game_attempts_select" ON public.game_attempts
    FOR SELECT
    USING (
        user_id = auth.uid()
        OR public.is_super_admin(auth.uid())
        OR (public.is_teacher(auth.uid()) AND public.can_teacher_access_student(auth.uid(), user_id))
    );

DROP POLICY IF EXISTS "game_attempts_insert_self" ON public.game_attempts;
CREATE POLICY "game_attempts_insert_self" ON public.game_attempts
    FOR INSERT WITH CHECK (user_id = auth.uid() OR public.is_super_admin(auth.uid()));

-- 5. Vocabulary Mastery Table
CREATE TABLE IF NOT EXISTS public.vocabulary_mastery (
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    word VARCHAR(120) NOT NULL,
    translation VARCHAR(160),
    mastery_score INTEGER NOT NULL DEFAULT 0 CHECK (mastery_score >= 0 AND mastery_score <= 100),
    review_count INTEGER NOT NULL DEFAULT 1,
    last_reviewed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    next_review_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '1 day'),
    PRIMARY KEY (user_id, word)
);

ALTER TABLE public.vocabulary_mastery ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "vocabulary_mastery_self" ON public.vocabulary_mastery;
CREATE POLICY "vocabulary_mastery_self" ON public.vocabulary_mastery
    FOR ALL
    USING (user_id = auth.uid() OR public.is_super_admin(auth.uid()))
    WITH CHECK (user_id = auth.uid() OR public.is_super_admin(auth.uid()));

-- 6. Seasons Table
CREATE TABLE IF NOT EXISTS public.seasons (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(80) NOT NULL UNIQUE,
    starts_at TIMESTAMPTZ NOT NULL,
    ends_at TIMESTAMPTZ NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.seasons (name, starts_at, ends_at, is_active)
VALUES ('Season 1 — Launch Cup', NOW() - INTERVAL '7 days', NOW() + INTERVAL '83 days', true)
ON CONFLICT (name) DO NOTHING;

ALTER TABLE public.seasons ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "seasons_select_all" ON public.seasons;
CREATE POLICY "seasons_select_all" ON public.seasons FOR SELECT USING (true);

-- 7. Leaderboards Table
CREATE TABLE IF NOT EXISTS public.leaderboards (
    season_id UUID NOT NULL REFERENCES public.seasons(id) ON DELETE CASCADE,
    game_slug VARCHAR(60) NOT NULL,
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    best_score INTEGER NOT NULL DEFAULT 0,
    total_points INTEGER NOT NULL DEFAULT 0,
    games_played INTEGER NOT NULL DEFAULT 1,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (season_id, game_slug, user_id)
);

CREATE INDEX IF NOT EXISTS idx_leaderboards_rank ON public.leaderboards(season_id, game_slug, total_points DESC);

ALTER TABLE public.leaderboards ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "leaderboards_select_all" ON public.leaderboards;
CREATE POLICY "leaderboards_select_all" ON public.leaderboards FOR SELECT USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "leaderboards_upsert_self" ON public.leaderboards;
CREATE POLICY "leaderboards_upsert_self" ON public.leaderboards
    FOR ALL
    USING (user_id = auth.uid() OR public.is_super_admin(auth.uid()))
    WITH CHECK (user_id = auth.uid() OR public.is_super_admin(auth.uid()));
