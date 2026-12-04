-- =============================================================
-- ContentModeration Phase 5 — Moderation System Schema
-- Run AFTER phase4-schema.sql in the Supabase SQL editor.
-- This script is idempotent: it can be re-run safely.
-- =============================================================


-- ---------------------------------------------------------------
-- 1. public.moderation_decisions
--    One row per moderation decision on an escalated report.
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.moderation_decisions (
    id                 uuid        DEFAULT gen_random_uuid() PRIMARY KEY,
    report_id          uuid        NOT NULL REFERENCES public.reports(id)          ON DELETE CASCADE,
    moderator_id       uuid        NOT NULL REFERENCES auth.users(id)              ON DELETE RESTRICT,
    decision_type      text        NOT NULL
                                   CHECK (decision_type IN ('remove_content', 'warn_user', 'suspend_user',
                                                             'ban_user', 'no_action', 'request_more_info')),
    reasoning          text        NOT NULL,
    evidence_reviewed  text[],
    action_taken       text,
    decision_status    text        NOT NULL DEFAULT 'pending'
                                   CHECK (decision_status IN ('pending', 'executed', 'appealed', 'overturned')),
    executed_at        timestamptz,
    created_at         timestamptz DEFAULT now(),
    updated_at         timestamptz DEFAULT now()
);


-- ---------------------------------------------------------------
-- 2. public.evidence_requests
--    Moderators request more info from the report author.
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.evidence_requests (
    id              uuid        DEFAULT gen_random_uuid() PRIMARY KEY,
    report_id       uuid        NOT NULL REFERENCES public.reports(id)  ON DELETE CASCADE,
    moderator_id    uuid        NOT NULL REFERENCES auth.users(id)    ON DELETE RESTRICT,
    request_type    text        NOT NULL
                                CHECK (request_type IN ('additional_evidence', 'clarification',
                                                        'platform_data', 'expert_opinion')),
    request_details text        NOT NULL,
    status          text        NOT NULL DEFAULT 'pending'
                                CHECK (status IN ('pending', 'fulfilled', 'declined', 'expired')),
    response_text   text,
    responded_by    uuid        REFERENCES auth.users(id),
    responded_at    timestamptz,
    expires_at      timestamptz DEFAULT (now() + interval '7 days'),
    created_at      timestamptz DEFAULT now()
);


-- ---------------------------------------------------------------
-- 3. public.decision_history
--    Audit log of every action taken on a decision.
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.decision_history (
    id           uuid        DEFAULT gen_random_uuid() PRIMARY KEY,
    decision_id  uuid        NOT NULL REFERENCES public.moderation_decisions(id) ON DELETE CASCADE,
    moderator_id uuid        NOT NULL REFERENCES auth.users(id)                    ON DELETE RESTRICT,
    action       text        NOT NULL
                             CHECK (action IN ('created', 'executed', 'appealed', 'overturned', 'updated')),
    changes      jsonb,
    notes        text,
    created_at   timestamptz DEFAULT now()
);


-- ---------------------------------------------------------------
-- 4. Indexes
-- ---------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_moderation_decisions_report
    ON public.moderation_decisions (report_id);
CREATE INDEX IF NOT EXISTS idx_moderation_decisions_moderator
    ON public.moderation_decisions (moderator_id);
CREATE INDEX IF NOT EXISTS idx_moderation_decisions_status
    ON public.moderation_decisions (decision_status);
CREATE INDEX IF NOT EXISTS idx_evidence_requests_report
    ON public.evidence_requests (report_id);
CREATE INDEX IF NOT EXISTS idx_evidence_requests_status
    ON public.evidence_requests (status);
CREATE INDEX IF NOT EXISTS idx_decision_history_decision
    ON public.decision_history (decision_id);


-- ---------------------------------------------------------------
-- 5. updated_at trigger for moderation_decisions
-- ---------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.update_moderation_decisions_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_update_moderation_decisions_timestamp ON public.moderation_decisions;

CREATE TRIGGER trg_update_moderation_decisions_timestamp
    BEFORE UPDATE ON public.moderation_decisions
    FOR EACH ROW
    EXECUTE FUNCTION public.update_moderation_decisions_updated_at();


-- ---------------------------------------------------------------
-- 6. Moderator stats view
-- ---------------------------------------------------------------
CREATE OR REPLACE VIEW public.moderator_stats AS
SELECT
    p.id                                 AS moderator_id,
    p.full_name                          AS moderator_name,
    COUNT(md.id)                         AS total_decisions,
    COUNT(CASE WHEN md.decision_status = 'executed'   THEN 1 END) AS executed_decisions,
    COUNT(CASE WHEN md.decision_status = 'overturned' THEN 1 END) AS overturned_decisions,
    COUNT(CASE WHEN md.decision_type = 'no_action'    THEN 1 END) AS no_action_decisions,
    ROUND(
        100.0 * COUNT(CASE WHEN md.decision_status = 'executed' THEN 1 END)
        / NULLIF(COUNT(md.id), 0),
        2
    )                                    AS execution_rate,
    ROUND(
        AVG(EXTRACT(EPOCH FROM (md.executed_at - md.created_at)) / 3600.0),
        2
    )                                    AS avg_decision_time_hours
FROM public.profiles p
LEFT JOIN public.moderation_decisions md ON md.moderator_id = p.id
WHERE p.role = 'moderator'
GROUP BY p.id, p.full_name;
