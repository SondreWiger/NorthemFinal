-- Stillroom (sd.northem.group): a reference library of film stills with the
-- facts of how each shot was made (camera, lens, focal length, light, framing,
-- colour, location), collections to sort them into, and a hand-off that sends a
-- batch of shots to a Cinderra mood board.
--
-- Anyone with a Northem account can use it. Each film decides who sees it and
-- its stills: everyone signed in, the members of one org, or only the person
-- who added it. Shots, tags and palettes follow their film. Collections have
-- their own visibility. Stills live in the public "shots" bucket under the
-- uploader's id, so Cinderra boards can show them without signing.
-- Safe to run again.

do $$ begin
  create type sd_visibility as enum ('everyone', 'org', 'private');
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------------
-- Films (any moving-picture work: feature, short, ad, music video, series…)
-- ---------------------------------------------------------------------------
create table if not exists sd_films (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null default auth.uid() references auth.users(id) on delete cascade,
  org_id uuid references orgs(id) on delete set null,
  visibility sd_visibility not null default 'everyone',
  title text not null check (length(title) between 1 and 200),
  year int check (year between 1878 and 2100),
  kind text not null default 'feature' check (kind in ('feature', 'short', 'series', 'commercial', 'music_video', 'documentary', 'other')),
  is_own boolean not null default false,          -- a Northem (or the org's) own production
  project_id uuid references projects(id) on delete set null,
  director text,
  cinematographer text,
  production_designer text,
  costume_designer text,
  editor text,
  colourist text,
  gaffer text,
  studio text,
  country text,
  genres text[] not null default '{}',
  aspect_ratio text,
  camera text,                                     -- the main package; shots can override
  lenses text,
  film_stock text,
  synopsis text,
  imdb_id text check (imdb_id is null or imdb_id ~ '^tt[0-9]{5,10}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists sd_films_title on sd_films (lower(title));
create index if not exists sd_films_creator on sd_films (created_by);
drop trigger if exists sd_films_updated on sd_films;
create trigger sd_films_updated before update on sd_films for each row execute function set_updated_at();

-- Tags as text for the search column (array_to_string is only stable, and a
-- generated column needs an immutable expression; text[] → text is safe here).
create or replace function sd_tags_text(p text[]) returns text
language sql immutable parallel safe as $$ select coalesce(array_to_string(p, ' '), '') $$;

-- ---------------------------------------------------------------------------
-- Shots (one still each)
-- ---------------------------------------------------------------------------
create table if not exists sd_shots (
  id uuid primary key default gen_random_uuid(),
  film_id uuid not null references sd_films(id) on delete cascade,
  created_by uuid not null default auth.uid() references auth.users(id) on delete cascade,
  storage_path text not null check (storage_path ~ '^[0-9a-f-]{36}/'),
  width int, height int,
  palette text[] not null default '{}',             -- hex, most present first
  hue text check (hue in ('red', 'orange', 'yellow', 'green', 'teal', 'blue', 'purple', 'pink', 'neutral', 'mono')),
  timecode text,
  scene text,
  description text,
  how text,                                        -- how it was done: rigs, tricks, setups
  tags text[] not null default '{}',
  -- camera
  camera text, lens text, lens_type text check (lens_type in ('spherical', 'anamorphic', 'vintage', 'zoom', 'macro', 'probe', 'tilt_shift')),
  focal_mm numeric(6,1) check (focal_mm > 0 and focal_mm < 3000),
  aperture text, shutter text, iso int, fps numeric(6,2), filters text, film_stock text,
  aspect_ratio text,
  -- framing
  frame_size text check (frame_size in ('ecu', 'cu', 'mcu', 'ms', 'mws', 'ws', 'ews')),
  shot_type text check (shot_type in ('single', 'two_shot', 'group', 'ots', 'pov', 'insert', 'establishing', 'reaction', 'clean')),
  angle text check (angle in ('eye', 'high', 'low', 'overhead', 'ground', 'dutch', 'aerial')),
  composition text check (composition in ('centre', 'symmetrical', 'left', 'right', 'thirds', 'short_side', 'frame_in_frame', 'deep_focus', 'negative_space')),
  movement text check (movement in ('static', 'pan', 'tilt', 'push', 'pull', 'track', 'handheld', 'steadicam', 'gimbal', 'crane', 'drone', 'zoom', 'whip')),
  people int check (people between 0 and 1000),
  -- light and colour
  light_quality text check (light_quality in ('hard', 'soft', 'mixed')),
  light_key text check (light_key in ('high_key', 'low_key', 'silhouette', 'chiaroscuro', 'flat')),
  light_direction text check (light_direction in ('front', 'side', 'back', 'top', 'under', 'edge')),
  light_source text check (light_source in ('daylight', 'tungsten', 'fluorescent', 'led', 'practical', 'fire', 'moonlight', 'mixed')),
  colour_tone text check (colour_tone in ('warm', 'cool', 'mixed', 'saturated', 'desaturated', 'bw', 'neon')),
  lighting_notes text,
  -- place and time
  int_ext text check (int_ext in ('int', 'ext', 'int_ext')),
  time_of_day text check (time_of_day in ('dawn', 'day', 'golden', 'dusk', 'blue', 'night')),
  location_type text,
  location text,
  sort int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  search tsvector generated always as (
    to_tsvector('simple',
      coalesce(scene, '') || ' ' || coalesce(description, '') || ' ' || coalesce(how, '') || ' ' ||
      coalesce(camera, '') || ' ' || coalesce(lens, '') || ' ' || coalesce(film_stock, '') || ' ' ||
      coalesce(location, '') || ' ' || coalesce(location_type, '') || ' ' || coalesce(lighting_notes, '') || ' ' ||
      coalesce(filters, '') || ' ' || sd_tags_text(tags))
  ) stored
);
create index if not exists sd_shots_film on sd_shots (film_id, sort);
create index if not exists sd_shots_search on sd_shots using gin (search);
create index if not exists sd_shots_tags on sd_shots using gin (tags);
create index if not exists sd_shots_created on sd_shots (created_at desc);
drop trigger if exists sd_shots_updated on sd_shots;
create trigger sd_shots_updated before update on sd_shots for each row execute function set_updated_at();

-- ---------------------------------------------------------------------------
-- Collections (folders of shots)
-- ---------------------------------------------------------------------------
create table if not exists sd_collections (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  org_id uuid references orgs(id) on delete set null,
  visibility sd_visibility not null default 'private',
  name text not null check (length(name) between 1 and 120),
  description text,
  cinderra_board_id uuid,                           -- the board it was last sent to
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists sd_collections_owner on sd_collections (owner_id);
drop trigger if exists sd_collections_updated on sd_collections;
create trigger sd_collections_updated before update on sd_collections for each row execute function set_updated_at();

create table if not exists sd_collection_shots (
  collection_id uuid not null references sd_collections(id) on delete cascade,
  shot_id uuid not null references sd_shots(id) on delete cascade,
  note text,
  added_by uuid default auth.uid() references auth.users(id) on delete set null,
  added_at timestamptz not null default now(),
  primary key (collection_id, shot_id)
);
create index if not exists sd_collection_shots_shot on sd_collection_shots (shot_id);

-- What was sent to Cinderra, so a second send can add to the same board.
create table if not exists sd_exports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  collection_id uuid references sd_collections(id) on delete set null,
  board_id uuid not null,
  title text not null,
  shots int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists sd_exports_user on sd_exports (user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Access
-- ---------------------------------------------------------------------------
create or replace function sd_can_see(p_vis sd_visibility, p_owner uuid, p_org uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and (
    p_owner = auth.uid()
    or p_vis = 'everyone'
    or (p_vis = 'org' and p_org is not null and my_org_role(p_org) is not null)
  );
$$;

-- The person who added it, or an admin of the org it belongs to.
create or replace function sd_can_edit_film(p_film uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from sd_films f where f.id = p_film and (
      f.created_by = auth.uid() or (f.org_id is not null and org_role_at_least(f.org_id, 'admin'))));
$$;

create or replace function sd_can_see_film(p_film uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from sd_films f where f.id = p_film and sd_can_see(f.visibility, f.created_by, f.org_id));
$$;

create or replace function sd_can_see_collection(p_col uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from sd_collections c where c.id = p_col and sd_can_see(c.visibility, c.owner_id, c.org_id));
$$;

create or replace function sd_owns_collection(p_col uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from sd_collections c where c.id = p_col and c.owner_id = auth.uid());
$$;

revoke all on function sd_can_see(sd_visibility, uuid, uuid), sd_can_edit_film(uuid), sd_can_see_film(uuid),
  sd_can_see_collection(uuid), sd_owns_collection(uuid) from public;
grant execute on function sd_can_see(sd_visibility, uuid, uuid), sd_can_edit_film(uuid), sd_can_see_film(uuid),
  sd_can_see_collection(uuid), sd_owns_collection(uuid) to authenticated;

-- An org on a film or collection must be one the writer belongs to, and the
-- writer can't hand a row to someone else.
create or replace function sd_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return new; end if;   -- service role / migrations
  if new.org_id is not null and my_org_role(new.org_id) is null then
    raise exception 'not a member of that org';
  end if;
  if new.visibility = 'org' and new.org_id is null then
    raise exception 'pick an org for org-only visibility';
  end if;
  -- (plpgsql resolves every field in an expression, so test the table first)
  if tg_op = 'UPDATE' then
    if tg_table_name = 'sd_films' then
      if new.created_by <> old.created_by then raise exception 'owner is fixed'; end if;
    else
      if new.owner_id <> old.owner_id then raise exception 'owner is fixed'; end if;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists sd_films_guard on sd_films;
create trigger sd_films_guard before insert or update on sd_films for each row execute function sd_guard();
drop trigger if exists sd_collections_guard on sd_collections;
create trigger sd_collections_guard before insert or update on sd_collections for each row execute function sd_guard();

-- A still's file must be the uploader's own, and a shot can't move to a film
-- its editor can't edit.
create or replace function sd_shots_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return new; end if;
  if tg_op = 'INSERT' and split_part(new.storage_path, '/', 1) <> auth.uid()::text then
    raise exception 'upload the still first';
  end if;
  if tg_op = 'UPDATE' and new.storage_path <> old.storage_path and split_part(new.storage_path, '/', 1) <> auth.uid()::text then
    raise exception 'upload the still first';
  end if;
  if tg_op = 'UPDATE' and new.film_id <> old.film_id and not sd_can_edit_film(new.film_id) then
    raise exception 'not your film';
  end if;
  return new;
end $$;
drop trigger if exists sd_shots_guard on sd_shots;
create trigger sd_shots_guard before insert or update on sd_shots for each row execute function sd_shots_guard();

alter table sd_films enable row level security;
alter table sd_shots enable row level security;
alter table sd_collections enable row level security;
alter table sd_collection_shots enable row level security;
alter table sd_exports enable row level security;

drop policy if exists "sd films read" on sd_films;
create policy "sd films read" on sd_films for select to authenticated using (sd_can_see(visibility, created_by, org_id));
drop policy if exists "sd films add" on sd_films;
create policy "sd films add" on sd_films for insert to authenticated with check (created_by = auth.uid());
drop policy if exists "sd films edit" on sd_films;
create policy "sd films edit" on sd_films for update to authenticated using (sd_can_edit_film(id)) with check (sd_can_edit_film(id));
drop policy if exists "sd films delete" on sd_films;
create policy "sd films delete" on sd_films for delete to authenticated using (sd_can_edit_film(id));

-- Anyone who can see a film may add stills to it ("add others' films" means
-- adding to them too); only the film's editors or the shot's adder change one.
drop policy if exists "sd shots read" on sd_shots;
create policy "sd shots read" on sd_shots for select to authenticated using (sd_can_see_film(film_id));
drop policy if exists "sd shots add" on sd_shots;
create policy "sd shots add" on sd_shots for insert to authenticated
  with check (created_by = auth.uid() and sd_can_see_film(film_id));
drop policy if exists "sd shots edit" on sd_shots;
create policy "sd shots edit" on sd_shots for update to authenticated
  using (created_by = auth.uid() or sd_can_edit_film(film_id))
  with check (created_by = auth.uid() or sd_can_edit_film(film_id));
drop policy if exists "sd shots delete" on sd_shots;
create policy "sd shots delete" on sd_shots for delete to authenticated
  using (created_by = auth.uid() or sd_can_edit_film(film_id));

drop policy if exists "sd collections read" on sd_collections;
create policy "sd collections read" on sd_collections for select to authenticated using (sd_can_see(visibility, owner_id, org_id));
drop policy if exists "sd collections own" on sd_collections;
create policy "sd collections own" on sd_collections for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

drop policy if exists "sd collection shots read" on sd_collection_shots;
create policy "sd collection shots read" on sd_collection_shots for select to authenticated
  using (sd_can_see_collection(collection_id) and sd_can_see_film((select film_id from sd_shots s where s.id = shot_id)));
drop policy if exists "sd collection shots add" on sd_collection_shots;
create policy "sd collection shots add" on sd_collection_shots for insert to authenticated
  with check (sd_owns_collection(collection_id) and sd_can_see_film((select film_id from sd_shots s where s.id = shot_id)));
drop policy if exists "sd collection shots edit" on sd_collection_shots;
create policy "sd collection shots edit" on sd_collection_shots for update to authenticated
  using (sd_owns_collection(collection_id)) with check (sd_owns_collection(collection_id));
drop policy if exists "sd collection shots remove" on sd_collection_shots;
create policy "sd collection shots remove" on sd_collection_shots for delete to authenticated
  using (sd_owns_collection(collection_id));

drop policy if exists "sd exports own" on sd_exports;
create policy "sd exports own" on sd_exports for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

grant select, insert, update, delete on sd_films, sd_shots, sd_collections, sd_collection_shots, sd_exports to authenticated;

-- Counts for the filter rail: how many visible shots carry each value.
create or replace function sd_facets() returns jsonb
language sql stable security invoker set search_path = public as $$
  with s as (select * from sd_shots)
  select jsonb_build_object(
    'camera', (select coalesce(jsonb_agg(jsonb_build_array(v, n) order by n desc, v), '[]') from (select camera v, count(*) n from s where camera is not null and camera <> '' group by 1 order by 2 desc limit 40) x),
    'lens', (select coalesce(jsonb_agg(jsonb_build_array(v, n) order by n desc, v), '[]') from (select lens v, count(*) n from s where lens is not null and lens <> '' group by 1 order by 2 desc limit 40) x),
    'film_stock', (select coalesce(jsonb_agg(jsonb_build_array(v, n) order by n desc, v), '[]') from (select film_stock v, count(*) n from s where film_stock is not null and film_stock <> '' group by 1 order by 2 desc limit 30) x),
    'aspect_ratio', (select coalesce(jsonb_agg(jsonb_build_array(v, n) order by n desc, v), '[]') from (select aspect_ratio v, count(*) n from s where aspect_ratio is not null and aspect_ratio <> '' group by 1 order by 2 desc limit 20) x),
    'tags', (select coalesce(jsonb_agg(jsonb_build_array(v, n) order by n desc, v), '[]') from (select t v, count(*) n from s, unnest(s.tags) t group by 1 order by 2 desc limit 60) x),
    'total', (select count(*) from s)
  );
$$;
grant execute on function sd_facets() to authenticated;

-- ---------------------------------------------------------------------------
-- Storage: stills/<uploader id>/<file>. Public read so a Cinderra board (a
-- different site and database) can show them; paths are random, and the
-- library itself is only listed to people signed in.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public) values ('shots', 'shots', true)
on conflict (id) do update set public = true;

drop policy if exists "shots upload" on storage.objects;
create policy "shots upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'shots' and public.storage_first_uuid(name) = auth.uid());
drop policy if exists "shots update" on storage.objects;
create policy "shots update" on storage.objects for update to authenticated
  using (bucket_id = 'shots' and public.storage_first_uuid(name) = auth.uid());
drop policy if exists "shots delete" on storage.objects;
create policy "shots delete" on storage.objects for delete to authenticated
  using (bucket_id = 'shots' and public.storage_first_uuid(name) = auth.uid());
