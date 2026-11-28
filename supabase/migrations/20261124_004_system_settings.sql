-- 20261124_004_system_settings.sql
-- Migration for Global Platform and Security Settings (MFA enforcement, etc.)
-- Conforms to Master Specification §4.1, §4.2

CREATE TABLE IF NOT EXISTS public.system_settings (
    key VARCHAR(100) PRIMARY KEY,
    value JSONB NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Seed default security policies (§4.1: Mandatory 2FA for TEACHER and SUPER_ADMIN)
INSERT INTO public.system_settings (key, value)
VALUES (
    'mfa_policy',
    '{"enforce_teacher": true, "enforce_admin": true, "grace_period_days": 0}'::jsonb
)
ON CONFLICT (key) DO NOTHING;
