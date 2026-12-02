-- =============================================================
-- ContentModeration Phase 2 — Row Level Security Policies
-- Run AFTER phase2-schema.sql in the Supabase SQL editor.
-- This script is idempotent: it can be re-run safely.
-- =============================================================


-- ---------------------------------------------------------------
-- PROFILES
-- ---------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "profiles: users can select own row" ON public.profiles;
CREATE POLICY "profiles: users can select own row"
    ON public.profiles
    FOR SELECT
    USING (auth.uid() = id);

-- Users can update their own profile (name, bio, etc.) but not
-- other users'. Role changes go through the backend (service key
-- bypasses RLS), so no role guard is needed here.
DROP POLICY IF EXISTS "profiles: users can update own row" ON public.profiles;
CREATE POLICY "profiles: users can update own row"
    ON public.profiles
    FOR UPDATE
    USING (auth.uid() = id)
    WITH CHECK (auth.uid() = id);

-- Service role (used by the backend) bypasses RLS entirely via
-- the Supabase service-key; no explicit policy needed for that.


-- ---------------------------------------------------------------
-- USER_ROLES
-- ---------------------------------------------------------------
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "user_roles: users can select own roles" ON public.user_roles;
CREATE POLICY "user_roles: users can select own roles"
    ON public.user_roles
    FOR SELECT
    USING (auth.uid() = user_id);

-- Only the service role (backend) can insert, update, or delete
-- role assignments.  No permissive policy means no JWT-based
-- client can mutate this table.


-- ---------------------------------------------------------------
-- REVIEWER_APPLICATIONS
-- ---------------------------------------------------------------
ALTER TABLE public.reviewer_applications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "reviewer_applications: users can select own application" ON public.reviewer_applications;
CREATE POLICY "reviewer_applications: users can select own application"
    ON public.reviewer_applications
    FOR SELECT
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "reviewer_applications: users can insert own application" ON public.reviewer_applications;
CREATE POLICY "reviewer_applications: users can insert own application"
    ON public.reviewer_applications
    FOR INSERT
    WITH CHECK (auth.uid() = user_id);

-- Status updates (approve / reject) are done by the backend via
-- the service role; no permissive UPDATE policy for JWT clients.


-- ---------------------------------------------------------------
-- NOTIFICATIONS
-- ---------------------------------------------------------------
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "notifications: users can select own notifications" ON public.notifications;
CREATE POLICY "notifications: users can select own notifications"
    ON public.notifications
    FOR SELECT
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "notifications: users can update is_read on own notifications" ON public.notifications;
CREATE POLICY "notifications: users can update is_read on own notifications"
    ON public.notifications
    FOR UPDATE
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- Only the service role can create notifications; no permissive
-- INSERT policy is defined for JWT-authenticated clients.
