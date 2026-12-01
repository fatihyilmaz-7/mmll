-- 20261201_028_speaking_club.sql
-- Phase P5: Speaking Club Rooms, Presence, Pseudonyms, Spam Reports & Evidence Recordings

-- 1. Speaking Rooms Table
CREATE TABLE IF NOT EXISTS public.speaking_rooms (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(160) NOT NULL,
    topic_text TEXT NOT NULL,
    level VARCHAR(5) NOT NULL DEFAULT 'B1' CHECK (level IN ('A1', 'A2', 'B1', 'B2', 'C1', 'C2', 'ALL')),
    rules_text TEXT,
    created_by_teacher UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    status VARCHAR(20) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
    livekit_room_name VARCHAR(120) NOT NULL UNIQUE,
    capacity INTEGER NOT NULL DEFAULT 30 CHECK (capacity > 1 AND capacity <= 200),
    is_recording_active BOOLEAN NOT NULL DEFAULT false,
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ended_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_speaking_rooms_status ON public.speaking_rooms(status);
CREATE INDEX IF NOT EXISTS idx_speaking_rooms_level ON public.speaking_rooms(level);

ALTER TABLE public.speaking_rooms ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "speaking_rooms_select" ON public.speaking_rooms;
CREATE POLICY "speaking_rooms_select" ON public.speaking_rooms
    FOR SELECT USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "speaking_rooms_manage" ON public.speaking_rooms;
CREATE POLICY "speaking_rooms_manage" ON public.speaking_rooms
    FOR ALL
    USING (public.is_super_admin(auth.uid()) OR created_by_teacher = auth.uid())
    WITH CHECK (public.is_super_admin(auth.uid()) OR public.is_teacher(auth.uid()));

-- 2. Speaking Room Presence
CREATE TABLE IF NOT EXISTS public.speaking_room_presence (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    room_id UUID NOT NULL REFERENCES public.speaking_rooms(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    role_in_room VARCHAR(20) NOT NULL DEFAULT 'speaker' CHECK (role_in_room IN ('moderator', 'speaker', 'listener')),
    is_muted BOOLEAN NOT NULL DEFAULT true,
    is_auto_muted BOOLEAN NOT NULL DEFAULT false,
    is_hand_raised BOOLEAN NOT NULL DEFAULT false,
    joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_heartbeat_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    left_at TIMESTAMPTZ,
    CONSTRAINT uq_speaking_presence UNIQUE (room_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_speaking_presence_active ON public.speaking_room_presence(room_id) WHERE left_at IS NULL;

ALTER TABLE public.speaking_room_presence ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "speaking_presence_select" ON public.speaking_room_presence;
CREATE POLICY "speaking_presence_select" ON public.speaking_room_presence
    FOR SELECT USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "speaking_presence_upsert_self" ON public.speaking_room_presence;
CREATE POLICY "speaking_presence_upsert_self" ON public.speaking_room_presence
    FOR ALL
    USING (user_id = auth.uid() OR public.is_teacher(auth.uid()) OR public.is_super_admin(auth.uid()))
    WITH CHECK (user_id = auth.uid() OR public.is_teacher(auth.uid()) OR public.is_super_admin(auth.uid()));

-- 3. Speaking Room Pseudonyms (Student Anonymity Privacy Layer)
CREATE TABLE IF NOT EXISTS public.speaking_room_pseudonyms (
    room_id UUID NOT NULL REFERENCES public.speaking_rooms(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    pseudonym_label VARCHAR(60) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (room_id, user_id)
);

ALTER TABLE public.speaking_room_pseudonyms ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "speaking_pseudonyms_select" ON public.speaking_room_pseudonyms;
CREATE POLICY "speaking_pseudonyms_select" ON public.speaking_room_pseudonyms
    FOR SELECT USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "speaking_pseudonyms_insert" ON public.speaking_room_pseudonyms;
CREATE POLICY "speaking_pseudonyms_insert" ON public.speaking_room_pseudonyms
    FOR INSERT WITH CHECK (user_id = auth.uid() OR public.is_super_admin(auth.uid()));

-- 4. Spam Reports Table
CREATE TABLE IF NOT EXISTS public.spam_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    room_id UUID NOT NULL REFERENCES public.speaking_rooms(id) ON DELETE CASCADE,
    reporter_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    reported_user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    reason VARCHAR(200) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewed', 'dismissed', 'actioned')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_spam_report_per_room UNIQUE (room_id, reporter_id, reported_user_id)
);

CREATE INDEX IF NOT EXISTS idx_spam_reports_room ON public.spam_reports(room_id, reported_user_id);

ALTER TABLE public.spam_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "spam_reports_select" ON public.spam_reports;
CREATE POLICY "spam_reports_select" ON public.spam_reports
    FOR SELECT
    USING (
        reporter_id = auth.uid()
        OR public.is_teacher(auth.uid())
        OR public.is_super_admin(auth.uid())
    );

DROP POLICY IF EXISTS "spam_reports_insert" ON public.spam_reports;
CREATE POLICY "spam_reports_insert" ON public.spam_reports
    FOR INSERT WITH CHECK (reporter_id = auth.uid() AND reporter_id <> reported_user_id);

-- 5. Room Recordings (Auto-triggered on spam threshold)
CREATE TABLE IF NOT EXISTS public.room_recordings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    room_id UUID NOT NULL REFERENCES public.speaking_rooms(id) ON DELETE CASCADE,
    triggered_by_report_id UUID REFERENCES public.spam_reports(id) ON DELETE SET NULL,
    egress_id VARCHAR(120),
    storage_url TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'recording' CHECK (status IN ('recording', 'completed', 'failed', 'deleted')),
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ended_at TIMESTAMPTZ
);

ALTER TABLE public.room_recordings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "room_recordings_admin_teacher_select" ON public.room_recordings;
CREATE POLICY "room_recordings_admin_teacher_select" ON public.room_recordings
    FOR SELECT
    USING (public.is_super_admin(auth.uid()) OR public.is_teacher(auth.uid()));

DROP POLICY IF EXISTS "room_recordings_admin_manage" ON public.room_recordings;
CREATE POLICY "room_recordings_admin_manage" ON public.room_recordings
    FOR ALL
    USING (public.is_super_admin(auth.uid()))
    WITH CHECK (public.is_super_admin(auth.uid()));

-- 6. Enable Realtime on presence table
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
        BEGIN
            ALTER PUBLICATION supabase_realtime ADD TABLE public.speaking_room_presence;
        EXCEPTION WHEN duplicate_object THEN NULL;
        END;
    END IF;
END $$;
