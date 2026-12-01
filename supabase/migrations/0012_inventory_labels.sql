-- Gear labels: remember when an item's label was last printed, so the label
-- page can print only gear that has no label yet (new items, or items whose
-- code changed since). Safe to run again.

alter table inv_items add column if not exists label_printed_at timestamptz;
alter table inv_items add column if not exists label_code text;   -- the code on the printed label

-- The view lists i.*, so it is made again to pick up the new columns.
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
  (i.label_code is distinct from i.code) as needs_label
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

-- Crew print labels too, so this goes through a function rather than item writes.
create or replace function inv_mark_labels_printed(p_org uuid, p_items uuid[]) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  perform inv_require_crew(p_org);
  perform set_config('inv.quiet', '1', true);
  update inv_items set label_printed_at = now(), label_code = code where org_id = p_org and id = any(p_items);
  get diagnostics n = row_count;
  perform set_config('inv.quiet', '', true);
  return n;
end $$;
