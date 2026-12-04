-- =============================================================
-- ContentModeration Phase 7 — Platform Accounts Schema
-- Run AFTER phase6-schema.sql in the Supabase SQL editor.
-- Idempotent: safe to re-run.
-- =============================================================


-- ---------------------------------------------------------------
-- 1. public.platform_profiles
--    Extended profile for platform-role users.
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.platform_profiles (
    id               UUID        PRIMARY KEY REFERENCES auth.users(id)  ON DELETE CASCADE,
    organisation_name TEXT       NOT NULL,
    platform_name     TEXT       NOT NULL,
    website           TEXT,
    contact_email     TEXT,
    description       TEXT,
    verified          BOOLEAN    DEFAULT false,
    created_at        TIMESTAMPTZ DEFAULT now(),
    updated_at        TIMESTAMPTZ DEFAULT now()
);


-- ---------------------------------------------------------------
-- 2. public.takedown_requests
--    Platform users can request content removal through the system.
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.takedown_requests (
    id               UUID        DEFAULT gen_random_uuid() PRIMARY KEY,
    reference_number TEXT        NOT NULL UNIQUE,
    platform_id      UUID        NOT NULL REFERENCES auth.users(id)         ON DELETE RESTRICT,
    report_id        UUID        REFERENCES public.reports(id)               ON DELETE SET NULL,
    content_url      TEXT        NOT NULL,
    platform_name    TEXT        NOT NULL,
    reason           TEXT        NOT NULL
                                 CHECK (reason IN ('copyright', 'misinformation', 'hate_speech',
                                                   'harassment', 'spam', 'illegal_content', 'other')),
    description      TEXT        NOT NULL,
    priority         TEXT        NOT NULL DEFAULT 'normal'
                                 CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
    status           TEXT        NOT NULL DEFAULT 'pending'
                                 CHECK (status IN ('pending', 'under_review', 'actioned',
                                                   'rejected', 'withdrawn')),
    admin_notes      TEXT,
    reviewed_by      UUID        REFERENCES auth.users(id),
    reviewed_at      TIMESTAMPTZ,
    created_at       TIMESTAMPTZ DEFAULT now(),
    updated_at       TIMESTAMPTZ DEFAULT now()
);


-- ---------------------------------------------------------------
-- 3. Reference number  TDN-YYYY-NNNNN
-- ---------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.generate_takedown_reference()
RETURNS TEXT
LANGUAGE plpgsql
AS $$
DECLARE
    yr   TEXT := to_char(now(), 'YYYY');
    seq  INT;
    ref  TEXT;
BEGIN
    SELECT COUNT(*) + 1
    INTO   seq
    FROM   public.takedown_requests
    WHERE  reference_number LIKE 'TDN-' || yr || '-%';

    ref := 'TDN-' || yr || '-' || lpad(seq::TEXT, 5, '0');
    RETURN ref;
END;
$$;


-- ---------------------------------------------------------------
-- 4. updated_at triggers
-- ---------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.update_platform_profiles_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

DROP TRIGGER IF EXISTS trg_platform_profiles_updated_at ON public.platform_profiles;
CREATE TRIGGER trg_platform_profiles_updated_at
    BEFORE UPDATE ON public.platform_profiles
    FOR EACH ROW EXECUTE FUNCTION public.update_platform_profiles_updated_at();

CREATE OR REPLACE FUNCTION public.update_takedown_requests_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

DROP TRIGGER IF EXISTS trg_takedown_requests_updated_at ON public.takedown_requests;
CREATE TRIGGER trg_takedown_requests_updated_at
    BEFORE UPDATE ON public.takedown_requests
    FOR EACH ROW EXECUTE FUNCTION public.update_takedown_requests_updated_at();


-- ---------------------------------------------------------------
-- 5. Indexes
-- ---------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_takedown_requests_platform ON public.takedown_requests (platform_id);
CREATE INDEX IF NOT EXISTS idx_takedown_requests_status   ON public.takedown_requests (status);
CREATE INDEX IF NOT EXISTS idx_takedown_requests_created  ON public.takedown_requests (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_takedown_requests_report   ON public.takedown_requests (report_id);
