-- 20261124_010_audit_log_function.sql
-- Stored procedure to safely insert audit logs
-- Conforms to Master Specification §4.4

CREATE OR REPLACE FUNCTION public.record_audit_log(
    _actor_id UUID,
    _actor_role VARCHAR(30),
    _action VARCHAR(100),
    _target_type VARCHAR(50) DEFAULT NULL,
    _target_id UUID DEFAULT NULL,
    _ip VARCHAR(45) DEFAULT NULL,
    _user_agent TEXT DEFAULT NULL,
    _changes JSONB DEFAULT '{}'::jsonb,
    _metadata JSONB DEFAULT '{}'::jsonb
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    _new_id UUID;
BEGIN
    INSERT INTO public.audit_logs (
        actor_id,
        actor_role,
        action,
        target_type,
        target_id,
        ip,
        user_agent,
        changes,
        metadata,
        created_at
    ) VALUES (
        _actor_id,
        _actor_role,
        _action,
        _target_type,
        _target_id,
        _ip,
        _user_agent,
        COALESCE(_changes, '{}'::jsonb),
        COALESCE(_metadata, '{}'::jsonb),
        NOW()
    )
    RETURNING id INTO _new_id;

    RETURN _new_id;
END;
$$;
