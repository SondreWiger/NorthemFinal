-- Gear inventory: every camera, lens, light, cable and case the team owns.
--
-- Every item has a five digit code, KK C II:
--   KK  kit (00-99)       the case or set it lives in; 00 is loose gear
--   C   category (0-9)    2 = camera, 4 = lighting, ... (editable per org)
--   II  item (00-99)      its number inside that kit and category
-- so 01210 is kit 01, camera, item 10. The code is printed as a tiny QR
-- label. Moving an item to another kit gives it a new code and a new label.
--
-- Who does what:
--   crew and up      see everything, book gear, check it out and in, scan,
--                    pin locations, add photos and notes, report damage
--   inventory.manage add, edit and retire items, kits, categories and places,
--                    and edit or cancel anyone's booking
-- Check-out, check-in, reports and audits go through SECURITY DEFINER
-- functions, so crew never needs write access to the items themselves and
-- every change lands in the log in the same transaction.

create extension if not exists btree_gist;

do $$ begin
  create type inv_state as enum ('in', 'out', 'repair', 'lost', 'retired');
exception when duplicate_object then null; end $$;
do $$ begin
  create type inv_condition as enum ('new', 'good', 'worn', 'damaged', 'broken');
exception when duplicate_object then null; end $$;
do $$ begin
  create type inv_booking_status as enum ('hold', 'confirmed', 'out', 'returned', 'cancelled');
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------------
-- Permission: admins and producers manage inventory by default.
-- ---------------------------------------------------------------------------

create or replace function seed_role_permissions(p_org uuid) returns void
language sql security definer set search_path = public as $$
  insert into role_permissions (org_id, role, perm)
  select p_org, r::org_role, p from (values
    ('admin', 'projects.create'), ('admin', 'projects.manage_all'), ('admin', 'people.manage'),
    ('admin', 'people.invite'), ('admin', 'forms.read'), ('admin', 'forms.manage'),
    ('admin', 'openings.manage'), ('admin', 'chat.create_channel'), ('admin', 'chat.moderate'),
    ('admin', 'sites.edit'), ('admin', 'podcasts.publish'), ('admin', 'integrations.manage'),
    ('admin', 'audit.read'), ('admin', 'inventory.manage'),
    ('producer', 'projects.create'), ('producer', 'people.invite'), ('producer', 'forms.read'),
    ('producer', 'openings.manage'), ('producer', 'chat.create_channel'), ('producer', 'podcasts.publish'),
    ('producer', 'inventory.manage'),
    ('crew', 'chat.create_channel')
  ) as d(r, p)
  on conflict do nothing;
$$;
insert into role_permissions (org_id, role, perm)
select id, r::org_role, 'inventory.manage' from orgs, (values ('admin'), ('producer')) as v(r)
on conflict do nothing;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table if not exists inv_categories (
  org_id uuid not null references orgs(id) on delete cascade,
  code smallint not null check (code between 0 and 9),
  name text not null check (char_length(name) between 1 and 40),
  icon text,                                   -- one glyph for lists
  primary key (org_id, code)
);

-- Named places (studio, storage unit, rental house). A pinned location within
-- radius_m of a place is labelled with it automatically.
create table if not exists inv_places (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references orgs(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  address text,
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  radius_m int not null default 150 check (radius_m between 10 and 20000),
  is_base boolean not null default false,      -- where gear lives when it is "in"
  created_at timestamptz not null default now()
);
create index if not exists inv_places_org_idx on inv_places(org_id);

create table if not exists inv_kits (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references orgs(id) on delete cascade,
  code smallint not null check (code between 0 and 99),
  name text not null check (char_length(name) between 1 and 80),
  description text,
  color text check (color is null or color ~ '^#[0-9a-fA-F]{6}$'),
  home_place_id uuid references inv_places(id) on delete set null,
  cover_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, code)
);
drop trigger if exists inv_kits_updated on inv_kits;
create trigger inv_kits_updated before update on inv_kits for each row execute function set_updated_at();

create table if not exists inv_items (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references orgs(id) on delete cascade,
  kit_code smallint not null,
  category_code smallint not null,
  item_no smallint not null check (item_no between 0 and 99),
  code text generated always as (lpad(kit_code::text, 2, '0') || category_code::text || lpad(item_no::text, 2, '0')) stored,
  name text not null check (char_length(name) between 1 and 200),
  brand text,
  model text,
  serial text,
  description text,
  tags text[] not null default '{}',
  state inv_state not null default 'in',
  condition inv_condition not null default 'good',
  holder_id uuid references auth.users(id) on delete set null,   -- who has it while it is out
  holder_note text,                                              -- or who outside the team has it
  project_id uuid references projects(id) on delete set null,    -- the production it is assigned to
  booking_id uuid,                                               -- the booking it is out on
  value_nok numeric(12, 2) check (value_nok is null or value_nok >= 0),
  purchased_at date,
  warranty_until date,
  cover_path text,
  last_seen_at timestamptz,
  last_lat double precision,
  last_lng double precision,
  last_place text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, code),
  foreign key (org_id, kit_code) references inv_kits(org_id, code) on update cascade,
  foreign key (org_id, category_code) references inv_categories(org_id, code) on update cascade
);
create index if not exists inv_items_org_state_idx on inv_items(org_id, state);
create index if not exists inv_items_project_idx on inv_items(project_id) where project_id is not null;
create index if not exists inv_items_holder_idx on inv_items(holder_id) where holder_id is not null;
drop trigger if exists inv_items_updated on inv_items;
create trigger inv_items_updated before update on inv_items for each row execute function set_updated_at();

create table if not exists inv_images (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references orgs(id) on delete cascade,
  item_id uuid not null references inv_items(id) on delete cascade,
  storage_path text not null,
  caption text,
  uploaded_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists inv_images_item_idx on inv_images(item_id, created_at);

create table if not exists inv_bookings (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references orgs(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 160),
  project_id uuid references projects(id) on delete set null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status inv_booking_status not null default 'confirmed',
  booked_by uuid references auth.users(id) on delete set null default auth.uid(),
  contact_id uuid references auth.users(id) on delete set null,  -- who picks it up
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at),
  check (ends_at - starts_at <= interval '400 days')
);
create index if not exists inv_bookings_org_time_idx on inv_bookings(org_id, starts_at);
drop trigger if exists inv_bookings_updated on inv_bookings;
create trigger inv_bookings_updated before update on inv_bookings for each row execute function set_updated_at();

do $$ begin
  alter table inv_items add constraint inv_items_booking_fk foreign key (booking_id) references inv_bookings(id) on delete set null;
exception when duplicate_object or duplicate_table then null; end $$;

-- One row per item on a booking. The time range is copied from the booking
-- so Postgres itself refuses double bookings of the same item.
create table if not exists inv_booking_items (
  booking_id uuid not null references inv_bookings(id) on delete cascade,
  item_id uuid not null references inv_items(id) on delete cascade,
  org_id uuid not null references orgs(id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  active boolean not null default true,         -- false once returned or cancelled
  checked_out_at timestamptz,
  returned_at timestamptz,
  primary key (booking_id, item_id),
  constraint inv_no_double_booking exclude using gist (item_id with =, tstzrange(starts_at, ends_at) with &&) where (active)
);
create index if not exists inv_booking_items_item_idx on inv_booking_items(item_id, starts_at);

-- Where an item was seen: on a scan, a check-out or check-in, an audit, or a
-- pin someone dropped on the map.
create table if not exists inv_sightings (
  id bigint generated always as identity primary key,
  org_id uuid not null references orgs(id) on delete cascade,
  item_id uuid not null references inv_items(id) on delete cascade,
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  accuracy_m real,
  place_id uuid references inv_places(id) on delete set null,
  label text,
  source text not null default 'manual' check (source in ('scan', 'checkout', 'checkin', 'audit', 'manual')),
  user_id uuid references auth.users(id) on delete set null default auth.uid(),
  at timestamptz not null default now()
);
create index if not exists inv_sightings_item_idx on inv_sightings(item_id, at desc);

-- Everything that ever happened to an item. Append-only.
create table if not exists inv_log (
  id bigint generated always as identity primary key,
  org_id uuid not null references orgs(id) on delete cascade,
  item_id uuid references inv_items(id) on delete cascade,
  kind text not null check (kind in (
    'created', 'edited', 'moved', 'state', 'condition', 'assigned', 'checkout', 'checkin', 'handover',
    'booked', 'unbooked', 'note', 'damage', 'repaired', 'lost', 'found', 'photo', 'located', 'audit_found', 'audit_missing')),
  message text,
  data jsonb not null default '{}'::jsonb,
  actor_id uuid references auth.users(id) on delete set null default auth.uid(),
  project_id uuid references projects(id) on delete set null,
  booking_id uuid references inv_bookings(id) on delete set null,
  at timestamptz not null default now()
);
create index if not exists inv_log_item_idx on inv_log(item_id, at desc);
create index if not exists inv_log_org_idx on inv_log(org_id, at desc);

-- ---------------------------------------------------------------------------
-- Defaults for an org: ten categories and kit 00 for loose gear.
-- ---------------------------------------------------------------------------

create or replace function inv_seed_org(p_org uuid) returns void
language sql security definer set search_path = public as $$
  insert into inv_categories (org_id, code, name, icon) values
    (p_org, 0, 'Cases and bags', '▣'), (p_org, 1, 'Grip and support', '⊥'), (p_org, 2, 'Camera', '◉'),
    (p_org, 3, 'Lenses and filters', '◎'), (p_org, 4, 'Lighting', '✺'), (p_org, 5, 'Sound', '♪'),
    (p_org, 6, 'Power', 'ϟ'), (p_org, 7, 'Monitors and video', '▭'), (p_org, 8, 'Media and data', '▤'),
    (p_org, 9, 'Other', '◇')
  on conflict do nothing;
  insert into inv_kits (org_id, code, name, description) values (p_org, 0, 'Loose gear', 'Items that do not live in a kit.')
  on conflict do nothing;
$$;
select inv_seed_org(id) from orgs;

create or replace function orgs_after_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform seed_role_permissions(new.id);
  perform inv_seed_org(new.id);
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- Triggers: keep copies in sync and write the log.
-- ---------------------------------------------------------------------------

create or replace function inv_booking_items_fill() returns trigger
language plpgsql security definer set search_path = public as $$
declare b inv_bookings;
begin
  select * into b from inv_bookings where id = new.booking_id;
  if (select org_id from inv_items where id = new.item_id) is distinct from b.org_id then
    raise exception 'That item belongs to another team.';
  end if;
  new.org_id := b.org_id;
  new.starts_at := b.starts_at;
  new.ends_at := b.ends_at;
  if b.status in ('returned', 'cancelled') then new.active := false; end if;
  return new;
end $$;
drop trigger if exists inv_booking_items_fill on inv_booking_items;
create trigger inv_booking_items_fill before insert on inv_booking_items for each row execute function inv_booking_items_fill();

create or replace function inv_bookings_sync() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.starts_at is distinct from old.starts_at or new.ends_at is distinct from old.ends_at or new.status is distinct from old.status then
    update inv_booking_items set starts_at = new.starts_at, ends_at = new.ends_at,
      active = active and new.status not in ('returned', 'cancelled')
    where booking_id = new.id;
  end if;
  return new;
end $$;
drop trigger if exists inv_bookings_sync on inv_bookings;
create trigger inv_bookings_sync after update on inv_bookings for each row execute function inv_bookings_sync();

create or replace function inv_booking_items_log() returns trigger
language plpgsql security definer set search_path = public as $$
declare b inv_bookings;
begin
  select * into b from inv_bookings where id = coalesce(new.booking_id, old.booking_id);
  if b.id is null then return null; end if;   -- the booking itself is being deleted
  insert into inv_log (org_id, item_id, kind, message, project_id, booking_id, data)
  values (b.org_id, coalesce(new.item_id, old.item_id), case when tg_op = 'INSERT' then 'booked' else 'unbooked' end,
          b.title, b.project_id, b.id, jsonb_build_object('starts_at', b.starts_at, 'ends_at', b.ends_at));
  return null;
end $$;
drop trigger if exists inv_booking_items_log on inv_booking_items;
create trigger inv_booking_items_log after insert or delete on inv_booking_items for each row execute function inv_booking_items_log();

-- Functions below set inv.quiet so this trigger does not write a second,
-- poorer log row for a change they already logged.
create or replace function inv_items_log() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  changed text[] := '{}';
begin
  if tg_op = 'INSERT' then
    insert into inv_log (org_id, item_id, kind, message, actor_id, data)
    values (new.org_id, new.id, 'created', new.name, coalesce(auth.uid(), new.created_by), jsonb_build_object('code', new.code));
    return null;
  end if;
  if coalesce(current_setting('inv.quiet', true), '') = '1' then return null; end if;
  if new.code is distinct from old.code then
    insert into inv_log (org_id, item_id, kind, message, data)
    values (new.org_id, new.id, 'moved', old.code || ' → ' || new.code, jsonb_build_object('from', old.code, 'to', new.code));
  end if;
  if new.state is distinct from old.state then
    insert into inv_log (org_id, item_id, kind, message, data)
    values (new.org_id, new.id, 'state', old.state || ' → ' || new.state, jsonb_build_object('from', old.state, 'to', new.state));
  end if;
  if new.condition is distinct from old.condition then
    insert into inv_log (org_id, item_id, kind, message, data)
    values (new.org_id, new.id, 'condition', old.condition || ' → ' || new.condition, jsonb_build_object('from', old.condition, 'to', new.condition));
  end if;
  if new.project_id is distinct from old.project_id then
    insert into inv_log (org_id, item_id, kind, message, project_id, data)
    values (new.org_id, new.id, 'assigned',
            coalesce((select title from projects where id = new.project_id), 'No production'),
            new.project_id, jsonb_build_object('from', old.project_id, 'to', new.project_id));
  end if;
  if new.name is distinct from old.name then changed := changed || 'name'; end if;
  if new.brand is distinct from old.brand or new.model is distinct from old.model then changed := changed || 'make and model'; end if;
  if new.serial is distinct from old.serial then changed := changed || 'serial'; end if;
  if new.description is distinct from old.description then changed := changed || 'description'; end if;
  if new.tags is distinct from old.tags then changed := changed || 'tags'; end if;
  if new.value_nok is distinct from old.value_nok or new.purchased_at is distinct from old.purchased_at
     or new.warranty_until is distinct from old.warranty_until then changed := changed || 'purchase details'; end if;
  if cardinality(changed) > 0 then
    insert into inv_log (org_id, item_id, kind, message) values (new.org_id, new.id, 'edited', 'Changed ' || array_to_string(changed, ', '));
  end if;
  return null;
end $$;
drop trigger if exists inv_items_log on inv_items;
create trigger inv_items_log after insert or update on inv_items for each row execute function inv_items_log();

-- A new sighting becomes the item's last known position, labelled with the
-- nearest named place when it is inside that place's radius.
create or replace function inv_sightings_fill() returns trigger
language plpgsql security definer set search_path = public as $$
declare p record;
begin
  new.org_id := (select org_id from inv_items where id = new.item_id);
  if new.place_id is null then
    select id, name, d into p from (
      select id, name, radius_m,
        6371000 * 2 * asin(sqrt(power(sin(radians(lat - new.lat) / 2), 2)
          + cos(radians(new.lat)) * cos(radians(lat)) * power(sin(radians(lng - new.lng) / 2), 2))) as d
      from inv_places where org_id = new.org_id) x
    where d <= radius_m order by d limit 1;
    if p.id is not null then new.place_id := p.id; new.label := coalesce(nullif(new.label, ''), p.name); end if;
  end if;
  return new;
end $$;
drop trigger if exists inv_sightings_fill on inv_sightings;
create trigger inv_sightings_fill before insert on inv_sightings for each row execute function inv_sightings_fill();

create or replace function inv_sightings_after() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform set_config('inv.quiet', '1', true);
  update inv_items set last_seen_at = new.at, last_lat = new.lat, last_lng = new.lng, last_place = new.label
  where id = new.item_id and (last_seen_at is null or last_seen_at <= new.at);
  perform set_config('inv.quiet', '', true);
  if new.source in ('manual', 'scan') then
    insert into inv_log (org_id, item_id, kind, message, actor_id, data)
    values (new.org_id, new.item_id, 'located', coalesce(new.label, 'Pinned on the map'), new.user_id,
            jsonb_build_object('lat', new.lat, 'lng', new.lng, 'source', new.source));
  end if;
  return null;
end $$;
drop trigger if exists inv_sightings_after on inv_sightings;
create trigger inv_sightings_after after insert on inv_sightings for each row execute function inv_sightings_after();

create or replace function inv_images_after() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform set_config('inv.quiet', '1', true);
  update inv_items set cover_path = new.storage_path where id = new.item_id and cover_path is null;
  perform set_config('inv.quiet', '', true);
  insert into inv_log (org_id, item_id, kind, message, actor_id) values (new.org_id, new.item_id, 'photo', new.caption, new.uploaded_by);
  return null;
end $$;
drop trigger if exists inv_images_after on inv_images;
create trigger inv_images_after after insert on inv_images for each row execute function inv_images_after();

create or replace function inv_images_org() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.org_id := (select org_id from inv_items where id = new.item_id);
  return new;
end $$;
drop trigger if exists inv_images_org on inv_images;
create trigger inv_images_org before insert on inv_images for each row execute function inv_images_org();

-- ---------------------------------------------------------------------------
-- Status view: one row per item with what the lists show.
--   status: available | booked (a booking covers now, not picked up yet)
--           | out | overdue (out past its booking's end) | repair | lost | retired
-- ---------------------------------------------------------------------------

drop view if exists inv_items_v;
create view inv_items_v with (security_invoker = true) as
select i.*,
  k.name as kit_name, k.color as kit_color, c.name as category_name, c.icon as category_icon,
  p.title as project_title,
  h.display_name as holder_name,
  cur.id as current_booking_id, cur.title as current_booking_title, cur.ends_at as current_booking_ends,
  nxt.id as next_booking_id, nxt.title as next_booking_title, nxt.starts_at as next_booking_starts,
  ob.title as out_booking_title, ob.ends_at as out_booking_ends,
  case
    when i.state = 'out' and ob.ends_at < now() then 'overdue'
    when i.state <> 'in' then i.state::text
    when cur.id is not null then 'booked'
    else 'available'
  end as status
from inv_items i
join inv_kits k on k.org_id = i.org_id and k.code = i.kit_code
join inv_categories c on c.org_id = i.org_id and c.code = i.category_code
left join projects p on p.id = i.project_id
left join profiles h on h.id = i.holder_id
left join inv_bookings ob on ob.id = i.booking_id
left join lateral (
  select b.id, b.title, b.ends_at from inv_booking_items bi join inv_bookings b on b.id = bi.booking_id
  where bi.item_id = i.id and bi.active and bi.starts_at <= now() and bi.ends_at > now()
  order by bi.starts_at limit 1) cur on true
left join lateral (
  select b.id, b.title, b.starts_at from inv_booking_items bi join inv_bookings b on b.id = bi.booking_id
  where bi.item_id = i.id and bi.active and bi.starts_at > now()
  order by bi.starts_at limit 1) nxt on true;

-- ---------------------------------------------------------------------------
-- Functions the apps call
-- ---------------------------------------------------------------------------

create or replace function inv_require_crew(p_org uuid) returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if not org_role_at_least(p_org, 'crew') then raise exception 'Only the crew can do that.'; end if;
end $$;

-- The lowest free item number for a kit and category, starting at 1.
create or replace function inv_next_item_no(p_org uuid, p_kit smallint, p_category smallint) returns smallint
language sql stable security definer set search_path = public as $$
  select n::smallint from generate_series(1, 99) n
  where org_role_at_least(p_org, 'crew')
    and not exists (select 1 from inv_items where org_id = p_org and kit_code = p_kit and category_code = p_category and item_no = n)
  order by n limit 1;
$$;

-- Which of these items are already booked in a time range, and by what.
create or replace function inv_conflicts(p_items uuid[], p_start timestamptz, p_end timestamptz, p_exclude uuid default null)
returns table (item_id uuid, code text, name text, booking_id uuid, booking_title text, starts_at timestamptz, ends_at timestamptz)
language sql stable security invoker set search_path = public as $$
  select i.id, i.code, i.name, b.id, b.title, b.starts_at, b.ends_at
  from inv_booking_items bi join inv_bookings b on b.id = bi.booking_id join inv_items i on i.id = bi.item_id
  where bi.item_id = any(p_items) and bi.active and tstzrange(bi.starts_at, bi.ends_at) && tstzrange(p_start, p_end)
    and (p_exclude is null or bi.booking_id <> p_exclude)
  order by i.code, b.starts_at;
$$;

-- Check items out or in, one by one so one problem does not stop the rest.
--   out: to p_holder (default: me), on p_booking (default: the booking that
--        covers now and holds the item, if any). Handing an item that is
--        already out to someone else is logged as a handover.
--   in:  back to base. Closes the item on its booking; a booking with every
--        item back is marked returned.
create or replace function inv_check(
  p_items uuid[], p_action text, p_booking uuid default null, p_holder uuid default null, p_holder_note text default null,
  p_note text default null, p_condition inv_condition default null,
  p_lat double precision default null, p_lng double precision default null, p_accuracy real default null)
returns table (item_id uuid, code text, ok boolean, message text)
language plpgsql security definer set search_path = public as $$
declare
  it inv_items;
  v_booking uuid;
  v_holder uuid;
  v_kind text;
  v_msg text;
  b inv_bookings;
  v_left int;
begin
  if p_action not in ('out', 'in') then raise exception 'Unknown action %', p_action; end if;
  if p_items is null then return; end if;
  perform set_config('inv.quiet', '1', true);
  foreach item_id in array p_items loop
    select * into it from inv_items i where i.id = item_id for update;
    code := it.code; ok := false; message := null;
    if it.id is null then message := 'Not found.'; return next; continue; end if;
    if not org_role_at_least(it.org_id, 'crew') then message := 'Not your team''s gear.'; return next; continue; end if;
    if p_holder is not null and not exists (select 1 from org_members m where m.org_id = it.org_id and m.user_id = p_holder and m.status = 'active') then
      message := 'That person is not on the team.'; return next; continue;
    end if;

    if p_action = 'out' then
      if it.state in ('repair', 'lost', 'retired') then message := 'It is marked ' || it.state || '.'; return next; continue; end if;
      v_holder := coalesce(p_holder, auth.uid());
      v_booking := p_booking;
      if v_booking is null then
        select bi.booking_id into v_booking from inv_booking_items bi
        where bi.item_id = it.id and bi.active and bi.starts_at <= now() + interval '12 hours' and bi.ends_at > now()
        order by bi.starts_at limit 1;
      elsif not exists (select 1 from inv_booking_items bi where bi.booking_id = v_booking and bi.item_id = it.id) then
        begin
          insert into inv_booking_items (booking_id, item_id) values (v_booking, it.id);
        exception when exclusion_violation then
          message := 'Booked by someone else for those dates.'; return next; continue;
        end;
      end if;
      select * into b from inv_bookings where id = v_booking;
      if v_booking is not null and b.org_id <> it.org_id then message := 'That booking belongs to another team.'; return next; continue; end if;
      v_kind := case when it.state = 'out' then 'handover' else 'checkout' end;
      update inv_items set state = 'out', holder_id = v_holder, holder_note = nullif(p_holder_note, ''), booking_id = v_booking,
        condition = coalesce(p_condition, condition) where id = it.id;
      if v_booking is not null then
        update inv_booking_items set checked_out_at = coalesce(checked_out_at, now()) where booking_id = v_booking and inv_booking_items.item_id = it.id;
        update inv_bookings set status = 'out' where id = v_booking and status in ('hold', 'confirmed');
      end if;
      v_msg := coalesce((select display_name from profiles where id = v_holder), 'Someone')
        || coalesce(' · ' || nullif(p_holder_note, ''), '') || coalesce(' · ' || b.title, '');
    else
      if it.state = 'in' and p_condition is null then ok := true; message := 'Already in.'; return next; continue; end if;
      if it.state in ('lost', 'retired') then message := 'It is marked ' || it.state || '. Use Found instead.'; return next; continue; end if;
      v_kind := 'checkin';
      v_booking := it.booking_id;
      select * into b from inv_bookings where id = v_booking;
      update inv_items set state = case when p_condition = 'broken' then 'repair'::inv_state else 'in'::inv_state end,
        holder_id = null, holder_note = null, booking_id = null, condition = coalesce(p_condition, condition) where id = it.id;
      if v_booking is not null then
        update inv_booking_items set returned_at = now(), active = false where booking_id = v_booking and inv_booking_items.item_id = it.id;
        select count(*) into v_left from inv_booking_items where booking_id = v_booking and returned_at is null;
        if v_left = 0 then update inv_bookings set status = 'returned' where id = v_booking and status <> 'cancelled'; end if;
      end if;
      v_msg := coalesce(b.title, 'Back in');
    end if;

    insert into inv_log (org_id, item_id, kind, message, booking_id, project_id, data)
    values (it.org_id, it.id, v_kind, v_msg, v_booking, coalesce(b.project_id, it.project_id),
            jsonb_strip_nulls(jsonb_build_object('holder', v_holder, 'holder_note', nullif(p_holder_note, ''), 'note', nullif(p_note, ''),
              'condition', p_condition, 'lat', p_lat, 'lng', p_lng)));
    if p_condition is not null and p_condition is distinct from it.condition then
      insert into inv_log (org_id, item_id, kind, message, data)
      values (it.org_id, it.id, 'condition', it.condition || ' → ' || p_condition, jsonb_build_object('from', it.condition, 'to', p_condition));
    end if;
    if p_lat is not null and p_lng is not null then
      insert into inv_sightings (item_id, lat, lng, accuracy_m, source) values (it.id, p_lat, p_lng, p_accuracy, case when p_action = 'out' then 'checkout' else 'checkin' end);
    end if;
    ok := true; message := v_msg;
    return next;
  end loop;
  perform set_config('inv.quiet', '', true);
end $$;

-- Crew reports: a note, damage (with the new condition), repaired, lost or found.
create or replace function inv_report(p_item uuid, p_kind text, p_note text default null, p_condition inv_condition default null)
returns void language plpgsql security definer set search_path = public as $$
declare it inv_items;
begin
  if p_kind not in ('note', 'damage', 'repaired', 'lost', 'found') then raise exception 'Unknown report %', p_kind; end if;
  select * into it from inv_items where id = p_item for update;
  if it.id is null then raise exception 'Item not found.'; end if;
  perform inv_require_crew(it.org_id);
  if p_kind = 'note' and coalesce(trim(p_note), '') = '' then raise exception 'Write a note first.'; end if;
  perform set_config('inv.quiet', '1', true);
  if p_kind = 'damage' then
    update inv_items set condition = coalesce(p_condition, 'damaged'),
      state = case when coalesce(p_condition, 'damaged') = 'broken' and state = 'in' then 'repair'::inv_state else state end
    where id = it.id;
  elsif p_kind = 'repaired' then
    update inv_items set condition = coalesce(p_condition, 'good'), state = case when state = 'repair' then 'in'::inv_state else state end where id = it.id;
  elsif p_kind = 'lost' then
    update inv_items set state = 'lost' where id = it.id;
  elsif p_kind = 'found' then
    update inv_items set state = 'in', holder_id = null, holder_note = null, booking_id = null where id = it.id and state in ('lost', 'out', 'repair');
  end if;
  perform set_config('inv.quiet', '', true);
  insert into inv_log (org_id, item_id, kind, message, data)
  values (it.org_id, it.id, p_kind, nullif(trim(p_note), ''), jsonb_strip_nulls(jsonb_build_object('condition', p_condition, 'was', it.state)));
end $$;

-- A kit audit: everything scanned is logged as found (and seen here), every
-- other item in the kit that should be in is logged as missing.
create or replace function inv_audit(p_org uuid, p_kit smallint, p_found uuid[],
  p_lat double precision default null, p_lng double precision default null)
returns table (found_count int, missing_count int, missing_codes text[])
language plpgsql security definer set search_path = public as $$
begin
  perform inv_require_crew(p_org);
  insert into inv_log (org_id, item_id, kind, message)
  select p_org, i.id, 'audit_found', 'Kit ' || lpad(p_kit::text, 2, '0') || ' checked' from inv_items i
  where i.org_id = p_org and i.id = any(p_found);
  if p_lat is not null and p_lng is not null then
    insert into inv_sightings (item_id, lat, lng, source)
    select i.id, p_lat, p_lng, 'audit' from inv_items i where i.org_id = p_org and i.id = any(p_found);
  end if;
  insert into inv_log (org_id, item_id, kind, message)
  select p_org, i.id, 'audit_missing', 'Not found when kit ' || lpad(p_kit::text, 2, '0') || ' was checked' from inv_items i
  where i.org_id = p_org and i.kit_code = p_kit and i.state in ('in', 'repair') and not (i.id = any(p_found));
  return query
    select (select count(*)::int from inv_items i where i.org_id = p_org and i.id = any(p_found)),
           count(*)::int, coalesce(array_agg(i.code order by i.code), '{}')
    from inv_items i where i.org_id = p_org and i.kit_code = p_kit and i.state in ('in', 'repair') and not (i.id = any(p_found));
end $$;

-- ---------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------

alter table inv_categories enable row level security;
alter table inv_places enable row level security;
alter table inv_kits enable row level security;
alter table inv_items enable row level security;
alter table inv_images enable row level security;
alter table inv_bookings enable row level security;
alter table inv_booking_items enable row level security;
alter table inv_sightings enable row level security;
alter table inv_log enable row level security;

drop policy if exists inv_categories_read on inv_categories;
create policy inv_categories_read on inv_categories for select using (org_role_at_least(org_id, 'crew'));
drop policy if exists inv_categories_write on inv_categories;
create policy inv_categories_write on inv_categories for all using (has_perm(org_id, 'inventory.manage')) with check (has_perm(org_id, 'inventory.manage'));
drop policy if exists inv_places_read on inv_places;
create policy inv_places_read on inv_places for select using (org_role_at_least(org_id, 'crew'));
drop policy if exists inv_places_write on inv_places;
create policy inv_places_write on inv_places for all using (has_perm(org_id, 'inventory.manage')) with check (has_perm(org_id, 'inventory.manage'));
drop policy if exists inv_kits_read on inv_kits;
create policy inv_kits_read on inv_kits for select using (org_role_at_least(org_id, 'crew'));
drop policy if exists inv_kits_write on inv_kits;
create policy inv_kits_write on inv_kits for all using (has_perm(org_id, 'inventory.manage')) with check (has_perm(org_id, 'inventory.manage'));
drop policy if exists inv_items_read on inv_items;
create policy inv_items_read on inv_items for select using (org_role_at_least(org_id, 'crew'));
drop policy if exists inv_items_write on inv_items;
create policy inv_items_write on inv_items for all using (has_perm(org_id, 'inventory.manage')) with check (has_perm(org_id, 'inventory.manage'));

drop policy if exists inv_images_read on inv_images;
create policy inv_images_read on inv_images for select using (org_role_at_least(org_id, 'crew'));
drop policy if exists inv_images_add on inv_images;
create policy inv_images_add on inv_images for insert with check (
  uploaded_by = auth.uid() and exists (select 1 from inv_items i where i.id = item_id and org_role_at_least(i.org_id, 'crew')));
drop policy if exists inv_images_remove on inv_images;
create policy inv_images_remove on inv_images for delete using (uploaded_by = auth.uid() or has_perm(org_id, 'inventory.manage'));
drop policy if exists inv_images_edit on inv_images;
create policy inv_images_edit on inv_images for update using (uploaded_by = auth.uid() or has_perm(org_id, 'inventory.manage'));

drop policy if exists inv_bookings_read on inv_bookings;
create policy inv_bookings_read on inv_bookings for select using (org_role_at_least(org_id, 'crew'));
drop policy if exists inv_bookings_add on inv_bookings;
create policy inv_bookings_add on inv_bookings for insert with check (org_role_at_least(org_id, 'crew') and booked_by = auth.uid());
drop policy if exists inv_bookings_edit on inv_bookings;
create policy inv_bookings_edit on inv_bookings for update
  using (booked_by = auth.uid() or has_perm(org_id, 'inventory.manage'))
  with check (org_role_at_least(org_id, 'crew'));
drop policy if exists inv_bookings_remove on inv_bookings;
create policy inv_bookings_remove on inv_bookings for delete using (has_perm(org_id, 'inventory.manage') or (booked_by = auth.uid() and status in ('hold', 'confirmed', 'cancelled')));

drop policy if exists inv_booking_items_read on inv_booking_items;
create policy inv_booking_items_read on inv_booking_items for select using (org_role_at_least(org_id, 'crew'));
drop policy if exists inv_booking_items_add on inv_booking_items;
create policy inv_booking_items_add on inv_booking_items for insert with check (exists (
  select 1 from inv_bookings b where b.id = booking_id and (b.booked_by = auth.uid() or has_perm(b.org_id, 'inventory.manage'))));
drop policy if exists inv_booking_items_remove on inv_booking_items;
create policy inv_booking_items_remove on inv_booking_items for delete using (exists (
  select 1 from inv_bookings b where b.id = booking_id and (b.booked_by = auth.uid() or has_perm(b.org_id, 'inventory.manage'))));

drop policy if exists inv_sightings_read on inv_sightings;
create policy inv_sightings_read on inv_sightings for select using (org_role_at_least(org_id, 'crew'));
drop policy if exists inv_sightings_add on inv_sightings;
create policy inv_sightings_add on inv_sightings for insert with check (
  user_id = auth.uid() and exists (select 1 from inv_items i where i.id = item_id and org_role_at_least(i.org_id, 'crew')));

drop policy if exists inv_log_read on inv_log;
create policy inv_log_read on inv_log for select using (org_role_at_least(org_id, 'crew'));

-- Nobody writes these columns directly; check-out goes through inv_check.
create or replace function inv_items_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(current_setting('inv.quiet', true), '') = '1' then return new; end if;
  if new.org_id is distinct from old.org_id then raise exception 'Items cannot move between teams.'; end if;
  if new.state = 'out' and old.state <> 'out' then raise exception 'Check items out with the scanner or a booking.'; end if;
  if new.state <> 'out' and old.state = 'out' then
    new.holder_id := null; new.holder_note := null; new.booking_id := null;
  end if;
  return new;
end $$;
drop trigger if exists inv_items_guard on inv_items;
create trigger inv_items_guard before update on inv_items for each row execute function inv_items_guard();

-- ---------------------------------------------------------------------------
-- Storage: photos live in a private bucket under <org_id>/<item_id>/...
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public) values ('inventory', 'inventory', false) on conflict (id) do nothing;

drop policy if exists "inventory read" on storage.objects;
create policy "inventory read" on storage.objects for select to authenticated
  using (bucket_id = 'inventory' and public.org_role_at_least(public.storage_first_uuid(name), 'crew'));
drop policy if exists "inventory upload" on storage.objects;
create policy "inventory upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'inventory' and public.org_role_at_least(public.storage_first_uuid(name), 'crew'));
drop policy if exists "inventory delete" on storage.objects;
create policy "inventory delete" on storage.objects for delete to authenticated
  using (bucket_id = 'inventory' and (owner = auth.uid() or public.has_perm(public.storage_first_uuid(name), 'inventory.manage')));

-- Live updates for the scanner and lists.
do $$ begin alter publication supabase_realtime add table inv_items; exception when duplicate_object then null; end $$;
