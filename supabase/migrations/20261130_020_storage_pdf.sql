-- 20261130_020_storage_pdf.sql
-- T-0060: Supabase Storage bucket yapılandırması (PDF) + files tablosu
-- Spec refs: §4.2 (dosya güvenliği), §5.5 (files), §9.4 (PDF paylaşımı)
--
-- Erişim modeli: istemciler Storage'a doğrudan erişmez. Yükleme ve okuma API
-- (service role) üzerinden yapılır; okuma kısa ömürlü imzalı URL ile verilir (T-0061).
-- Bu nedenle storage.objects üzerinde istemci policy'si açılmaz (deny by default).

-- ==============================================================================
-- 1. documents bucket (private, PDF only, 10 MB)
-- ==============================================================================
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'storage') THEN
        INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
        VALUES (
            'documents',
            'documents',
            false,
            10485760,
            ARRAY['application/pdf']
        )
        ON CONFLICT (id) DO UPDATE SET
            public = false,
            file_size_limit = EXCLUDED.file_size_limit,
            allowed_mime_types = EXCLUDED.allowed_mime_types;
    END IF;
END $$;

-- ==============================================================================
-- 2. files tablosu (ERD: files)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.files (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
    kind VARCHAR(20) NOT NULL DEFAULT 'PDF',
    storage_key TEXT NOT NULL,
    mime VARCHAR(100) NOT NULL,
    size INTEGER NOT NULL,
    sha256 VARCHAR(64),
    av_scan_status VARCHAR(20) NOT NULL DEFAULT 'pending',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'chk_files_kind'
    ) THEN
        ALTER TABLE public.files
            ADD CONSTRAINT chk_files_kind CHECK (kind IN ('PDF', 'AVATAR'));
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'chk_files_av_status'
    ) THEN
        ALTER TABLE public.files
            ADD CONSTRAINT chk_files_av_status
            CHECK (av_scan_status IN ('pending', 'clean', 'infected'));
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'chk_files_size'
    ) THEN
        ALTER TABLE public.files
            ADD CONSTRAINT chk_files_size CHECK (size > 0 AND size <= 10485760);
    END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS uq_files_storage_key ON public.files(storage_key);
CREATE INDEX IF NOT EXISTS idx_files_owner_id ON public.files(owner_id);
CREATE INDEX IF NOT EXISTS idx_files_av_status ON public.files(av_scan_status);

-- ==============================================================================
-- 3. messages.file_id FK (T-0055'te ertelenmişti)
-- ==============================================================================
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'fk_messages_file_id'
    ) THEN
        ALTER TABLE public.messages
            ADD CONSTRAINT fk_messages_file_id
            FOREIGN KEY (file_id) REFERENCES public.files(id) ON DELETE SET NULL;
    END IF;
END $$;

-- ==============================================================================
-- 4. files RLS (metadata; içerik API + imzalı URL ile)
-- ==============================================================================
ALTER TABLE public.files ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "files_select_policy" ON public.files;
CREATE POLICY "files_select_policy" ON public.files
    FOR SELECT
    USING (
        owner_id = auth.uid()
        OR public.is_super_admin(auth.uid())
    );

DROP POLICY IF EXISTS "files_insert_policy" ON public.files;
CREATE POLICY "files_insert_policy" ON public.files
    FOR INSERT
    WITH CHECK (
        owner_id = auth.uid()
        AND (public.is_teacher(auth.uid()) OR public.is_super_admin(auth.uid()))
    );

DROP POLICY IF EXISTS "files_delete_policy" ON public.files;
CREATE POLICY "files_delete_policy" ON public.files
    FOR DELETE
    USING (
        owner_id = auth.uid()
        OR public.is_super_admin(auth.uid())
    );

COMMENT ON TABLE public.files IS 'Yüklenen dosyaların metadata kaydı (PDF/AVATAR). İçerik documents bucket'ta.';
COMMENT ON COLUMN public.files.av_scan_status IS 'pending = tarama bekliyor, clean = temiz, infected = zararlı (indirme engellenir).';
COMMENT ON COLUMN public.files.storage_key IS 'documents bucket içindeki nesne yolu (pdfs/<owner>/<uuid>.pdf).';
