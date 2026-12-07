-- =============================================================
-- ContentModeration Phase 10 — Admin Tools RLS Policies
-- Run AFTER phase10-schema.sql.
-- Idempotent.
-- =============================================================

ALTER TABLE public.audit_logs      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------
-- audit_logs — admins read all; system inserts freely
-- ---------------------------------------------------------------
DROP POLICY IF EXISTS "admins_read_audit_logs"   ON public.audit_logs;
DROP POLICY IF EXISTS "system_insert_audit_logs" ON public.audit_logs;

CREATE POLICY "admins_read_audit_logs"
    ON public.audit_logs FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE profiles.id = auth.uid()
              AND profiles.role = 'admin'
        )
    );

-- Service role (used by the backend) can always insert
CREATE POLICY "system_insert_audit_logs"
    ON public.audit_logs FOR INSERT
    TO authenticated
    WITH CHECK (true);

-- ---------------------------------------------------------------
-- system_settings — admins read & update; nobody else
-- ---------------------------------------------------------------
DROP POLICY IF EXISTS "admins_read_settings"   ON public.system_settings;
DROP POLICY IF EXISTS "admins_update_settings" ON public.system_settings;

CREATE POLICY "admins_read_settings"
    ON public.system_settings FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE profiles.id = auth.uid()
              AND profiles.role = 'admin'
        )
    );

CREATE POLICY "admins_update_settings"
    ON public.system_settings FOR UPDATE
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE profiles.id = auth.uid()
              AND profiles.role = 'admin'
        )
    );
