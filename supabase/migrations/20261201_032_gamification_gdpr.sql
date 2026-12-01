-- 20261201_032_gamification_gdpr.sql
-- Phase P9: Badges, Streaks, KVKK/GDPR Consents & Account Deletion Requests

-- 1. Badges Catalog
CREATE TABLE IF NOT EXISTS public.badges (
    slug VARCHAR(60) PRIMARY KEY,
    name_tr VARCHAR(100) NOT NULL,
    name_en VARCHAR(100) NOT NULL,
    description_tr TEXT NOT NULL,
    description_en TEXT NOT NULL,
    icon VARCHAR(40) NOT NULL DEFAULT 'award',
    rule_type VARCHAR(40) NOT NULL,
    rule_threshold INTEGER NOT NULL DEFAULT 1
);

INSERT INTO public.badges (slug, name_tr, name_en, description_tr, description_en, icon, rule_type, rule_threshold)
VALUES
    ('first-speaking', 'İlk Konuşma', 'First Speaking Club', 'İlk Speaking Club odasına katıldın.', 'Joined your first Speaking Club room.', 'mic', 'speaking_joins', 1),
    ('streak-5', '5 Günlük Seri', '5-Day Streak', '5 gün üst üste İngilizce pratiği yaptın.', 'Practiced English 5 days in a row.', 'flame', 'streak_days', 5),
    ('streak-30', '30 Günlük Efsane', '30-Day Legend', '30 gün kesintisiz öğrenme serisi.', '30 days uninterrupted learning streak.', 'flame', 'streak_days', 30),
    ('quiz-master', 'Quiz Ustası', 'Quiz Master', 'Oyunlarda %80 üzeri doğruluk yakaladın.', 'Achieved over 80% accuracy in games.', 'trophy', 'game_accuracy', 80),
    ('goal-setter', 'Hedef Belirleyici', 'Goal Setter', '3 aylık İngilizce hedefini belirledin.', 'Set your 3-month English goal.', 'target', 'goal_set', 1),
    ('vocab-100', '100 Kelime Avcısı', '100 Word Hunter', '100 İngilizce soruyu doğru yanıtladın.', 'Answered 100 English prompts correctly.', 'sparkles', 'correct_attempts', 100)
ON CONFLICT (slug) DO NOTHING;

ALTER TABLE public.badges ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "badges_select_all" ON public.badges;
CREATE POLICY "badges_select_all" ON public.badges FOR SELECT USING (true);

-- 2. User Badges
CREATE TABLE IF NOT EXISTS public.user_badges (
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    badge_slug VARCHAR(60) NOT NULL REFERENCES public.badges(slug) ON DELETE CASCADE,
    earned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, badge_slug)
);

ALTER TABLE public.user_badges ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "user_badges_select" ON public.user_badges;
CREATE POLICY "user_badges_select" ON public.user_badges
    FOR SELECT USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "user_badges_insert_self" ON public.user_badges;
CREATE POLICY "user_badges_insert_self" ON public.user_badges
    FOR INSERT WITH CHECK (user_id = auth.uid() OR public.is_super_admin(auth.uid()));

-- 3. User Streaks
CREATE TABLE IF NOT EXISTS public.user_streaks (
    user_id UUID PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
    current_streak INTEGER NOT NULL DEFAULT 0,
    longest_streak INTEGER NOT NULL DEFAULT 0,
    last_activity_date DATE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.user_streaks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "user_streaks_self" ON public.user_streaks;
CREATE POLICY "user_streaks_self" ON public.user_streaks
    FOR ALL
    USING (user_id = auth.uid() OR public.is_teacher(auth.uid()) OR public.is_super_admin(auth.uid()))
    WITH CHECK (user_id = auth.uid() OR public.is_super_admin(auth.uid()));

-- 4. User Consents (KVKK / GDPR T-0149)
CREATE TABLE IF NOT EXISTS public.user_consents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    consent_type VARCHAR(40) NOT NULL CHECK (consent_type IN ('essential', 'analytics', 'marketing', 'audio_recording')),
    granted BOOLEAN NOT NULL DEFAULT false,
    version VARCHAR(20) NOT NULL DEFAULT '1.0',
    ip VARCHAR(45),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_user_consent UNIQUE (user_id, consent_type)
);

ALTER TABLE public.user_consents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "user_consents_self" ON public.user_consents;
CREATE POLICY "user_consents_self" ON public.user_consents
    FOR ALL
    USING (user_id = auth.uid() OR public.is_super_admin(auth.uid()))
    WITH CHECK (user_id = auth.uid() OR public.is_super_admin(auth.uid()));

-- 5. Account Deletion Requests (KVKK / GDPR Right to Erasure T-0148)
CREATE TABLE IF NOT EXISTS public.account_deletion_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    reason TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'cancelled', 'completed')),
    scheduled_purge_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '30 days'),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.account_deletion_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "account_deletion_self" ON public.account_deletion_requests;
CREATE POLICY "account_deletion_self" ON public.account_deletion_requests
    FOR ALL
    USING (user_id = auth.uid() OR public.is_super_admin(auth.uid()))
    WITH CHECK (user_id = auth.uid() OR public.is_super_admin(auth.uid()));
