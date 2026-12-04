-- =============================================================
-- ContentModeration Phase 6 — Appeals RLS Policies
-- Run AFTER phase6-schema.sql in the Supabase SQL editor.
-- Idempotent: DROP IF EXISTS before every CREATE.
-- =============================================================

ALTER TABLE public.appeals ENABLE ROW LEVEL SECURITY;

-- Drop existing policies
DROP POLICY IF EXISTS "appellants_select_own_appeals"    ON public.appeals;
DROP POLICY IF EXISTS "appellants_insert_appeals"        ON public.appeals;
DROP POLICY IF EXISTS "appellants_withdraw_appeals"      ON public.appeals;
DROP POLICY IF EXISTS "admins_select_all_appeals"        ON public.appeals;
DROP POLICY IF EXISTS "admins_update_appeals"            ON public.appeals;
DROP POLICY IF EXISTS "moderators_select_all_appeals"    ON public.appeals;

-- Reporters can read their own appeals
CREATE POLICY "appellants_select_own_appeals"
    ON public.appeals FOR SELECT
    TO authenticated
    USING (appellant_id = auth.uid());

-- Reporters can file an appeal (only on their own reports)
CREATE POLICY "appellants_insert_appeals"
    ON public.appeals FOR INSERT
    TO authenticated
    WITH CHECK (
        appellant_id = auth.uid()
        AND EXISTS (
            SELECT 1 FROM public.reports
            WHERE reports.id = appeals.report_id
              AND reports.reporter_id = auth.uid()
        )
    );

-- Reporters can withdraw their own pending appeal
CREATE POLICY "appellants_withdraw_appeals"
    ON public.appeals FOR UPDATE
    TO authenticated
    USING (
        appellant_id = auth.uid()
        AND status = 'pending'
    );

-- Admins can read and update all appeals
CREATE POLICY "admins_select_all_appeals"
    ON public.appeals FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE profiles.id = auth.uid()
              AND profiles.role = 'admin'
        )
    );

CREATE POLICY "admins_update_appeals"
    ON public.appeals FOR UPDATE
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE profiles.id = auth.uid()
              AND profiles.role = 'admin'
        )
    );

-- Moderators can read appeals on reports they decided
CREATE POLICY "moderators_select_all_appeals"
    ON public.appeals FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE profiles.id = auth.uid()
              AND profiles.role IN ('moderator', 'admin')
        )
    );
