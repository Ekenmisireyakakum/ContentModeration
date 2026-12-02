-- =============================================================
-- ContentModeration Phase 2 — Core Schema
-- Run once in the Supabase SQL editor (or via psql).
-- =============================================================

-- ---------------------------------------------------------------
-- 1. Extensions
-- ---------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";


-- ---------------------------------------------------------------
-- 2. public.profiles
--    One row per auth.users entry, created by trigger below.
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
    id              uuid        PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name       text        NOT NULL,
    bio             text,
    avatar_url      text,
    role            text        NOT NULL DEFAULT 'user'
                                CHECK (role IN ('user', 'reviewer', 'moderator', 'admin', 'platform')),
    reputation_score integer    DEFAULT 0,
    created_at      timestamptz DEFAULT now(),
    updated_at      timestamptz DEFAULT now()
);


-- ---------------------------------------------------------------
-- 3. public.user_roles
--    Explicit role assignments; supports multi-role users.
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.user_roles (
    id          uuid        DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id     uuid        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    role        text        NOT NULL,
    assigned_by uuid        REFERENCES auth.users(id),
    assigned_at timestamptz DEFAULT now(),
    UNIQUE (user_id, role)
);


-- ---------------------------------------------------------------
-- 4. public.reviewer_applications
--    Users apply to become reviewers; admins approve/reject.
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.reviewer_applications (
    id              uuid        DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id         uuid        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    status          text        DEFAULT 'pending'
                                CHECK (status IN ('pending', 'approved', 'rejected')),
    motivation      text,
    specializations text[],
    reviewed_by     uuid        REFERENCES auth.users(id),
    reviewed_at     timestamptz,
    created_at      timestamptz DEFAULT now()
);


-- ---------------------------------------------------------------
-- 5. public.notifications
--    In-app notifications delivered to individual users.
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notifications (
    id         uuid        DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id    uuid        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    title      text        NOT NULL,
    body       text        NOT NULL,
    type       text        DEFAULT 'info',
    is_read    boolean     DEFAULT false,
    created_at timestamptz DEFAULT now()
);


-- ---------------------------------------------------------------
-- 6. Function: handle_new_user
--    Inserts a matching profile row whenever a new auth user is
--    created.  Reads full_name and role from user metadata when
--    available; falls back to sensible defaults.
-- ---------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    INSERT INTO public.profiles (id, full_name, role)
    VALUES (
        NEW.id,
        COALESCE(NEW.raw_user_meta_data->>'full_name', 'New User'),
        COALESCE(NEW.raw_user_meta_data->>'role', 'user')
    );
    RETURN NEW;
END;
$$;


-- ---------------------------------------------------------------
-- 7. Trigger: on_auth_user_created
--    Fires the profile-creation function after every new signup.
-- ---------------------------------------------------------------
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_new_user();


-- ---------------------------------------------------------------
-- 8. Function: handle_updated_at
--    Automatically stamps updated_at on any UPDATE.
-- ---------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$;


-- ---------------------------------------------------------------
-- 9. Trigger: set_updated_at on profiles
-- ---------------------------------------------------------------
DROP TRIGGER IF EXISTS set_updated_at ON public.profiles;

CREATE TRIGGER set_updated_at
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();
