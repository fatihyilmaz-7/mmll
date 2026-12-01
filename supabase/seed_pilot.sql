-- supabase/seed_pilot.sql
-- Idempotent Pilot Cohort Seed Data (T-0151)
-- Run against a fresh Supabase PostgreSQL instance after all 33 migrations.

INSERT INTO public.seasons (name, starts_at, ends_at, is_active)
VALUES ('Pilot Season 2026', NOW(), NOW() + INTERVAL '90 days', true)
ON CONFLICT (name) DO NOTHING;

INSERT INTO public.topics (slug, name, category, cefr_level)
VALUES
    ('travel-english', 'Travel & Airport English', 'speaking', 'A2'),
    ('job-interview', 'Job Interview Fluency', 'speaking', 'B2'),
    ('conditionals', 'Conditional Clauses (0/1/2/3)', 'grammar', 'B1')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.system_settings (key, value)
VALUES (
    'pilot_config',
    '{"cohort_name": "Pilot B1-A", "feedback_enabled": true, "max_speaking_capacity": 30}'::jsonb
)
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW();
