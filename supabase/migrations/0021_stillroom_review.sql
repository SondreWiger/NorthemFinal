-- Stillroom as a public tool: anyone with a Northem account can add films and
-- stills. Stills arrive in packs (one upload = one pack, for one film). Packs
-- and films meant for everyone wait in a review queue until a Northem admin
-- (admin or owner of the "northem" org) approves them. Until then only the
-- person who sent them and the moderators can see them. Private and
-- company-only films skip review. Safe to run again; run after 0020.

do $$ begin
  create type sd_review as enum ('pending', 'approved', 'rejected');
exception when duplicate_object then null; end $$;

create or replace function sd_is_moderator() returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and coalesce(org_role_at_least((select id from orgs where slug = 'northem'), 'admin'), false);
$$;
revoke all on function sd_is_moderator() from public;
grant execute on function sd_is_moderator() to authenticated;

alter table sd_films add column if not exists review_status sd_review not null default 'approved';
alter table sd_films add column if not exists review_note text;
alter table sd_films add column if not exists reviewed_by uuid references auth.users(id) on delete set null;
alter table sd_films add column if not exists reviewed_at timestamptz;
alter table sd_films alter column visibility set default 'everyone';

create table if not exists sd_packs (
  id uuid primary key default gen_random_uuid(),
  film_id uuid not null references sd_films(id) on delete cascade,
  submitted_by uuid not null default auth.uid() references auth.users(id) on delete cascade,
  status sd_review not null default 'pending',
  note text check (length(note) <= 2000),          -- from the submitter: where the stills come from
  review_note text check (length(review_note) <= 2000),
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists sd_packs_queue on sd_packs (status, created_at);
create index if not exists sd_packs_mine on sd_packs (submitted_by, created_at desc);
drop trigger if exists sd_packs_updated on sd_packs;
create trigger sd_packs_updated before update on sd_packs for each row execute function set_updated_at();

alter table sd_shots add column if not exists pack_id uuid references sd_packs(id) on delete set null;
alter table sd_shots add column if not exists review_status sd_review not null default 'approved';
create index if not exists sd_shots_pack on sd_shots (pack_id);
create index if not exists sd_shots_review on sd_shots (review_status) where review_status <> 'approved';

-- Fix from 0020: editing your own film failed ("record new has no field owner_id").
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

-- ---------------------------------------------------------------------------
-- Who sees what, now with review
-- ---------------------------------------------------------------------------
create or replace function sd_film_visible(p_vis sd_visibility, p_owner uuid, p_org uuid, p_review sd_review) returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and (
    p_owner = auth.uid()
    or sd_is_moderator()
    or (p_vis = 'everyone' and p_review = 'approved')
    or (p_vis = 'org' and p_org is not null and my_org_role(p_org) is not null)
  );
$$;
revoke all on function sd_film_visible(sd_visibility, uuid, uuid, sd_review) from public;
grant execute on function sd_film_visible(sd_visibility, uuid, uuid, sd_review) to authenticated;

create or replace function sd_can_see_film(p_film uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from sd_films f where f.id = p_film and sd_film_visible(f.visibility, f.created_by, f.org_id, f.review_status));
$$;

drop policy if exists "sd films read" on sd_films;
create policy "sd films read" on sd_films for select to authenticated
  using (sd_film_visible(visibility, created_by, org_id, review_status));

drop policy if exists "sd shots read" on sd_shots;
create policy "sd shots read" on sd_shots for select to authenticated
  using (created_by = auth.uid() or sd_is_moderator() or (review_status = 'approved' and sd_can_see_film(film_id)));

-- Moderators may also tidy up any film or still.
create or replace function sd_can_edit_film(p_film uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select sd_is_moderator() or exists (
    select 1 from sd_films f where f.id = p_film and (
      f.created_by = auth.uid() or (f.org_id is not null and org_role_at_least(f.org_id, 'admin'))));
$$;

alter table sd_packs enable row level security;
drop policy if exists "sd packs read" on sd_packs;
create policy "sd packs read" on sd_packs for select to authenticated
  using (submitted_by = auth.uid() or sd_is_moderator());
drop policy if exists "sd packs add" on sd_packs;
create policy "sd packs add" on sd_packs for insert to authenticated
  with check (submitted_by = auth.uid() and sd_can_see_film(film_id));
-- A submitter may withdraw a pack that is still waiting.
drop policy if exists "sd packs withdraw" on sd_packs;
create policy "sd packs withdraw" on sd_packs for delete to authenticated
  using ((submitted_by = auth.uid() and status = 'pending') or sd_is_moderator());
grant select, insert, delete on sd_packs to authenticated;

-- ---------------------------------------------------------------------------
-- Review status is set by the database, never by the submitter
-- ---------------------------------------------------------------------------
create or replace function sd_films_review() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or sd_is_moderator() then return new; end if;
  if tg_op = 'INSERT' then
    new.review_status := case when new.visibility = 'everyone' then 'pending' else 'approved' end;
    new.review_note := null; new.reviewed_by := null; new.reviewed_at := null;
  else
    new.review_status := old.review_status; new.review_note := old.review_note;
    new.reviewed_by := old.reviewed_by; new.reviewed_at := old.reviewed_at;
    -- Going public (again) means going through review.
    if new.visibility = 'everyone' and (old.visibility <> 'everyone' or old.review_status = 'rejected') then
      new.review_status := 'pending'; new.review_note := null;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists sd_films_review on sd_films;
create trigger sd_films_review before insert or update on sd_films for each row execute function sd_films_review();

create or replace function sd_packs_review() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_vis sd_visibility;
begin
  if auth.uid() is null or current_setting('sd.internal', true) = 'on' then return new; end if;
  select visibility into v_vis from sd_films where id = new.film_id;
  new.status := case when v_vis = 'everyone' and not sd_is_moderator() then 'pending' else 'approved' end;
  new.review_note := null; new.reviewed_by := null; new.reviewed_at := null;
  return new;
end $$;
drop trigger if exists sd_packs_review on sd_packs;
create trigger sd_packs_review before insert on sd_packs for each row execute function sd_packs_review();

create or replace function sd_shots_review() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_vis sd_visibility; v_pack sd_packs%rowtype;
begin
  if auth.uid() is null or sd_is_moderator() or current_setting('sd.internal', true) = 'on' then return new; end if;
  if tg_op = 'UPDATE' then
    new.review_status := old.review_status;
    new.pack_id := old.pack_id;
    return new;
  end if;
  select visibility into v_vis from sd_films where id = new.film_id;
  if new.pack_id is not null then
    select * into v_pack from sd_packs where id = new.pack_id;
    if v_pack.id is null or v_pack.submitted_by <> auth.uid() or v_pack.film_id <> new.film_id then
      raise exception 'not your pack';
    end if;
  end if;
  if v_vis = 'everyone' then
    if new.pack_id is null then raise exception 'stills for a public film go in a pack'; end if;
    new.review_status := v_pack.status;
  else
    new.review_status := 'approved';
  end if;
  return new;
end $$;
drop trigger if exists sd_shots_review on sd_shots;
create trigger sd_shots_review before insert or update on sd_shots for each row execute function sd_shots_review();

-- When a private or company film goes public, its stills go into one pack for review.
create or replace function sd_films_going_public() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_pack uuid;
begin
  if new.visibility = 'everyone' and new.review_status = 'pending'
     and (tg_op = 'UPDATE' and old.visibility <> 'everyone')
     and exists (select 1 from sd_shots where film_id = new.id and review_status = 'approved') then
    perform set_config('sd.internal', 'on', true);
    insert into sd_packs (film_id, submitted_by, status, note)
      values (new.id, new.created_by, 'pending', 'Stills already in the film when it was made public.')
      returning id into v_pack;
    update sd_shots set pack_id = v_pack, review_status = 'pending' where film_id = new.id and review_status = 'approved';
    perform set_config('sd.internal', 'off', true);
  end if;
  return new;
end $$;
drop trigger if exists sd_films_going_public on sd_films;
create trigger sd_films_going_public after update on sd_films for each row execute function sd_films_going_public();

-- ---------------------------------------------------------------------------
-- The review actions (moderators only)
-- ---------------------------------------------------------------------------
create or replace function sd_review_pack(p_pack uuid, p_approve boolean, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
declare v_film uuid; v_status sd_review := case when p_approve then 'approved' else 'rejected' end;
begin
  if not sd_is_moderator() then raise exception 'moderators only'; end if;
  if not p_approve and coalesce(trim(p_note), '') = '' then raise exception 'say why it was rejected'; end if;
  update sd_packs set status = v_status, review_note = nullif(trim(p_note), ''), reviewed_by = auth.uid(), reviewed_at = now()
    where id = p_pack returning film_id into v_film;
  if v_film is null then raise exception 'no such pack'; end if;
  update sd_shots set review_status = v_status where pack_id = p_pack;
  -- Approving the first pack of a new public film approves the film too.
  if p_approve then
    update sd_films set review_status = 'approved', reviewed_by = auth.uid(), reviewed_at = now()
      where id = v_film and review_status = 'pending';
  end if;
end $$;

create or replace function sd_review_film(p_film uuid, p_approve boolean, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not sd_is_moderator() then raise exception 'moderators only'; end if;
  if not p_approve and coalesce(trim(p_note), '') = '' then raise exception 'say why it was rejected'; end if;
  update sd_films set review_status = case when p_approve then 'approved'::sd_review else 'rejected'::sd_review end,
    review_note = nullif(trim(p_note), ''), reviewed_by = auth.uid(), reviewed_at = now()
    where id = p_film;
  if not p_approve then
    -- A rejected film takes its waiting packs with it.
    update sd_packs set status = 'rejected', review_note = nullif(trim(p_note), ''), reviewed_by = auth.uid(), reviewed_at = now()
      where film_id = p_film and status = 'pending';
    update sd_shots set review_status = 'rejected' where film_id = p_film and review_status = 'pending';
  end if;
end $$;

revoke all on function sd_review_pack(uuid, boolean, text), sd_review_film(uuid, boolean, text) from public;
grant execute on function sd_review_pack(uuid, boolean, text), sd_review_film(uuid, boolean, text) to authenticated;

-- The facet counts only count what everyone can see, plus your own.
create or replace function sd_facets() returns jsonb
language sql stable security invoker set search_path = public as $$
  with s as (select * from sd_shots where review_status = 'approved' or created_by = auth.uid())
  select jsonb_build_object(
    'camera', (select coalesce(jsonb_agg(jsonb_build_array(v, n) order by n desc, v), '[]') from (select camera v, count(*) n from s where camera is not null and camera <> '' group by 1 order by 2 desc limit 40) x),
    'lens', (select coalesce(jsonb_agg(jsonb_build_array(v, n) order by n desc, v), '[]') from (select lens v, count(*) n from s where lens is not null and lens <> '' group by 1 order by 2 desc limit 40) x),
    'film_stock', (select coalesce(jsonb_agg(jsonb_build_array(v, n) order by n desc, v), '[]') from (select film_stock v, count(*) n from s where film_stock is not null and film_stock <> '' group by 1 order by 2 desc limit 30) x),
    'aspect_ratio', (select coalesce(jsonb_agg(jsonb_build_array(v, n) order by n desc, v), '[]') from (select aspect_ratio v, count(*) n from s where aspect_ratio is not null and aspect_ratio <> '' group by 1 order by 2 desc limit 20) x),
    'tags', (select coalesce(jsonb_agg(jsonb_build_array(v, n) order by n desc, v), '[]') from (select t v, count(*) n from s, unnest(s.tags) t group by 1 order by 2 desc limit 60) x),
    'total', (select count(*) from s)
  );
$$;
