-- 20261130_018_messages.sql
-- T-0055: Mesaj (messages) tablosu + RLS
-- Spec refs: §5.5 (Mesajlaşma Tabloları), §11.3
-- ERD.md: messages { id, conversation_id, sender_id, kind, body, file_id, call_id,
--                   created_at, edited_at, deleted_at }
--
-- file_id (files) ve call_id (lesson_calls) tabloları henüz yok; FK'leri ilgili
-- görevlerde (T-0060/T-0061 ve P6) eklenecek.

-- ==============================================================================
-- 1. messages
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_id UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
    sender_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
    kind VARCHAR(20) NOT NULL DEFAULT 'TEXT',
    body TEXT,
    file_id UUID,
    call_id UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    edited_at TIMESTAMPTZ,
    deleted_at TIMESTAMPTZ
);

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'chk_messages_kind'
    ) THEN
        ALTER TABLE public.messages
            ADD CONSTRAINT chk_messages_kind
            CHECK (kind IN ('TEXT', 'PDF', 'SYSTEM', 'CALL_INVITE'));
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'chk_messages_body_length'
    ) THEN
        ALTER TABLE public.messages
            ADD CONSTRAINT chk_messages_body_length
            CHECK (body IS NULL OR char_length(body) <= 4000);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'chk_messages_body_or_attachment'
    ) THEN
        ALTER TABLE public.messages
            ADD CONSTRAINT chk_messages_body_or_attachment
            CHECK (
                kind IN ('SYSTEM', 'CALL_INVITE')
                OR body IS NOT NULL
                OR file_id IS NOT NULL
            );
    END IF;
END $$;

-- Konuşma akışı (sayfalı) ve gönderen bazlı sorgular.
CREATE INDEX IF NOT EXISTS idx_messages_conversation_created
    ON public.messages(conversation_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_messages_sender_id ON public.messages(sender_id);
CREATE INDEX IF NOT EXISTS idx_messages_active
    ON public.messages(conversation_id) WHERE deleted_at IS NULL;

-- ==============================================================================
-- 2. conversation_members.last_read_message_id FK (T-0054'te ertelenmişti)
-- ==============================================================================
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'fk_conversation_members_last_read'
    ) THEN
        ALTER TABLE public.conversation_members
            ADD CONSTRAINT fk_conversation_members_last_read
            FOREIGN KEY (last_read_message_id) REFERENCES public.messages(id) ON DELETE SET NULL;
    END IF;
END $$;

-- ==============================================================================
-- 3. Row Level Security
-- ==============================================================================
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

-- Yalnızca konuşma üyeleri (veya süper admin) mesajları okuyabilir.
DROP POLICY IF EXISTS "messages_select_policy" ON public.messages;
CREATE POLICY "messages_select_policy" ON public.messages
    FOR SELECT
    USING (
        public.is_super_admin(auth.uid())
        OR public.is_conversation_member(conversation_id, auth.uid())
    );

-- Üye, kendi adına mesaj gönderebilir. SYSTEM/CALL_INVITE servis katmanına aittir.
DROP POLICY IF EXISTS "messages_insert_policy" ON public.messages;
CREATE POLICY "messages_insert_policy" ON public.messages
    FOR INSERT
    WITH CHECK (
        public.is_super_admin(auth.uid())
        OR (
            sender_id = auth.uid()
            AND public.is_conversation_member(conversation_id, auth.uid())
            AND kind IN ('TEXT', 'PDF')
        )
    );

-- Düzenleme ve soft delete: yalnızca gönderen (veya süper admin).
DROP POLICY IF EXISTS "messages_update_policy" ON public.messages;
CREATE POLICY "messages_update_policy" ON public.messages
    FOR UPDATE
    USING (
        public.is_super_admin(auth.uid())
        OR sender_id = auth.uid()
    )
    WITH CHECK (
        public.is_super_admin(auth.uid())
        OR sender_id = auth.uid()
    );

DROP POLICY IF EXISTS "messages_delete_policy" ON public.messages;
CREATE POLICY "messages_delete_policy" ON public.messages
    FOR DELETE
    USING (public.is_super_admin(auth.uid()));

-- ==============================================================================
-- 4. Dokümantasyon
-- ==============================================================================
COMMENT ON TABLE public.messages IS 'Konuşma mesajları. deleted_at = soft delete; içerik "mesaj silindi" olarak gösterilir.';
COMMENT ON COLUMN public.messages.kind IS 'TEXT | PDF | SYSTEM | CALL_INVITE';
COMMENT ON COLUMN public.messages.sender_id IS 'Gönderen; kullanıcı silinirse NULL olur, mesaj korunur.';
COMMENT ON COLUMN public.messages.file_id IS 'PDF eki (files tablosu T-0060/T-0061 ile bağlanacak).';
COMMENT ON COLUMN public.messages.call_id IS 'Ders çağrısı referansı (P6).';
