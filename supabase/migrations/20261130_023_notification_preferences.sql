-- 20261130_023_notification_preferences.sql
-- T-0065: Bildirim tercih yönetimi (kullanıcı bazlı)
-- preferences şeması:
-- {
--   "in_app": true, "push": true, "email": false,
--   "types": { "new_message": { "in_app": true, "push": false } }
-- }

CREATE TABLE IF NOT EXISTS public.notification_preferences (
    user_id UUID PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
    preferences JSONB NOT NULL DEFAULT '{"in_app": true, "push": true, "email": false, "types": {}}'::jsonb,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'chk_notification_preferences_object'
    ) THEN
        ALTER TABLE public.notification_preferences
            ADD CONSTRAINT chk_notification_preferences_object
            CHECK (jsonb_typeof(preferences) = 'object');
    END IF;
END $$;

CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS tr_notification_preferences_updated_at ON public.notification_preferences;
CREATE TRIGGER tr_notification_preferences_updated_at
    BEFORE UPDATE ON public.notification_preferences
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

-- ==============================================================================
-- RLS: yalnızca kendi tercihleri.
-- ==============================================================================
ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "notification_preferences_select_policy" ON public.notification_preferences;
CREATE POLICY "notification_preferences_select_policy" ON public.notification_preferences
    FOR SELECT
    USING (
        user_id = auth.uid()
        OR public.is_super_admin(auth.uid())
    );

DROP POLICY IF EXISTS "notification_preferences_insert_policy" ON public.notification_preferences;
CREATE POLICY "notification_preferences_insert_policy" ON public.notification_preferences
    FOR INSERT
    WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "notification_preferences_update_policy" ON public.notification_preferences;
CREATE POLICY "notification_preferences_update_policy" ON public.notification_preferences
    FOR UPDATE
    USING (user_id = auth.uid())
    WITH CHECK (user_id = auth.uid());

COMMENT ON TABLE public.notification_preferences IS 'Kullanıcı bildirim tercihleri: kanal (in_app/push/email) ve tip bazlı ayarlar.';
