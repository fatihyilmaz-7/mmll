-- 20261130_022_push_subscriptions.sql
-- T-0064: Web Push (VAPID) abonelikleri
-- ERD.md: push_subscriptions { id, user_id, endpoint UK, keys, platform, created_at }

CREATE TABLE IF NOT EXISTS public.push_subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    endpoint TEXT NOT NULL UNIQUE,
    keys JSONB NOT NULL,
    platform VARCHAR(20) NOT NULL DEFAULT 'web',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'chk_push_subscriptions_platform'
    ) THEN
        ALTER TABLE public.push_subscriptions
            ADD CONSTRAINT chk_push_subscriptions_platform
            CHECK (platform IN ('web', 'ios', 'android'));
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'chk_push_subscriptions_keys'
    ) THEN
        ALTER TABLE public.push_subscriptions
            ADD CONSTRAINT chk_push_subscriptions_keys
            CHECK (
                jsonb_typeof(keys) = 'object'
                AND keys ? 'p256dh'
                AND keys ? 'auth'
            );
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user_id
    ON public.push_subscriptions(user_id);

-- ==============================================================================
-- RLS: kullanıcı yalnızca kendi aboneliklerini yönetir.
-- ==============================================================================
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "push_subscriptions_select_policy" ON public.push_subscriptions;
CREATE POLICY "push_subscriptions_select_policy" ON public.push_subscriptions
    FOR SELECT
    USING (
        user_id = auth.uid()
        OR public.is_super_admin(auth.uid())
    );

DROP POLICY IF EXISTS "push_subscriptions_insert_policy" ON public.push_subscriptions;
CREATE POLICY "push_subscriptions_insert_policy" ON public.push_subscriptions
    FOR INSERT
    WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "push_subscriptions_update_policy" ON public.push_subscriptions;
CREATE POLICY "push_subscriptions_update_policy" ON public.push_subscriptions
    FOR UPDATE
    USING (user_id = auth.uid())
    WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "push_subscriptions_delete_policy" ON public.push_subscriptions;
CREATE POLICY "push_subscriptions_delete_policy" ON public.push_subscriptions
    FOR DELETE
    USING (
        user_id = auth.uid()
        OR public.is_super_admin(auth.uid())
    );

COMMENT ON TABLE public.push_subscriptions IS 'Web Push abonelikleri (VAPID). keys: { p256dh, auth }.';
COMMENT ON COLUMN public.push_subscriptions.platform IS 'web | ios | android';
