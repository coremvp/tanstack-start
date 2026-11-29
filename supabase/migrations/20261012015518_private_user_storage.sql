-- Storage owns object metadata and bytes; this migration never deletes objects.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('user-files', 'user-files', false, 4194304,
  ARRAY['application/pdf', 'image/png', 'image/jpeg'])
ON CONFLICT (id) DO NOTHING;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM storage.buckets
    WHERE id = 'user-files' AND name = 'user-files'
      AND public = false AND file_size_limit = 4194304
      AND allowed_mime_types @> ARRAY['application/pdf', 'image/png', 'image/jpeg']::text[]
      AND allowed_mime_types <@ ARRAY['application/pdf', 'image/png', 'image/jpeg']::text[]
  ) THEN
    RAISE EXCEPTION 'user-files has incompatible settings; review the existing bucket before applying this migration';
  END IF;
END $$;

-- Safe rerun affects only the five policies owned by this bucket.
DROP POLICY IF EXISTS user_files_owner_guard ON storage.objects;
DROP POLICY IF EXISTS user_files_insert ON storage.objects;
DROP POLICY IF EXISTS user_files_select ON storage.objects;
DROP POLICY IF EXISTS user_files_delete ON storage.objects;
DROP POLICY IF EXISTS user_files_avatar_update ON storage.objects;

-- Restrictive policies AND with permissive policies, including other Storage uses.
CREATE POLICY user_files_owner_guard ON storage.objects AS RESTRICTIVE
FOR ALL TO PUBLIC
USING (
  bucket_id <> 'user-files' OR (
    (SELECT auth.uid())::text = owner_id
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
    AND coalesce((SELECT auth.jwt())->>'is_anonymous', 'true') = 'false'
  )
)
WITH CHECK (
  bucket_id <> 'user-files' OR (
    (SELECT auth.uid())::text = owner_id
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
    AND coalesce((SELECT auth.jwt())->>'is_anonymous', 'true') = 'false'
  )
);

CREATE POLICY user_files_insert ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'user-files'
  AND (name = (SELECT auth.uid())::text || '/avatar'
    OR name ~ ('^' || (SELECT auth.uid())::text || '/files/[0-9a-f-]{36}--[a-zA-Z0-9_-][a-zA-Z0-9._-]{0,99}$'))
  AND (name <> (SELECT auth.uid())::text || '/avatar'
    OR metadata->>'mimetype' IN ('image/png', 'image/jpeg'))
);

CREATE POLICY user_files_select ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'user-files');

CREATE POLICY user_files_delete ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'user-files');

CREATE POLICY user_files_avatar_update ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'user-files' AND name = (SELECT auth.uid())::text || '/avatar')
WITH CHECK (
  bucket_id = 'user-files' AND name = (SELECT auth.uid())::text || '/avatar'
  AND metadata->>'mimetype' IN ('image/png', 'image/jpeg')
);
