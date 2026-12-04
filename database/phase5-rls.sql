-- =============================================================
-- ContentModeration Phase 5 — Row Level Security Policies
-- Run AFTER phase5-schema.sql in the Supabase SQL editor.
-- Idempotent: DROP ... IF EXISTS before every CREATE.
-- =============================================================


-- ---------------------------------------------------------------
-- Enable RLS
-- ---------------------------------------------------------------
ALTER TABLE public.moderation_decisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.evidence_requests   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.decision_history    ENABLE ROW LEVEL SECURITY;


-- ---------------------------------------------------------------
-- Helper: is the caller a moderator or admin?
-- (inlined as EXISTS subqueries in each policy)
-- ---------------------------------------------------------------


-- ---------------------------------------------------------------
-- moderation_decisions policies
-- ---------------------------------------------------------------
DROP POLICY IF EXISTS "moderators_select_decisions" ON public.moderation_decisions;
DROP POLICY IF EXISTS "moderators_insert_decisions" ON public.moderation_decisions;
DROP POLICY IF EXISTS "moderators_update_decisions" ON public.moderation_decisions;
DROP POLICY IF EXISTS "reporters_select_own_report_decisions" ON public.moderation_decisions;

CREATE POLICY "moderators_select_decisions"
    ON public.moderation_decisions FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE profiles.id = auth.uid()
              AND profiles.role IN ('moderator', 'admin')
        )
    );

CREATE POLICY "moderators_insert_decisions"
    ON public.moderation_decisions FOR INSERT
    TO authenticated
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE profiles.id = auth.uid()
              AND profiles.role IN ('moderator', 'admin')
        )
        AND moderator_id = auth.uid()
    );

CREATE POLICY "moderators_update_decisions"
    ON public.moderation_decisions FOR UPDATE
    TO authenticated
    USING (
        moderator_id = auth.uid()
        OR EXISTS (
            SELECT 1 FROM public.profiles
            WHERE profiles.id = auth.uid()
              AND profiles.role = 'admin'
        )
    );

-- Reporters can see decisions on their own reports
CREATE POLICY "reporters_select_own_report_decisions"
    ON public.moderation_decisions FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.reports
            WHERE reports.id = moderation_decisions.report_id
              AND reports.reporter_id = auth.uid()
        )
    );


-- ---------------------------------------------------------------
-- evidence_requests policies
-- ---------------------------------------------------------------
DROP POLICY IF EXISTS "moderators_select_evidence_requests" ON public.evidence_requests;
DROP POLICY IF EXISTS "moderators_insert_evidence_requests" ON public.evidence_requests;
DROP POLICY IF EXISTS "reporters_select_own_evidence_requests" ON public.evidence_requests;
DROP POLICY IF EXISTS "reporters_update_own_evidence_requests" ON public.evidence_requests;

CREATE POLICY "moderators_select_evidence_requests"
    ON public.evidence_requests FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE profiles.id = auth.uid()
              AND profiles.role IN ('moderator', 'admin')
        )
    );

CREATE POLICY "moderators_insert_evidence_requests"
    ON public.evidence_requests FOR INSERT
    TO authenticated
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE profiles.id = auth.uid()
              AND profiles.role IN ('moderator', 'admin')
        )
        AND moderator_id = auth.uid()
    );

CREATE POLICY "reporters_select_own_evidence_requests"
    ON public.evidence_requests FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.reports
            WHERE reports.id = evidence_requests.report_id
              AND reports.reporter_id = auth.uid()
        )
    );

CREATE POLICY "reporters_update_own_evidence_requests"
    ON public.evidence_requests FOR UPDATE
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.reports
            WHERE reports.id = evidence_requests.report_id
              AND reports.reporter_id = auth.uid()
        )
    );


-- ---------------------------------------------------------------
-- decision_history policies
-- ---------------------------------------------------------------
DROP POLICY IF EXISTS "moderators_select_history" ON public.decision_history;
DROP POLICY IF EXISTS "moderators_insert_history" ON public.decision_history;

CREATE POLICY "moderators_select_history"
    ON public.decision_history FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE profiles.id = auth.uid()
              AND profiles.role IN ('moderator', 'admin')
        )
    );

CREATE POLICY "moderators_insert_history"
    ON public.decision_history FOR INSERT
    TO authenticated
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE profiles.id = auth.uid()
              AND profiles.role IN ('moderator', 'admin')
        )
    );
