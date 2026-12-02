# Phase 3 — Supabase Storage: `report-evidence` bucket

This bucket holds the evidence files users attach to reports
(images, PDFs, short videos). It must be **private**: evidence can
contain sensitive material, so nothing in it is ever served on a
public URL. The backend reads and serves it with the service role
and hands out short-lived signed URLs.

Do this in the Supabase dashboard after running
`phase3-schema.sql` and `phase3-rls.sql`.

## 1. Create the bucket

1. Open https://supabase.com/dashboard and select your project
   (`woylpzvgromprvcokmsh`).
2. In the left sidebar go to **Storage** → **Buckets**.
3. Click **New bucket**.
4. Name: `report-evidence`
5. Public bucket: **leave OFF** (it must be private).
6. File size limit: `10` and unit **MB** (10,485,760 bytes).
7. Allowed MIME types, exactly these six:
   - `image/jpeg`
   - `image/png`
   - `image/gif`
   - `image/webp`
   - `application/pdf`
   - `video/mp4`
8. Click **Create**.

## 2. Storage policies (dashboard)

Still in **Storage → Policies** (or the bucket's own
**Policies** tab):

1. **New policy** on `report-evidence`:
   - Policy name: `authenticated upload to own folder`
   - Allowed operation: **INSERT** (upload)
   - Target: `storage.objects`
   - USING / WITH CHECK expression:
     ```sql
     bucket_id = 'report-evidence'
     AND (storage.foldername(name))[1] = auth.uid()::text
     ```
   - Role: `authenticated`

2. **New policy** on `report-evidence`:
   - Policy name: `service role full read`
   - Allowed operation: **SELECT**
   - Target: `storage.objects`
   - USING expression:
     ```sql
     bucket_id = 'report-evidence'
     ```
   - Role: `service_role`

The backend (service key) bypasses RLS anyway, so the second
policy mainly makes intent explicit and covers any non-bypass
path. The first policy is what allows an authenticated user to
upload directly to their own folder; the backend also uploads
via the service role after validating size and MIME type.

## 3. SQL alternative

Instead of the dashboard, run this in the SQL editor after the
bucket exists (or use `insertBucket` via the Storage API):

```sql
-- Create the private bucket (idempotent).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
    'report-evidence',
    'report-evidence',
    false,
    10485760,  -- 10 MB
    array['image/jpeg','image/png','image/gif','image/webp',
          'application/pdf','video/mp4']
)
on conflict (id) do update
    set public = false,
        file_size_limit = 10485760,
        allowed_mime_types = array['image/jpeg','image/png','image/gif','image/webp',
                                   'application/pdf','video/mp4'];

-- Authenticated users may upload only into a folder named
-- after their own user id: {user_id}/...
drop policy if exists "evidence: authenticated upload to own folder" on storage.objects;
create policy "evidence: authenticated upload to own folder"
    on storage.objects
    for insert to authenticated
    with check (
        bucket_id = 'report-evidence'
        and (storage.foldername(name))[1] = auth.uid()::text
    );

-- Service role can read everything in the bucket.
drop policy if exists "evidence: service role read" on storage.objects;
create policy "evidence: service role read"
    on storage.objects
    for select to service_role
    using (bucket_id = 'report-evidence');
```

Re-running the SQL block is safe: the bucket row is upserted and
both policies are dropped before being recreated.

## 4. Path layout

Files are stored as:

```
{user_id}/{report_id}/{timestamp}-{sanitized-filename}
```

e.g. `78a46a6c-2989-45fa-87da-f3bb49e247c9/…report-id…/1735550000-screenshot.png`.

The `storage_path` (full object path) and a signed `storage_url`
are recorded in `public.report_evidence` by the backend.
