-- 20261130_019_realtime_messaging.sql
-- T-0057: Supabase Realtime entegrasyonu (mesaj canlı akış)
-- messages ve conversation_members tablolarını supabase_realtime publication'ına ekler.
-- RLS politikaları realtime için de geçerlidir: istemci yalnızca üyesi olduğu
-- konuşmanın değişikliklerini alır.

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
        IF NOT EXISTS (
            SELECT 1 FROM pg_publication_tables
            WHERE pubname = 'supabase_realtime'
              AND schemaname = 'public'
              AND tablename = 'messages'
        ) THEN
            ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;
        END IF;

        IF NOT EXISTS (
            SELECT 1 FROM pg_publication_tables
            WHERE pubname = 'supabase_realtime'
              AND schemaname = 'public'
              AND tablename = 'conversation_members'
        ) THEN
            ALTER PUBLICATION supabase_realtime ADD TABLE public.conversation_members;
        END IF;
    END IF;
END $$;

-- Realtime filtreleri için gerekli indeks (conversation_id + created_at).
CREATE INDEX IF NOT EXISTS idx_messages_realtime_stream
    ON public.messages(conversation_id, created_at DESC);

COMMENT ON TABLE public.messages IS 'Konuşma mesajları. Realtime: supabase_realtime publication üyesi (T-0057).';
