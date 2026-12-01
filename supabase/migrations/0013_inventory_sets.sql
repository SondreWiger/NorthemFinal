-- Sets: items inside items. A DJI Mic 2 is one item with its own code that
-- sits in a kit like anything else, and holds its transmitters, receiver and
-- charging case as items of their own. Booking, checking out, checking in and
-- kit checks on the set take its contents along. Sets can hold sets (5 deep).
-- Safe to run again.

alter table inv_items add column if not exists parent_id uuid references inv_items(id) on delete set null;
create index if not exists inv_items_parent_idx on inv_items(parent_id) where parent_id is not null;

-- A new log kind: put in or taken out of a set.
alter table inv_log drop constraint if exists inv_log_kind_check;
alter table inv_log add constraint inv_log_kind_check check (kind in (
  'created', 'edited', 'moved', 'state', 'condition', 'assigned', 'checkout', 'checkin', 'handover',
  'booked', 'unbooked', 'note', 'damage', 'repaired', 'lost', 'found', 'photo', 'located', 'audit_found', 'audit_missing', 'set'));

-- These items and everything inside them, sets before their contents.
create or replace function inv_family(p_items uuid[]) returns uuid[]
language sql stable security invoker set search_path = public as $$
  with recursive f(id, depth, ord) as (
    select x.id, 0, x.ord from unnest(p_items) with ordinality as x(id, ord)
    union all
    select c.id, f.depth + 1, f.ord from inv_items c join f on c.parent_id = f.id where f.depth < 5
  ), firsts as (select distinct on (id) id, depth, ord from f order by id, ord, depth)
  select coalesce(array_agg(id order by ord, depth), '{}') from firsts;
$$;

-- A set must be on the same team, and nothing can end up inside itself.
create or replace function inv_items_parent_check() returns trigger
language plpgsql security definer set search_path = public as $$
declare cur uuid; hops int := 0;
begin
  if new.parent_id is null then return new; end if;
  if new.parent_id = new.id then raise exception 'An item cannot be inside itself.'; end if;
  if (select org_id from inv_items where id = new.parent_id) is distinct from new.org_id then
    raise exception 'That set belongs to another team.';
  end if;
  cur := new.parent_id;
  while cur is not null loop
    hops := hops + 1;
    if cur = new.id then raise exception 'That set is inside this item already.'; end if;
    if hops > 5 then raise exception 'Sets can only go 5 deep.'; end if;
    select parent_id into cur from inv_items where id = cur;
  end loop;
  return new;
end $$;
drop trigger if exists inv_items_parent_check on inv_items;
create trigger inv_items_parent_check before insert or update of parent_id on inv_items for each row execute function inv_items_parent_check();

create or replace function inv_items_parent_log() returns trigger
language plpgsql security definer set search_path = public as $$
declare p inv_items;
begin
  if new.parent_id is not distinct from old.parent_id then return null; end if;
  select * into p from inv_items where id = coalesce(new.parent_id, old.parent_id);
  insert into inv_log (org_id, item_id, kind, message, data)
  values (new.org_id, new.id, 'set',
          case when new.parent_id is null then 'Taken out of ' else 'Put in ' end || coalesce(p.code || ' ' || p.name, 'a set'),
          jsonb_build_object('from', old.parent_id, 'to', new.parent_id));
  return null;
end $$;
drop trigger if exists inv_items_parent_log on inv_items;
create trigger inv_items_parent_log after update of parent_id on inv_items for each row execute function inv_items_parent_log();

-- Booking a set books what is in it. Contents already booked elsewhere for
-- those dates are left out (the conflict check lists them first); taking the
-- set off a booking takes its contents off too.
create or replace function inv_booking_items_family() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into inv_booking_items (booking_id, item_id)
    select new.booking_id, c.id from inv_items c
    where c.parent_id = new.item_id and c.state <> 'retired'
      and not exists (select 1 from inv_booking_items o where o.item_id = c.id and o.active and new.active
                        and o.booking_id <> new.booking_id and tstzrange(o.starts_at, o.ends_at) && tstzrange(new.starts_at, new.ends_at))
    on conflict (booking_id, item_id) do nothing;
  else
    delete from inv_booking_items where booking_id = old.booking_id
      and item_id in (select id from inv_items where parent_id = old.item_id);
  end if;
  return null;
end $$;
drop trigger if exists inv_booking_items_family on inv_booking_items;
create trigger inv_booking_items_family after insert or delete on inv_booking_items for each row execute function inv_booking_items_family();

-- Conflicts, check-out/in and kit checks: as in 0011, but sets take their contents along.
create or replace function inv_conflicts(p_items uuid[], p_start timestamptz, p_end timestamptz, p_exclude uuid default null)
returns table (item_id uuid, code text, name text, booking_id uuid, booking_title text, starts_at timestamptz, ends_at timestamptz)
language sql stable security invoker set search_path = public as $$
  select i.id, i.code, i.name, b.id, b.title, b.starts_at, b.ends_at
  from inv_booking_items bi join inv_bookings b on b.id = bi.booking_id join inv_items i on i.id = bi.item_id
  where bi.item_id = any(inv_family(p_items)) and bi.active and tstzrange(bi.starts_at, bi.ends_at) && tstzrange(p_start, p_end)
    and (p_exclude is null or bi.booking_id <> p_exclude)
  order by i.code, b.starts_at;
$$;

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
  p_items := inv_family(p_items);   -- a set takes its contents along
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

create or replace function inv_audit(p_org uuid, p_kit smallint, p_found uuid[],
  p_lat double precision default null, p_lng double precision default null)
returns table (found_count int, missing_count int, missing_codes text[])
language plpgsql security definer set search_path = public as $$
begin
  perform inv_require_crew(p_org);
  p_found := inv_family(p_found);   -- scanning a set counts its contents as here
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

-- The view gains the set an item is in, and how many items a set holds.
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
  end as status,
  (i.label_code is distinct from i.code) as needs_label,
  par.code as parent_code, par.name as parent_name,
  (select count(*)::int from inv_items c where c.parent_id = i.id) as child_count
from inv_items i
join inv_kits k on k.org_id = i.org_id and k.code = i.kit_code
join inv_categories c on c.org_id = i.org_id and c.code = i.category_code
left join projects p on p.id = i.project_id
left join profiles h on h.id = i.holder_id
left join inv_bookings ob on ob.id = i.booking_id
left join inv_items par on par.id = i.parent_id
left join lateral (
  select b.id, b.title, b.ends_at from inv_booking_items bi join inv_bookings b on b.id = bi.booking_id
  where bi.item_id = i.id and bi.active and bi.starts_at <= now() and bi.ends_at > now()
  order by bi.starts_at limit 1) cur on true
left join lateral (
  select b.id, b.title, b.starts_at from inv_booking_items bi join inv_bookings b on b.id = bi.booking_id
  where bi.item_id = i.id and bi.active and bi.starts_at > now()
  order by bi.starts_at limit 1) nxt on true;
