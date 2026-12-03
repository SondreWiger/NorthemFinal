-- Uploading a profile photo failed with "new row violates row-level security policy".
-- Supabase Storage writes the object row and reads it back in the same statement
-- (and an upsert also checks the update and read policies). The avatars bucket had
-- insert/update/delete policies but no select policy, so the read-back was refused
-- even though the path (<user_id>/...) was right. The bucket is public, so its files
-- are readable by URL anyway; the policy only has to let the owner see their own rows.

drop policy if exists "avatar read" on storage.objects;
create policy "avatar read" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and public.storage_first_uuid(name) = auth.uid());

drop policy if exists "avatar update" on storage.objects;
create policy "avatar update" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and public.storage_first_uuid(name) = auth.uid())
  with check (bucket_id = 'avatars' and public.storage_first_uuid(name) = auth.uid());
