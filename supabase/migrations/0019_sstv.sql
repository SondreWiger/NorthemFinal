-- Spoke Society TV: the Productions action-sports channel at sstv.northem.group.
-- It is a division so its edits, riders and crew are managed in admin like any
-- other project: make a project in the "Spoke Society TV" division, add people,
-- credit riders under the department "riders" and everyone else as crew.
-- Safe to run again.

with o as (select id from orgs where slug = 'northem')
insert into divisions (org_id, slug, name, tagline, sort, theme)
select o.id, 'sstv', 'Spoke Society TV', 'Mountain biking, skiing and snowboarding, filmed properly.', 5, '{"key": "sstv"}'::jsonb
from o
on conflict (org_id, slug) do nothing;

with o as (select id from orgs where slug = 'northem')
insert into org_domains (host, org_id, app, division_id, is_primary)
select 'sstv.northem.group', o.id, 'division', (select id from divisions where org_id = o.id and slug = 'sstv'), true
from o
on conflict (host) do nothing;
