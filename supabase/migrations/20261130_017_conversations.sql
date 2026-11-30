-- 20261130_017_conversations.sql
-- T-0054: Konuşma (conversations) tablosu + tipler (DIRECT/GROUP/CLASS/EVENT)
-- Spec refs: §5.5 (Mesajlaşma Tabloları), §6.1-§6.4, §11.3
-- ERD.md: conversations, conversation_members

-- ==============================================================================
-- 1. conversations
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.conversations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    type VARCHAR(20) NOT NULL,
    ref_id UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'chk_conversations_type'
    ) THEN
        ALTER TABLE public.conversations
            ADD CONSTRAINT chk_conversations_type
            CHECK (type IN ('DIRECT', 'GROUP', 'CLASS', 'EVENT'));
    END IF;
END $$;

-- CLASS/GROUP/EVENT kanalları tekil: aynı kaynak için ikinci konuşma açılmaz.
CREATE UNIQUE INDEX IF NOT EXISTS uq_conversations_type_ref
    ON public.conversations(type, ref_id) WHERE ref_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_conversations_ref_id ON public.conversations(ref_id);
CREATE INDEX IF NOT EXISTS idx_conversations_created_at ON public.conversations(created_at DESC);

CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS tr_conversations_updated_at ON public.conversations;
CREATE TRIGGER tr_conversations_updated_at
    BEFORE UPDATE ON public.conversations
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

-- ==============================================================================
-- 2. conversation_members
--    last_read_message_id FK'si messages tablosu ile (T-0055) eklenecek.
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.conversation_members (
    conversation_id UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    last_read_message_id UUID,
    muted_until TIMESTAMPTZ,
    joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (conversation_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_conversation_members_user_id
    ON public.conversation_members(user_id);

-- ==============================================================================
-- 3. RLS yardımcısı (recursion-safe)
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.is_conversation_member(_conversation_id UUID, _user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.conversation_members
        WHERE conversation_id = _conversation_id AND user_id = _user_id
    );
$$;

-- ==============================================================================
-- 4. conversations RLS
-- ==============================================================================
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "conversations_select_policy" ON public.conversations;
CREATE POLICY "conversations_select_policy" ON public.conversations
    FOR SELECT
    USING (
        public.is_super_admin(auth.uid())
        OR public.is_conversation_member(id, auth.uid())
    );

-- DM herkes açabilir; CLASS/GROUP/EVENT kanalı öğretmen veya yönetici ister.
DROP POLICY IF EXISTS "conversations_insert_policy" ON public.conversations;
CREATE POLICY "conversations_insert_policy" ON public.conversations
    FOR INSERT
    WITH CHECK (
        public.is_super_admin(auth.uid())
        OR type = 'DIRECT'
        OR public.is_teacher(auth.uid())
    );

DROP POLICY IF EXISTS "conversations_update_policy" ON public.conversations;
CREATE POLICY "conversations_update_policy" ON public.conversations
    FOR UPDATE
    USING (
        public.is_super_admin(auth.uid())
        OR (public.is_teacher(auth.uid()) AND type <> 'DIRECT')
    )
    WITH CHECK (
        public.is_super_admin(auth.uid())
        OR (public.is_teacher(auth.uid()) AND type <> 'DIRECT')
    );

DROP POLICY IF EXISTS "conversations_delete_policy" ON public.conversations;
CREATE POLICY "conversations_delete_policy" ON public.conversations
    FOR DELETE
    USING (public.is_super_admin(auth.uid()));

-- ==============================================================================
-- 5. conversation_members RLS
-- ==============================================================================
ALTER TABLE public.conversation_members ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "conversation_members_select_policy" ON public.conversation_members;
CREATE POLICY "conversation_members_select_policy" ON public.conversation_members
    FOR SELECT
    USING (
        user_id = auth.uid()
        OR public.is_super_admin(auth.uid())
        OR public.is_conversation_member(conversation_id, auth.uid())
    );

DROP POLICY IF EXISTS "conversation_members_insert_policy" ON public.conversation_members;
CREATE POLICY "conversation_members_insert_policy" ON public.conversation_members
    FOR INSERT
    WITH CHECK (
        public.is_super_admin(auth.uid())
        OR public.is_teacher(auth.uid())
        OR user_id = auth.uid()
        OR public.is_conversation_member(conversation_id, auth.uid())
    );

-- Yalnızca kendi okuma imi/sessize alma ayarı (veya süper admin).
DROP POLICY IF EXISTS "conversation_members_update_policy" ON public.conversation_members;
CREATE POLICY "conversation_members_update_policy" ON public.conversation_members
    FOR UPDATE
    USING (
        user_id = auth.uid()
        OR public.is_super_admin(auth.uid())
    )
    WITH CHECK (
        user_id = auth.uid()
        OR public.is_super_admin(auth.uid())
    );

DROP POLICY IF EXISTS "conversation_members_delete_policy" ON public.conversation_members;
CREATE POLICY "conversation_members_delete_policy" ON public.conversation_members
    FOR DELETE
    USING (
        user_id = auth.uid()
        OR public.is_super_admin(auth.uid())
    );

-- ==============================================================================
-- 6. Dokümantasyon
-- ==============================================================================
COMMENT ON TABLE public.conversations IS 'Konuşma kanalları. ref_id: CLASS → classes.id, GROUP → groups.id, EVENT → events.id; DIRECT için NULL.';
COMMENT ON COLUMN public.conversations.type IS 'DIRECT | GROUP | CLASS | EVENT';
COMMENT ON TABLE public.conversation_members IS 'Konuşma üyelikleri ve okuma imi (last_read_message_id).';
COMMENT ON COLUMN public.conversation_members.muted_until IS 'Bu zamana kadar bildirim sessiz; NULL = açık.';
