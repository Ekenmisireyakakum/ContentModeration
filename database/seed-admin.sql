-- =============================================================
-- ContentModeration Phase 2 — Admin Seed Script
-- =============================================================
--
-- PURPOSE: Promote an existing Supabase user to the 'admin' role.
--
-- BEFORE RUNNING:
--   1. Go to Supabase Dashboard → Authentication → Users.
--   2. Find the user you want to make admin.
--   3. Copy their UUID (looks like: xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx).
--   4. Replace EVERY occurrence of '78a46a6c-2989-45fa-87da-f3bb49e247c9' below with
--      that UUID (keep the single quotes).
--   5. Run this script in the Supabase SQL editor.
--
-- =============================================================


-- Step 1: Set the role column in profiles to 'admin'.
UPDATE public.profiles
SET    role = 'admin'
WHERE  id = '78a46a6c-2989-45fa-87da-f3bb49e247c9';


-- Step 2: Insert an explicit entry in user_roles.
--         ON CONFLICT DO NOTHING is safe to re-run.
INSERT INTO public.user_roles (user_id, role)
VALUES ('78a46a6c-2989-45fa-87da-f3bb49e247c9', 'admin')
ON CONFLICT DO NOTHING;


-- Step 3: Verify — you should see the user with role = 'admin'.
SELECT id, full_name, role
FROM   public.profiles
WHERE  id = '78a46a6c-2989-45fa-87da-f3bb49e247c9';
