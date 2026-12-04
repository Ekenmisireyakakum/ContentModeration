-- =============================================================
-- ContentModeration Phase 6 — Appeals System Schema
-- Run AFTER phase5-schema.sql in the Supabase SQL editor.
-- Idempotent: safe to re-run.
-- =============================================================


-- ---------------------------------------------------------------
-- 1. public.appeals
--    One appeal per reporter per moderation decision.
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.appeals (
    id                  UUID        DEFAULT gen_random_uuid() PRIMARY KEY,
    reference_number    TEXT        NOT NULL UNIQUE,
    report_id           UUID        NOT NULL REFERENCES public.reports(id)              ON DELETE CASCADE,
    appellant_id        UUID        NOT NULL REFERENCES auth.users(id)                  ON DELETE CASCADE,
    decision_id         UUID        REFERENCES public.moderation_decisions(id)          ON DELETE SET NULL,
    grounds             TEXT        NOT NULL,   -- appellant's reason for appealing
    additional_evidence TEXT,                   -- any new evidence the appellant provides
    status              TEXT        NOT NULL DEFAULT 'pending'
                                   CHECK (status IN ('pending', 'under_review', 'upheld', 'denied', 'withdrawn')),
    reviewer_id         UUID        REFERENCES auth.users(id),   -- admin assigned to review the appeal
    reviewer_notes      TEXT,
    resolved_at         TIMESTAMPTZ,
    deadline            TIMESTAMPTZ DEFAULT (now() + interval '14 days'),
    created_at          TIMESTAMPTZ DEFAULT now(),
    updated_at          TIMESTAMPTZ DEFAULT now(),
    UNIQUE (report_id, appellant_id)   -- one appeal per reporter per report
);


-- ---------------------------------------------------------------
-- 2. Reference number generator  APL-YYYY-NNNNN
-- ---------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.generate_appeal_reference()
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
    FROM   public.appeals
    WHERE  reference_number LIKE 'APL-' || yr || '-%';

    ref := 'APL-' || yr || '-' || lpad(seq::TEXT, 5, '0');
    RETURN ref;
END;
$$;


-- ---------------------------------------------------------------
-- 3. updated_at trigger
-- ---------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.update_appeals_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_update_appeals_timestamp ON public.appeals;

CREATE TRIGGER trg_update_appeals_timestamp
    BEFORE UPDATE ON public.appeals
    FOR EACH ROW
    EXECUTE FUNCTION public.update_appeals_updated_at();


-- ---------------------------------------------------------------
-- 4. Indexes
-- ---------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_appeals_report       ON public.appeals (report_id);
CREATE INDEX IF NOT EXISTS idx_appeals_appellant    ON public.appeals (appellant_id);
CREATE INDEX IF NOT EXISTS idx_appeals_status       ON public.appeals (status);
CREATE INDEX IF NOT EXISTS idx_appeals_reviewer     ON public.appeals (reviewer_id);
CREATE INDEX IF NOT EXISTS idx_appeals_created      ON public.appeals (created_at DESC);
