-- =============================================================
-- ContentModeration Phase 3 — Reporting System Schema
-- Run AFTER phase2-schema.sql in the Supabase SQL editor.
-- This script is idempotent: it can be re-run safely.
-- =============================================================


-- ---------------------------------------------------------------
-- 1. public.report_categories
--    The 8 fixed categories users can report content under.
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.report_categories (
    id          uuid        DEFAULT gen_random_uuid() PRIMARY KEY,
    name        text        NOT NULL UNIQUE,
    slug        text        NOT NULL UNIQUE,
    description text,
    is_active   boolean     DEFAULT true,
    created_at  timestamptz DEFAULT now()
);


-- ---------------------------------------------------------------
-- 2. Seed categories
--    ON CONFLICT (slug) DO NOTHING keeps re-runs safe.
-- ---------------------------------------------------------------
INSERT INTO public.report_categories (name, slug, description) VALUES
    ('Spam Link', 'spam-link', 'URLs that redirect to spam, phishing, or malicious content'),
    ('Fake Account', 'fake-account', 'Accounts impersonating real people or organizations'),
    ('Suspicious Account', 'suspicious-account', 'Accounts showing coordinated inauthentic behaviour'),
    ('Misinformation', 'misinformation', 'Content containing demonstrably false factual claims'),
    ('Harassment', 'harassment', 'Content targeting individuals with abuse or threats'),
    ('Hate Speech', 'hate-speech', 'Content promoting hatred based on protected characteristics'),
    ('Coordinated Manipulation', 'coordinated-manipulation', 'Evidence of coordinated inauthentic behaviour'),
    ('Other', 'other', 'Does not fit the above categories — please describe in detail')
ON CONFLICT (slug) DO NOTHING;


-- ---------------------------------------------------------------
-- 3. public.reports
--    One row per submitted report.
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.reports (
    id                       uuid        DEFAULT gen_random_uuid() PRIMARY KEY,
    reference_number        text        NOT NULL UNIQUE,
    reporter_id              uuid        NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
    category_id              uuid        NOT NULL REFERENCES public.report_categories(id),
    content_type             text        NOT NULL
                                         CHECK (content_type IN ('url', 'account', 'post', 'other')),
    content_url              text        NOT NULL,
    content_url_normalized   text        NOT NULL,
    platform                 text,
    title                    text,
    description              text        NOT NULL,
    additional_info          text,
    status                   text        NOT NULL DEFAULT 'submitted'
                                         CHECK (status IN ('submitted', 'pending_review', 'under_review',
                                                           'needs_evidence', 'awaiting_moderator',
                                                           'resolved', 'rejected', 'appealed')),
    priority                 text        DEFAULT 'normal'
                                         CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
    assigned_moderator_id    uuid        REFERENCES auth.users(id),
    resolution               text,
    resolution_notes        text,
    resolved_at              timestamptz,
    review_count             integer     DEFAULT 0,
    created_at               timestamptz DEFAULT now(),
    updated_at               timestamptz DEFAULT now()
);


-- ---------------------------------------------------------------
-- 4. Indexes on reports
-- ---------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_reports_reporter
    ON public.reports (reporter_id);

CREATE INDEX IF NOT EXISTS idx_reports_status
    ON public.reports (status);

CREATE INDEX IF NOT EXISTS idx_reports_created_at
    ON public.reports (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_reports_url_normalized
    ON public.reports (content_url_normalized);


-- ---------------------------------------------------------------
-- 5. public.report_evidence
--    Files attached to a report, stored in the 'report-evidence'
--    Storage bucket under {user_id}/{report_id}/.
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.report_evidence (
    id           uuid        DEFAULT gen_random_uuid() PRIMARY KEY,
    report_id    uuid        NOT NULL REFERENCES public.reports(id) ON DELETE CASCADE,
    uploaded_by  uuid        NOT NULL REFERENCES auth.users(id),
    file_name    text        NOT NULL,
    file_type    text        NOT NULL,
    file_size    integer     NOT NULL,
    storage_path text        NOT NULL,
    storage_url  text,
    description text,
    created_at   timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_evidence_report
    ON public.report_evidence (report_id);


-- ---------------------------------------------------------------
-- 6. public.report_history
--    Audit trail of every status change on a report.
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.report_history (
    id              uuid        DEFAULT gen_random_uuid() PRIMARY KEY,
    report_id       uuid        NOT NULL REFERENCES public.reports(id) ON DELETE CASCADE,
    changed_by      uuid        REFERENCES auth.users(id),
    previous_status text,
    new_status      text,
    note            text,
    created_at      timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_history_report
    ON public.report_history (report_id);


-- ---------------------------------------------------------------
-- 7. Function: generate_report_reference
--    Returns the next human-readable reference for the current
--    year, e.g. RPT-2026-00001.  SECURITY DEFINER so the service
--    role can call it regardless of RLS on reports.
--    NOTE: count-based generation is not race-safe under
--    concurrent submissions; the UNIQUE constraint on
--    reports.reference_number is the final guard.
-- ---------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.generate_report_reference()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_year  text;
    v_count integer;
BEGIN
    v_year := to_char(now(), 'YYYY');

    SELECT COUNT(*) INTO v_count
    FROM public.reports
    WHERE created_at >= date_trunc('year', now());

    RETURN 'RPT-' || v_year || '-' || LPAD((v_count + 1)::text, 5, '0');
END;
$$;


-- ---------------------------------------------------------------
-- 8. Trigger: set_updated_at on reports
--    Reuses public.handle_updated_at() defined in phase2-schema.sql.
-- ---------------------------------------------------------------
DROP TRIGGER IF EXISTS set_updated_at ON public.reports;

CREATE TRIGGER set_updated_at
    BEFORE UPDATE ON public.reports
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();
