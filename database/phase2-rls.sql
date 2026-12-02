-- =============================================================
-- ContentModeration Phase 2 — Row Level Security Policies
-- Run AFTER phase2-schema.sql in the Supabase SQL editor.
-- =============================================================


-- ---------------------------------------------------------------
-- PROFILES
-- ---------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Users can read their own profile.
CREATE POLICY "profiles: users can select own row"
    ON public.profiles
    FOR SELECT
    USING (auth.uid() = id);

-- Users can update their own profile but cannot change id or role
-- (role changes go through the admin seed / service-role only).
CREATE POLICY "profiles: users can update own row"
    ON public.profiles
    FOR UPDATE
    USING (auth.uid() = id)
    WITH CHECK (
        auth.uid() = id
        AND id    = (SELECT id    FROM public.profiles WHERE id = auth.uid())
        AND role  = (SELECT role  FROM public.profiles WHERE id = auth.uid())
    );

-- Service role (used by the backend) bypasses RLS entirely via
-- the Supabase service-key; no explicit policy needed for that.


-- ---------------------------------------------------------------
-- USER_ROLES
-- ---------------------------------------------------------------
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- Users can see the roles assigned to them.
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

-- Users can read their own applications.
CREATE POLICY "reviewer_applications: users can select own application"
    ON public.reviewer_applications
    FOR SELECT
    USING (auth.uid() = user_id);

-- Users can submit an application for themselves.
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

-- Users can read notifications addressed to them.
CREATE POLICY "notifications: users can select own notifications"
    ON public.notifications
    FOR SELECT
    USING (auth.uid() = user_id);

-- Users can mark their own notifications as read (is_read only).
CREATE POLICY "notifications: users can update is_read on own notifications"
    ON public.notifications
    FOR UPDATE
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- Only the service role can create notifications; no permissive
-- INSERT policy is defined for JWT-authenticated clients.
