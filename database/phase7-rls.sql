-- =============================================================
-- ContentModeration Phase 7 — Platform Accounts RLS Policies
-- Run AFTER phase7-schema.sql in the Supabase SQL editor.
-- Idempotent.
-- =============================================================

ALTER TABLE public.platform_profiles   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.takedown_requests   ENABLE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------
-- platform_profiles
-- ---------------------------------------------------------------
DROP POLICY IF EXISTS "platform_users_select_own_profile"   ON public.platform_profiles;
DROP POLICY IF EXISTS "platform_users_insert_own_profile"   ON public.platform_profiles;
DROP POLICY IF EXISTS "platform_users_update_own_profile"   ON public.platform_profiles;
DROP POLICY IF EXISTS "admins_manage_platform_profiles"     ON public.platform_profiles;

CREATE POLICY "platform_users_select_own_profile"
    ON public.platform_profiles FOR SELECT
    TO authenticated
    USING (id = auth.uid());

CREATE POLICY "platform_users_insert_own_profile"
    ON public.platform_profiles FOR INSERT
    TO authenticated
    WITH CHECK (id = auth.uid());

CREATE POLICY "platform_users_update_own_profile"
    ON public.platform_profiles FOR UPDATE
    TO authenticated
    USING (id = auth.uid());

CREATE POLICY "admins_manage_platform_profiles"
    ON public.platform_profiles FOR ALL
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE profiles.id = auth.uid()
              AND profiles.role = 'admin'
        )
    );

-- ---------------------------------------------------------------
-- takedown_requests
-- ---------------------------------------------------------------
DROP POLICY IF EXISTS "platform_select_own_takedowns"   ON public.takedown_requests;
DROP POLICY IF EXISTS "platform_insert_takedowns"       ON public.takedown_requests;
DROP POLICY IF EXISTS "platform_withdraw_takedowns"     ON public.takedown_requests;
DROP POLICY IF EXISTS "admins_manage_takedowns"         ON public.takedown_requests;
DROP POLICY IF EXISTS "moderators_select_takedowns"     ON public.takedown_requests;

CREATE POLICY "platform_select_own_takedowns"
    ON public.takedown_requests FOR SELECT
    TO authenticated
    USING (platform_id = auth.uid());

CREATE POLICY "platform_insert_takedowns"
    ON public.takedown_requests FOR INSERT
    TO authenticated
    WITH CHECK (
        platform_id = auth.uid()
        AND EXISTS (
            SELECT 1 FROM public.profiles
            WHERE profiles.id = auth.uid()
              AND profiles.role = 'platform'
        )
    );

CREATE POLICY "platform_withdraw_takedowns"
    ON public.takedown_requests FOR UPDATE
    TO authenticated
    USING (
        platform_id = auth.uid()
        AND status = 'pending'
    );

CREATE POLICY "admins_manage_takedowns"
    ON public.takedown_requests FOR ALL
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE profiles.id = auth.uid()
              AND profiles.role = 'admin'
        )
    );

CREATE POLICY "moderators_select_takedowns"
    ON public.takedown_requests FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE profiles.id = auth.uid()
              AND profiles.role IN ('moderator', 'admin')
        )
    );
