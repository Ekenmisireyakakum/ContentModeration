-- =============================================================
-- ContentModeration Phase 4 — Row Level Security Policies
-- Run AFTER phase4-schema.sql in the Supabase SQL editor.
-- This script is idempotent: it can be re-run safely.
-- =============================================================


-- ---------------------------------------------------------------
-- REVIEWS
-- ---------------------------------------------------------------
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;

-- Reviewers can read their own review rows.
DROP POLICY IF EXISTS "reviews: reviewer can read own" ON public.reviews;
CREATE POLICY "reviews: reviewer can read own"
    ON public.reviews
    FOR SELECT
    USING (auth.uid() = reviewer_id);

-- Reviewers can insert review rows that they own.
DROP POLICY IF EXISTS "reviews: reviewer can insert own" ON public.reviews;
CREATE POLICY "reviews: reviewer can insert own"
    ON public.reviews
    FOR INSERT
    WITH CHECK (auth.uid() = reviewer_id);

-- No UPDATE or DELETE for JWT clients — edits go through the
-- service role which bypasses RLS.


-- ---------------------------------------------------------------
-- COMMUNITY_NOTES
-- ---------------------------------------------------------------
ALTER TABLE public.community_notes ENABLE ROW LEVEL SECURITY;

-- Any authenticated user can read notes that are visible.
DROP POLICY IF EXISTS "notes: authenticated users can read visible notes" ON public.community_notes;
CREATE POLICY "notes: authenticated users can read visible notes"
    ON public.community_notes
    FOR SELECT
    USING (status = 'visible');

-- Authors can insert their own notes.
DROP POLICY IF EXISTS "notes: author can insert own note" ON public.community_notes;
CREATE POLICY "notes: author can insert own note"
    ON public.community_notes
    FOR INSERT
    WITH CHECK (auth.uid() = author_id);

-- Authors can update their own notes.
DROP POLICY IF EXISTS "notes: author can update own note" ON public.community_notes;
CREATE POLICY "notes: author can update own note"
    ON public.community_notes
    FOR UPDATE
    USING (auth.uid() = author_id)
    WITH CHECK (auth.uid() = author_id);


-- ---------------------------------------------------------------
-- NOTE_RATINGS
-- ---------------------------------------------------------------
ALTER TABLE public.note_ratings ENABLE ROW LEVEL SECURITY;

-- Users can read their own rating rows.
DROP POLICY IF EXISTS "note_ratings: users can read own rating" ON public.note_ratings;
CREATE POLICY "note_ratings: users can read own rating"
    ON public.note_ratings
    FOR SELECT
    USING (auth.uid() = user_id);

-- Users can insert their own rating rows.
DROP POLICY IF EXISTS "note_ratings: users can insert own rating" ON public.note_ratings;
CREATE POLICY "note_ratings: users can insert own rating"
    ON public.note_ratings
    FOR INSERT
    WITH CHECK (auth.uid() = user_id);

-- Users can update their own rating rows.
DROP POLICY IF EXISTS "note_ratings: users can update own rating" ON public.note_ratings;
CREATE POLICY "note_ratings: users can update own rating"
    ON public.note_ratings
    FOR UPDATE
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);
