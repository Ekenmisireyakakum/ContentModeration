-- =============================================================
-- ContentModeration Phase 3 — Row Level Security Policies
-- Run AFTER phase3-schema.sql in the Supabase SQL editor.
-- This script is idempotent: it can be re-run safely.
-- =============================================================


-- ---------------------------------------------------------------
-- REPORT_CATEGORIES
-- ---------------------------------------------------------------
ALTER TABLE public.report_categories ENABLE ROW LEVEL SECURITY;

-- Categories are needed by the public submit form; only active
-- ones are exposed to JWT clients.
DROP POLICY IF EXISTS "categories: public read" ON public.report_categories;
CREATE POLICY "categories: public read"
    ON public.report_categories
    FOR SELECT
    USING (is_active = TRUE);

-- Only the service role (backend) can insert, update, or delete
-- categories; no permissive policy means no JWT-based client can
-- mutate this table.


-- ---------------------------------------------------------------
-- REPORTS
-- ---------------------------------------------------------------
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;

-- Reporters can see their own submissions.
DROP POLICY IF EXISTS "reports: reporters can read own" ON public.reports;
CREATE POLICY "reports: reporters can read own"
    ON public.reports
    FOR SELECT
    USING (auth.uid() = reporter_id);

-- Sanitized outcome data for the public reports page.  The
-- backend serves the public listing via the service role and
-- strips reporter identity and full URLs before responding.
DROP POLICY IF EXISTS "reports: public can read resolved" ON public.reports;
CREATE POLICY "reports: public can read resolved"
    ON public.reports
    FOR SELECT
    USING (status IN ('resolved', 'rejected'));

-- All writes (submit, status changes, assignments) go through
-- the backend with the service role, which bypasses RLS; no
-- permissive INSERT/UPDATE/DELETE policies for JWT clients.


-- ---------------------------------------------------------------
-- REPORT_EVIDENCE
-- ---------------------------------------------------------------
ALTER TABLE public.report_evidence ENABLE ROW LEVEL SECURITY;

-- The uploader or the report's reporter can read evidence rows.
DROP POLICY IF EXISTS "evidence: uploader and reporter can read" ON public.report_evidence;
CREATE POLICY "evidence: uploader and reporter can read"
    ON public.report_evidence
    FOR SELECT
    USING (
        auth.uid() = uploaded_by
        OR auth.uid() = (SELECT reporter_id FROM public.reports WHERE id = report_id)
    );

-- Evidence files are uploaded to Storage by the backend (service
-- role) after MIME/size validation; evidence rows are inserted
-- by the backend only.


-- ---------------------------------------------------------------
-- REPORT_HISTORY
-- ---------------------------------------------------------------
ALTER TABLE public.report_history ENABLE ROW LEVEL SECURITY;

-- The reporter can follow the status trail of their own report.
DROP POLICY IF EXISTS "history: reporter can read own" ON public.report_history;
CREATE POLICY "history: reporter can read own"
    ON public.report_history
    FOR SELECT
    USING (auth.uid() = (SELECT reporter_id FROM public.reports WHERE id = report_id));

-- History rows are written exclusively by the backend (service
-- role) inside status-transition handling.
