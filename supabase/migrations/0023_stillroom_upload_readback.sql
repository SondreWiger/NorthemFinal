-- Stillroom uploads failed with "new row violates row-level security policy".
--
-- Storage inserts the object and reads the new row back (and an upsert also
-- checks it as a read), so the uploader needs a read policy that passes on the
-- new row. 0016 gave that through objects.owner, but that only helps when 0016
-- was run and Storage fills in owner (newer Storage versions key the uploader
-- on owner_id). The shots bucket is public anyway, so let people read their
-- own folder by path, which holds whatever Storage puts in owner.

drop policy if exists "shots read own" on storage.objects;
create policy "shots read own" on storage.objects for select to authenticated
  using (bucket_id = 'shots' and public.storage_first_uuid(name) = auth.uid());

-- Same read-back for every other bucket, in case 0016 was skipped.
drop policy if exists "uploader reads own" on storage.objects;
create policy "uploader reads own" on storage.objects for select to authenticated
  using (owner = auth.uid());
