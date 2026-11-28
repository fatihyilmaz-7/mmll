-- 20261124_005_auth_sessions.sql
-- Migration for Auth Sessions, Refresh Token Rotation, and Reuse Detection
-- Conforms to Master Specification §4.1, ADR-003, and ERD.md

CREATE TABLE IF NOT EXISTS public.auth_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    refresh_token_hash VARCHAR(64) NOT NULL UNIQUE,
    family_id UUID NOT NULL,
    device_info JSONB NOT NULL DEFAULT '{}'::jsonb,
    ip VARCHAR(45),
    user_agent TEXT,
    is_revoked BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_used_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    revoked_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_auth_sessions_user_id ON public.auth_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_auth_sessions_family_id ON public.auth_sessions(family_id);
CREATE INDEX IF NOT EXISTS idx_auth_sessions_token_hash ON public.auth_sessions(refresh_token_hash);
CREATE INDEX IF NOT EXISTS idx_auth_sessions_active ON public.auth_sessions(user_id) WHERE is_revoked = false;
