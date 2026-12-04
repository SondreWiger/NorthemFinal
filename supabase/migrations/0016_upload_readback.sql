-- Same read-back problem as 0015, for every bucket: Storage inserts the object and
-- reads it back, so the uploader needs a read policy that passes on the new row.
-- public-media had none at all, and project-files only lets you read a file once a
-- documents row points at it, which is written after the upload. Uploading project
-- photos or files therefore failed with "violates row-level security policy".
-- Storage stamps every object with the uploader in owner, so let them read their own.

drop policy if exists "uploader reads own" on storage.objects;
create policy "uploader reads own" on storage.objects for select to authenticated
  using (owner = auth.uid());
