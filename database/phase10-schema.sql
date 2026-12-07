-- =============================================================
-- ContentModeration Phase 10 — Admin Tools Schema
-- Run AFTER phase9 (no schema changes were made in phase 9).
-- Idempotent: safe to re-run.
-- =============================================================


-- ---------------------------------------------------------------
-- 1. public.audit_logs
--    Every significant admin/moderator action is logged here.
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.audit_logs (
    id          UUID        DEFAULT gen_random_uuid() PRIMARY KEY,
    actor_id    UUID        REFERENCES auth.users(id) ON DELETE SET NULL,
    actor_role  TEXT,
    action      TEXT        NOT NULL,   -- e.g. 'role_changed', 'user_suspended', 'decision_made'
    target_type TEXT,                   -- 'user', 'report', 'decision', 'appeal', 'setting'
    target_id   TEXT,                   -- UUID or reference number of the affected resource
    details     JSONB,                  -- Arbitrary extra context
    ip_address  TEXT,
    created_at  TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_actor    ON public.audit_logs (actor_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action   ON public.audit_logs (action);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created  ON public.audit_logs (created_at DESC);


-- ---------------------------------------------------------------
-- 2. public.system_settings
--    Key-value store for admin-configurable settings.
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.system_settings (
    key         TEXT PRIMARY KEY,
    value       JSONB   NOT NULL,
    description TEXT,
    updated_by  UUID    REFERENCES auth.users(id) ON DELETE SET NULL,
    updated_at  TIMESTAMPTZ DEFAULT now()
);

-- Seed defaults (ON CONFLICT: keep existing values)
INSERT INTO public.system_settings (key, value, description) VALUES
  ('platform_name',          '"ContentModeration"',                                       'Display name shown in emails and the UI'),
  ('contact_email',          '"admin@contentmoderation.example"',                         'Admin contact email address'),
  ('review_threshold',       '5',                                                          'Reviews needed before escalation to moderation queue'),
  ('auto_escalate_on_csam',  'true',                                                       'Immediately escalate CSAM-category reports'),
  ('notify_reporter',        'true',                                                       'Send in-app notification to reporter on decision'),
  ('appeal_deadline_days',   '14',                                                         'Days reporters have to file an appeal after a decision'),
  ('evidence_request_expiry_days', '7',                                                   'Days before an unanswered evidence request expires')
ON CONFLICT (key) DO NOTHING;
