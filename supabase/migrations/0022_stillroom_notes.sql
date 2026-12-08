-- Stillroom, round three: notes and marks on stills, small thumbnails and
-- duplicate checks for uploads, share links for collections, and public
-- (signed-out, indexable) film pages. Safe to run again; run after 0021.

-- ---------------------------------------------------------------------------
-- Uploads: a 640 px thumbnail next to every still, and the file's hash
-- ---------------------------------------------------------------------------
alter table sd_shots add column if not exists thumb_path text check (thumb_path is null or thumb_path ~ '^[0-9a-f-]{36}/');
alter table sd_shots add column if not exists file_hash text check (file_hash is null or file_hash ~ '^[0-9a-f]{40}$');
create index if not exists sd_shots_hash on sd_shots (film_id, file_hash) where file_hash is not null;

-- The thumbnail lives in the uploader's own folder, like the still itself.
create or replace function sd_shots_thumb_owner() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or new.thumb_path is null then return new; end if;
  if (tg_op = 'INSERT' or new.thumb_path is distinct from old.thumb_path)
     and split_part(new.thumb_path, '/', 1) <> auth.uid()::text then
    raise exception 'thumbnail must be in your own folder';
  end if;
  return new;
end $$;
drop trigger if exists sd_shots_thumb_owner on sd_shots;
create trigger sd_shots_thumb_owner before insert or update on sd_shots for each row execute function sd_shots_thumb_owner();

-- Which of these files does this film already have? (Only counts stills you may see.)
create or replace function sd_known_hashes(p_film uuid, p_hashes text[]) returns text[]
language sql stable security invoker set search_path = public as $$
  select coalesce(array_agg(distinct file_hash), '{}') from sd_shots
  where film_id = p_film and file_hash = any(p_hashes[1:500]);
$$;
grant execute on function sd_known_hashes(uuid, text[]) to authenticated;

-- ---------------------------------------------------------------------------
-- Notes and marks on stills
-- ---------------------------------------------------------------------------
-- A note belongs to one still. It may point at a spot or a box on the picture
-- (x, y, w, h as fractions of the frame). Private notes are for the author
-- only; shared notes are seen by everyone who can see the still.
create table if not exists sd_notes (
  id uuid primary key default gen_random_uuid(),
  shot_id uuid not null references sd_shots(id) on delete cascade,
  author_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  body text not null check (length(btrim(body)) between 1 and 2000),
  shared boolean not null default false,
  x real check (x between 0 and 1),
  y real check (y between 0 and 1),
  w real check (w between 0 and 1),
  h real check (h between 0 and 1),
  colour text check (colour is null or colour ~ '^#[0-9a-fA-F]{6}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((x is null) = (y is null)),
  check ((w is null) = (h is null)),
  check (w is null or x is not null)
);
create index if not exists sd_notes_shot on sd_notes (shot_id, created_at);
create index if not exists sd_notes_author on sd_notes (author_id, created_at desc);
drop trigger if exists sd_notes_updated on sd_notes;
create trigger sd_notes_updated before update on sd_notes for each row execute function set_updated_at();

create or replace function sd_can_see_shot(p_shot uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from sd_shots s where s.id = p_shot and (
      s.created_by = auth.uid() or sd_is_moderator() or (s.review_status = 'approved' and sd_can_see_film(s.film_id))));
$$;
revoke all on function sd_can_see_shot(uuid) from public;
grant execute on function sd_can_see_shot(uuid) to authenticated;

alter table sd_notes enable row level security;
drop policy if exists "sd notes read" on sd_notes;
create policy "sd notes read" on sd_notes for select to authenticated
  using (author_id = auth.uid() or (shared and sd_can_see_shot(shot_id)) or sd_is_moderator());
drop policy if exists "sd notes add" on sd_notes;
create policy "sd notes add" on sd_notes for insert to authenticated
  with check (author_id = auth.uid() and sd_can_see_shot(shot_id));
drop policy if exists "sd notes edit" on sd_notes;
create policy "sd notes edit" on sd_notes for update to authenticated
  using (author_id = auth.uid()) with check (author_id = auth.uid());
-- Moderators can take down shared notes that break the guidelines.
drop policy if exists "sd notes remove" on sd_notes;
create policy "sd notes remove" on sd_notes for delete to authenticated
  using (author_id = auth.uid() or sd_is_moderator());
grant select, insert, update, delete on sd_notes to authenticated;

create or replace function sd_notes_guard() returns trigger
language plpgsql set search_path = public as $$
begin
  if tg_op = 'UPDATE' and (new.shot_id <> old.shot_id or new.author_id <> old.author_id) then
    raise exception 'a note stays on its still';
  end if;
  return new;
end $$;
drop trigger if exists sd_notes_guard on sd_notes;
create trigger sd_notes_guard before update on sd_notes for each row execute function sd_notes_guard();

-- ---------------------------------------------------------------------------
-- Share links for collections
-- ---------------------------------------------------------------------------
-- Anyone with the link sees the collection's stills that are public anyway,
-- plus the owner's own and their company's, because the owner chose to share
-- them. Turning the link off (share_token = null) ends it at once.
alter table sd_collections add column if not exists share_token text unique check (share_token is null or share_token ~ '^[A-Za-z0-9_-]{16,64}$');

create or replace function sd_shared_collection(p_token text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare c sd_collections%rowtype; v_owner text; v_shots jsonb;
begin
  if p_token is null or p_token !~ '^[A-Za-z0-9_-]{16,64}$' then return null; end if;
  select * into c from sd_collections where share_token = p_token;
  if c.id is null then return null; end if;
  select coalesce(nullif(display_name, ''), 'Someone') into v_owner from profiles where id = c.owner_id;
  select coalesce(jsonb_agg(row order by added_at desc), '[]') into v_shots from (
    select s.id, s.storage_path, s.thumb_path, s.width, s.height, s.palette, s.scene, s.focal_mm, s.aperture, s.frame_size,
           s.camera, s.lens, s.aspect_ratio, s.timecode, cs.note, cs.added_at,
           jsonb_build_object('id', f.id, 'title', f.title, 'year', f.year, 'director', f.director, 'cinematographer', f.cinematographer) as film
    from sd_collection_shots cs
    join sd_shots s on s.id = cs.shot_id
    join sd_films f on f.id = s.film_id
    where cs.collection_id = c.id and s.review_status = 'approved' and (
      (f.visibility = 'everyone' and f.review_status = 'approved')
      or f.created_by = c.owner_id
      or (f.visibility = 'org' and f.org_id is not null and exists (select 1 from org_members m where m.org_id = f.org_id and m.user_id = c.owner_id)))
    limit 500
  ) row;
  return jsonb_build_object('id', c.id, 'name', c.name, 'description', c.description, 'owner', v_owner, 'updated_at', c.updated_at, 'shots', v_shots);
end $$;
revoke all on function sd_shared_collection(text) from public;
grant execute on function sd_shared_collection(text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Public film pages (signed out, for search engines and links)
-- ---------------------------------------------------------------------------
-- Only films that are public and approved, with a handful of approved stills;
-- the full library still needs an account.
create or replace function sd_public_films() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x order by x->>'title'), '[]') from (
    select jsonb_build_object('id', f.id, 'title', f.title, 'year', f.year, 'director', f.director, 'cinematographer', f.cinematographer,
      'kind', f.kind, 'updated_at', greatest(f.created_at, max(s.created_at)), 'shots', count(s.id),
      'cover', (array_agg(coalesce(s.thumb_path, s.storage_path) order by s.sort, s.created_at))[1]) as x
    from sd_films f join sd_shots s on s.film_id = f.id and s.review_status = 'approved'
    where f.visibility = 'everyone' and f.review_status = 'approved'
    group by f.id
    limit 5000
  ) t;
$$;

create or replace function sd_public_film(p_id uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'film', to_jsonb(f) - 'created_by' - 'org_id' - 'review_note' - 'reviewed_by',
    'shots', (select coalesce(jsonb_agg(s order by s.sort, s.created_at), '[]') from (
      select id, storage_path, thumb_path, width, height, palette, hue, scene, description, focal_mm, aperture, frame_size, shot_type,
             light_key, int_ext, time_of_day, camera, lens, film_stock, aspect_ratio, tags, sort, created_at
      from sd_shots where film_id = f.id and review_status = 'approved' order by sort, created_at limit 12) s),
    'total', (select count(*) from sd_shots where film_id = f.id and review_status = 'approved'))
  from sd_films f where f.id = p_id and f.visibility = 'everyone' and f.review_status = 'approved';
$$;

create or replace function sd_public_stats() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'films', (select count(*) from sd_films where visibility = 'everyone' and review_status = 'approved'),
    'stills', (select count(*) from sd_shots s join sd_films f on f.id = s.film_id
               where s.review_status = 'approved' and f.visibility = 'everyone' and f.review_status = 'approved'),
    'people', (select count(distinct submitted_by) from sd_packs where status = 'approved'));
$$;
revoke all on function sd_public_films(), sd_public_film(uuid), sd_public_stats() from public;
grant execute on function sd_public_films(), sd_public_film(uuid), sd_public_stats() to anon, authenticated;
