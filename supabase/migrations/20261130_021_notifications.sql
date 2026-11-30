-- 20261130_021_notifications.sql
-- T-0063: Bildirim tablosu + oluşturma servisi
-- ERD.md: notifications { id, user_id, type, payload, delivered_at, read_at, created_at }

CREATE TABLE IF NOT EXISTS public.notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    type VARCHAR(50) NOT NULL,
    payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    delivered_at TIMESTAMPTZ,
    read_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'chk_notifications_type'
    ) THEN
        ALTER TABLE public.notifications
            ADD CONSTRAINT chk_notifications_type
            CHECK (type IN (
                'new_message',
                'event_reminder',
                'lesson_call',
                'pdf_shared',
                'class_announcement',
                'system'
            ));
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'chk_notifications_payload_object'
    ) THEN
        ALTER TABLE public.notifications
            ADD CONSTRAINT chk_notifications_payload_object
            CHECK (jsonb_typeof(payload) = 'object');
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_notifications_user_created
    ON public.notifications(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_unread
    ON public.notifications(user_id) WHERE read_at IS NULL;

-- ==============================================================================
-- RLS: kullanıcı yalnızca kendi bildirimlerini görür/günceller.
-- Oluşturma servis katmanında (service role) yapılır.
-- ==============================================================================
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "notifications_select_policy" ON public.notifications;
CREATE POLICY "notifications_select_policy" ON public.notifications
    FOR SELECT
    USING (
        user_id = auth.uid()
        OR public.is_super_admin(auth.uid())
    );

DROP POLICY IF EXISTS "notifications_update_policy" ON public.notifications;
CREATE POLICY "notifications_update_policy" ON public.notifications
    FOR UPDATE
    USING (
        user_id = auth.uid()
        OR public.is_super_admin(auth.uid())
    )
    WITH CHECK (
        user_id = auth.uid()
        OR public.is_super_admin(auth.uid())
    );

DROP POLICY IF EXISTS "notifications_delete_policy" ON public.notifications;
CREATE POLICY "notifications_delete_policy" ON public.notifications
    FOR DELETE
    USING (
        user_id = auth.uid()
        OR public.is_super_admin(auth.uid())
    );

COMMENT ON TABLE public.notifications IS 'Kullanıcı bildirimleri (uygulama içi + web push kaynağı).';
COMMENT ON COLUMN public.notifications.type IS 'new_message | event_reminder | lesson_call | pdf_shared | class_announcement | system';
COMMENT ON COLUMN public.notifications.delivered_at IS 'Web push / kanal teslimat zamanı (T-0064).';
COMMENT ON COLUMN public.notifications.read_at IS 'Okundu zamanı; NULL = okunmamış.';
