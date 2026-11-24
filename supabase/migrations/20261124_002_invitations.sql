-- 20261124_002_invitations.sql
-- Davetiye token tablosu (ERD.md "invitations" varlığı).
-- T-0017 register akışi icin token dogrulamasi gereklidir.
-- T-0034 bu tablo uzerine davetiye olusturma API'si ekleyecektir.
-- class_id / group_id FK'leri henuz olusturulmayan tablolari isaret ettigi icin
-- burada kismi kaldi; T-0038 (classes) ve T-0043 (group) ile tamamlanacak.

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE IF NOT EXISTS public.invitations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    token_hash VARCHAR(255) NOT NULL UNIQUE,
    role VARCHAR(30) NOT NULL CHECK (role IN ('STUDENT', 'TEACHER')),
    class_id UUID NULL,
    group_id UUID NULL,
    created_by UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    expires_at TIMESTAMPTZ NOT NULL,
    used_at TIMESTAMPTZ NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_invitations_token_hash ON public.invitations(token_hash);
CREATE INDEX IF NOT EXISTS idx_invitations_unused_expires
    ON public.invitations(expires_at) WHERE used_at IS NULL;

COMMENT ON TABLE public.invitations IS 'Davetiye kayitlari (tek kullanilimli, sureli).';
