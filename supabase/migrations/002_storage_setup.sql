-- ============================================================================
-- Migration 002: Supabase Storage Bucket & Club-Scoped Policies
-- Zero-cost optimization: WebP images cached with 1-year immutable headers
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'campus-media',
  'campus-media',
  true,
  5242880,
  ARRAY['image/webp', 'image/jpeg', 'image/png']
)
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = 5242880,
  allowed_mime_types = ARRAY['image/webp', 'image/jpeg', 'image/png'];

-- Anyone can read public event posters and recap galleries
DROP POLICY IF EXISTS "Public read campus media" ON storage.objects;
CREATE POLICY "Public read campus media"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'campus-media');

-- Authorized admins can upload media into {club_id}/... folders
DROP POLICY IF EXISTS "Authorized admins can upload campus media" ON storage.objects;
CREATE POLICY "Authorized admins can upload campus media"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'campus-media'
    AND EXISTS (
      SELECT 1 FROM public.admin_profiles me
      WHERE me.user_id = auth.uid()
        AND me.is_active = true
        AND (
          me.tier = 1
          OR (me.tier = 2 AND (me.can_add OR me.can_edit))
          OR (
            me.tier = 3
            AND (storage.foldername(name))[1] = me.club_id::text
          )
          OR (
            me.tier = 4
            AND (me.can_add OR me.can_edit)
            AND (storage.foldername(name))[1] = me.club_id::text
          )
        )
    )
  );

DROP POLICY IF EXISTS "Authorized admins can update campus media" ON storage.objects;
CREATE POLICY "Authorized admins can update campus media"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'campus-media'
    AND EXISTS (
      SELECT 1 FROM public.admin_profiles me
      WHERE me.user_id = auth.uid()
        AND me.is_active = true
        AND (
          me.tier = 1
          OR (me.tier = 2 AND me.can_edit)
          OR (me.tier = 3 AND (storage.foldername(name))[1] = me.club_id::text)
          OR (me.tier = 4 AND me.can_edit AND (storage.foldername(name))[1] = me.club_id::text)
        )
    )
  );

DROP POLICY IF EXISTS "Authorized admins can delete campus media" ON storage.objects;
CREATE POLICY "Authorized admins can delete campus media"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'campus-media'
    AND EXISTS (
      SELECT 1 FROM public.admin_profiles me
      WHERE me.user_id = auth.uid()
        AND me.is_active = true
        AND (
          me.tier = 1
          OR (me.tier = 2 AND me.can_delete)
          OR (me.tier = 3 AND (storage.foldername(name))[1] = me.club_id::text)
          OR (me.tier = 4 AND me.can_delete AND (storage.foldername(name))[1] = me.club_id::text)
        )
    )
  );

