-- 20261204_036_account_freeze.sql
-- Adds 15-day account freeze support (`frozen_until` and `'frozen'` user status).

ALTER TABLE public.users ADD COLUMN IF NOT EXISTS frozen_until TIMESTAMPTZ;

DO $$
DECLARE
    cname TEXT;
BEGIN
    SELECT conname INTO cname
    FROM pg_constraint
    WHERE conrelid = 'public.users'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%status%';

    IF cname IS NOT NULL THEN
        EXECUTE format('ALTER TABLE public.users DROP CONSTRAINT %I', cname);
    END IF;
EXCEPTION WHEN undefined_table THEN
    NULL;
END $$;

ALTER TABLE public.users
    ADD CONSTRAINT users_status_check CHECK (status IN ('pending', 'active', 'frozen', 'suspended'));
