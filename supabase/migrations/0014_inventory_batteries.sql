-- Batteries: mark items that are a battery or run on one, log when they were
-- charged, and keep a weekly charging day plus a check the day before a
-- booking starts. Reminders go out by mail from /api/cron/charging.
-- Safe to run again.

alter table inv_items add column if not exists power text not null default 'none';
alter table inv_items add column if not exists charged_at timestamptz;
do $$ begin
  alter table inv_items add constraint inv_items_power_check check (power in ('none', 'battery', 'powered'));
exception when duplicate_object then null; end $$;
create index if not exists inv_items_power_idx on inv_items(org_id, charged_at) where power <> 'none';

-- A new log kind: charged.
alter table inv_log drop constraint if exists inv_log_kind_check;
alter table inv_log add constraint inv_log_kind_check check (kind in (
  'created', 'edited', 'moved', 'state', 'condition', 'assigned', 'checkout', 'checkin', 'handover',
  'booked', 'unbooked', 'note', 'damage', 'repaired', 'lost', 'found', 'photo', 'located', 'audit_found', 'audit_missing', 'set',
  'charged'));

-- One row per team: which weekday is charging day, when a charge counts as
-- stale, and who gets the reminders (empty = everyone who manages gear).
create table if not exists inv_settings (
  org_id uuid primary key references orgs(id) on delete cascade,
  charge_day smallint not null default 7 check (charge_day between 0 and 7),   -- ISO weekday, 1 = Monday; 0 = no charging day
  stale_days smallint not null default 21 check (stale_days between 1 and 365),
  remind_before_booking boolean not null default true,
  remind_emails text[] not null default '{}',
  updated_at timestamptz not null default now()
);
alter table inv_settings enable row level security;
drop policy if exists inv_settings_read on inv_settings;
create policy inv_settings_read on inv_settings for select using (org_role_at_least(org_id, 'crew'));
drop policy if exists inv_settings_write on inv_settings;
create policy inv_settings_write on inv_settings for all using (has_perm(org_id, 'inventory.manage')) with check (has_perm(org_id, 'inventory.manage'));

-- Crew mark gear charged (a set takes its contents along). Only items with a
-- battery are touched. Returns how many were marked.
create or replace function inv_mark_charged(p_org uuid, p_items uuid[], p_note text default null) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  perform inv_require_crew(p_org);
  if p_items is null then return 0; end if;
  perform set_config('inv.quiet', '1', true);
  with done as (
    update inv_items set charged_at = now()
    where org_id = p_org and id = any(inv_family(p_items)) and power <> 'none'
    returning id
  ), logged as (
    insert into inv_log (org_id, item_id, kind, message) select p_org, id, 'charged', nullif(trim(p_note), '') from done
    returning 1
  )
  select count(*) into n from logged;
  perform set_config('inv.quiet', '', true);
  return n;
end $$;

-- The view lists i.*, so it is made again to pick up power and charged_at.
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
