-- =============================================================
-- ContentModeration Phase 4 — Community Review System Schema
-- Run AFTER phase3-schema.sql in the Supabase SQL editor.
-- This script is idempotent: it can be re-run safely.
-- =============================================================


-- ---------------------------------------------------------------
-- 1. Add columns to existing tables
--    All are safe to re-run (IF NOT EXISTS).
-- ---------------------------------------------------------------

-- profiles: reviewer stats counter
ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS total_reviews INTEGER DEFAULT 0;

-- reviewer_applications: admin decision notes (populated by processApplication)
ALTER TABLE public.reviewer_applications
    ADD COLUMN IF NOT EXISTS notes TEXT;


-- ---------------------------------------------------------------
-- 2. public.reviews
--    One row per reviewer decision on a report.
--    A reviewer may only submit one decision per report
--    (UNIQUE on report_id, reviewer_id).
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.reviews (
    id          uuid        DEFAULT gen_random_uuid() PRIMARY KEY,
    report_id   uuid        NOT NULL REFERENCES public.reports(id)   ON DELETE CASCADE,
    reviewer_id uuid        NOT NULL REFERENCES auth.users(id)        ON DELETE RESTRICT,
    decision    text        NOT NULL
                             CHECK (decision IN ('escalate', 'needs_more_info', 'reject', 'approve')),
    confidence  integer     CHECK (confidence BETWEEN 1 AND 5),
    notes       text,
    created_at  timestamptz DEFAULT now(),
    updated_at  timestamptz DEFAULT now(),
    UNIQUE (report_id, reviewer_id)
);

CREATE INDEX IF NOT EXISTS idx_reviews_report
    ON public.reviews (report_id);

CREATE INDEX IF NOT EXISTS idx_reviews_reviewer
    ON public.reviews (reviewer_id);


-- ---------------------------------------------------------------
-- 3. public.community_notes
--    Community-authored context notes attached to a report.
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.community_notes (
    id                uuid        DEFAULT gen_random_uuid() PRIMARY KEY,
    report_id         uuid        NOT NULL REFERENCES public.reports(id) ON DELETE CASCADE,
    author_id         uuid        NOT NULL REFERENCES auth.users(id)      ON DELETE RESTRICT,
    content           text        NOT NULL
                                   CHECK (char_length(content) BETWEEN 10 AND 2000),
    sources           text,
    helpful_count     integer     DEFAULT 0,
    not_helpful_count integer     DEFAULT 0,
    status            text        DEFAULT 'visible'
                                   CHECK (status IN ('visible', 'hidden', 'removed')),
    created_at        timestamptz DEFAULT now(),
    updated_at        timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notes_report
    ON public.community_notes (report_id);


-- ---------------------------------------------------------------
-- 4. public.note_ratings
--    One rating per user per note (UNIQUE on note_id, user_id).
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.note_ratings (
    id         uuid        DEFAULT gen_random_uuid() PRIMARY KEY,
    note_id    uuid        NOT NULL REFERENCES public.community_notes(id) ON DELETE CASCADE,
    user_id    uuid        NOT NULL REFERENCES auth.users(id)              ON DELETE CASCADE,
    rating     text        NOT NULL
                            CHECK (rating IN ('helpful', 'not_helpful')),
    created_at timestamptz DEFAULT now(),
    UNIQUE (note_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_note_ratings_note
    ON public.note_ratings (note_id);


-- ---------------------------------------------------------------
-- 5. Triggers: set_updated_at on reviews and community_notes
--    Reuses public.handle_updated_at() from phase2-schema.sql.
-- ---------------------------------------------------------------
DROP TRIGGER IF EXISTS set_updated_at ON public.reviews;

CREATE TRIGGER set_updated_at
    BEFORE UPDATE ON public.reviews
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS set_updated_at ON public.community_notes;

CREATE TRIGGER set_updated_at
    BEFORE UPDATE ON public.community_notes
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();


-- ---------------------------------------------------------------
-- 6. Function + Trigger: trg_increment_review_count
--    Increments reports.review_count after each new review row.
-- ---------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.increment_review_count()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    UPDATE public.reports
    SET review_count = review_count + 1
    WHERE id = NEW.report_id;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_increment_review_count ON public.reviews;

CREATE TRIGGER trg_increment_review_count
    AFTER INSERT ON public.reviews
    FOR EACH ROW
    EXECUTE FUNCTION public.increment_review_count();


-- ---------------------------------------------------------------
-- 7. Function + Trigger: trg_increment_profile_reviews
--    Increments profiles.total_reviews after each new review row.
-- ---------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.increment_profile_reviews()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    UPDATE public.profiles
    SET total_reviews = total_reviews + 1
    WHERE id = NEW.reviewer_id;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_increment_profile_reviews ON public.reviews;

CREATE TRIGGER trg_increment_profile_reviews
    AFTER INSERT ON public.reviews
    FOR EACH ROW
    EXECUTE FUNCTION public.increment_profile_reviews();


-- ---------------------------------------------------------------
-- 8. Function + Trigger: trg_auto_escalate
--    Transitions a report to awaiting_moderator when its
--    review_count reaches 5 and status is pending_review or
--    under_review.
-- ---------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.auto_escalate_report()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF NEW.review_count >= 5 AND OLD.status IN ('pending_review', 'under_review') THEN
        UPDATE public.reports
        SET status = 'awaiting_moderator'
        WHERE id = NEW.id;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_auto_escalate ON public.reports;

CREATE TRIGGER trg_auto_escalate
    AFTER UPDATE OF review_count ON public.reports
    FOR EACH ROW
    EXECUTE FUNCTION public.auto_escalate_report();


-- ---------------------------------------------------------------
-- 9. View: reviewer_stats
--    One row per reviewer-role profile showing total reviews,
--    per-decision counts, and an accuracy score.
-- ---------------------------------------------------------------
CREATE OR REPLACE VIEW public.reviewer_stats AS
SELECT
    p.id                                                                   AS reviewer_id,
    p.full_name,
    p.total_reviews,
    COUNT(CASE WHEN r.decision = 'escalate'        THEN 1 END)            AS escalate_count,
    COUNT(CASE WHEN r.decision = 'approve'         THEN 1 END)            AS approve_count,
    COUNT(CASE WHEN r.decision = 'reject'          THEN 1 END)            AS reject_count,
    COUNT(CASE WHEN r.decision = 'needs_more_info' THEN 1 END)            AS needs_more_info_count,
    ROUND(
        100.0 * COUNT(CASE WHEN r.decision IN ('escalate', 'approve', 'reject') THEN 1 END)
        / NULLIF(COUNT(r.id), 0),
        1
    )                                                                      AS accuracy_score
FROM public.profiles p
LEFT JOIN public.reviews r ON r.reviewer_id = p.id
WHERE p.role = 'reviewer'
GROUP BY p.id, p.full_name, p.total_reviews;
