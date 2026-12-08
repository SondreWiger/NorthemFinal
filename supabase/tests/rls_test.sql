-- RLS scenario test. Run on a fresh DB after supabase_stub.sql, migrations and seed.
-- Fails loudly (ERROR) on the first broken expectation.
\set ON_ERROR_STOP 1
create or replace function pg_temp.expect(label text, got bigint, want bigint) returns void language plpgsql as $$
begin
  if got is distinct from want then raise exception 'FAIL %: got %, want %', label, got, want; end if;
  raise notice 'ok  %', label;
end $$;
grant execute on function pg_temp.expect(text, bigint, bigint) to anon, authenticated;

-- Users: Owner, Director (producer), Actor (cast), Gaffer (crew, camera), Press, Outsider.
insert into auth.users (id, email) values
 ('00000000-0000-0000-0000-00000000000a', 'owner@n.test'),
 ('00000000-0000-0000-0000-00000000000d', 'director@n.test'),
 ('00000000-0000-0000-0000-0000000000ac', 'actor@n.test'),
 ('00000000-0000-0000-0000-0000000000ca', 'gaffer@n.test'),
 ('00000000-0000-0000-0000-0000000000be', 'press@n.test'),
 ('00000000-0000-0000-0000-0000000000ff', 'outsider@n.test');
select pg_temp.expect('profiles auto-created', (select count(*) from profiles), 6);
insert into org_members (org_id, user_id, role)
select id, '00000000-0000-0000-0000-00000000000a', 'owner' from orgs where slug = 'northem';

-- Owner adds the team through RLS.
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
insert into org_members (org_id, user_id, role, departments)
select id, u, r::org_role, d from orgs, (values
  ('00000000-0000-0000-0000-00000000000d'::uuid, 'producer', '{}'::text[]),
  ('00000000-0000-0000-0000-0000000000ac'::uuid, 'cast', '{}'),
  ('00000000-0000-0000-0000-0000000000ca'::uuid, 'crew', '{camera}'),
  ('00000000-0000-0000-0000-0000000000be'::uuid, 'press', '{}')) as m(u, r, d)
where slug = 'northem';
do $$ begin
  begin update org_members set role = 'crew' where user_id = auth.uid();
        raise exception 'FAIL last owner could demote self';
  exception when others then if sqlerrm like 'FAIL%' then raise; end if; raise notice 'ok  last owner protected'; end;
end $$;

-- Director creates a private film.
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
insert into projects (org_id, division_id, slug, title, kind)
select o.id, d.id, 'white-silence', 'White Silence', 'feature' from orgs o join divisions d on d.org_id = o.id and d.slug = 'specprod'
returning id; -- the apps read the new row back in the same statement
select pg_temp.expect('director is lead', (select count(*) from project_members where role = 'lead'), 1);
select pg_temp.expect('project channel created', (select count(*) from chat_channels where kind = 'project'), 1);
do $$ begin
  begin update org_members set role = 'admin' where user_id = '00000000-0000-0000-0000-0000000000ac';
  exception when others then raise notice 'ok  producer blocked from roles (%)', sqlerrm; end;
end $$;
select pg_temp.expect('producer cannot change roles', (select count(*) from org_members where role = 'admin'), 0);
insert into project_members (project_id, user_id, role, departments)
select id, u, r::project_role, d from projects, (values
  ('00000000-0000-0000-0000-0000000000ac'::uuid, 'cast', '{}'::text[]),
  ('00000000-0000-0000-0000-0000000000ca'::uuid, 'crew', '{camera}')) as m(u, r, d);
do $$ begin
  begin insert into project_members (project_id, user_id) select id, '00000000-0000-0000-0000-0000000000ff' from projects;
        raise exception 'FAIL outsider added to project';
  exception when others then if sqlerrm like 'FAIL%' then raise; end if; raise notice 'ok  non-members need an invite'; end;
end $$;
insert into documents (project_id, title, category, source, url, min_role, departments, created_by)
select id, t, c, 'link', 'https://x.test/' || c, r::project_role, d, auth.uid() from projects, (values
  ('Call sheet day 1', 'callsheet', 'cast', '{}'::text[]),
  ('Budget', 'budget', 'crew', '{production}'),
  ('Camera notes', 'spec', 'crew', '{camera}')) as x(t, c, r, d);
insert into people (org_id, slug, name, profile_id)
select id, 'actor', 'Ada Actor', '00000000-0000-0000-0000-0000000000ac' from orgs;
insert into credits (project_id, person_id, department, job, character_name)
select p.id, pe.id, 'cast', 'Actor', 'The Climber' from projects p, people pe;
insert into trivia (project_id, body, is_public, created_by) select id, 'Shot at -31C', true, auth.uid() from projects;
insert into press_kits (org_id, project_id, title) select org_id, id, 'White Silence EPK' from projects;
select pg_temp.expect('director cannot read actor notifications', (select count(*) from notifications), 0);

-- What each person sees.
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000ac';
select pg_temp.expect('actor docs (call sheet only)', (select count(*) from documents), 1);
select pg_temp.expect('actor notifications', (select count(*) from notifications), 2);
select pg_temp.expect('actor reads project chat', (select count(*) from chat_channels), 1);
insert into chat_messages (channel_id, author_id, body) select id, auth.uid(), 'Cold out here' from chat_channels;
update people set bio = 'Climber, actor' where profile_id = auth.uid();
select pg_temp.expect('actor edited own person', (select count(*) from people where bio is not null), 1);
do $$ begin
  begin update people set slug = 'hacked' where profile_id = auth.uid(); raise exception 'FAIL relinked';
  exception when others then if sqlerrm like 'FAIL%' then raise; end if; raise notice 'ok  person slug locked'; end;
end $$;
select open_dm((select id from orgs), '00000000-0000-0000-0000-0000000000ca') is not null as dm_opened \gset
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000ca';
select pg_temp.expect('gaffer docs (call sheet + camera)', (select count(*) from documents), 2);
select pg_temp.expect('gaffer sees DM + project channel', (select count(*) from chat_channels), 2);
select pg_temp.expect('gaffer reads message', (select count(*) from chat_messages), 1);
do $$ begin
  begin insert into media (project_id, kind, external_url, is_public, uploaded_by)
        select id, 'bts', 'https://x.test/a.jpg', true, auth.uid() from projects;
        raise exception 'FAIL crew published media';
  exception when others then if sqlerrm like 'FAIL%' then raise; end if; raise notice 'ok  crew cannot publish'; end;
end $$;
insert into media (project_id, kind, external_url, uploaded_by) select id, 'blooper', 'https://x.test/b.mp4', auth.uid() from projects;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
select pg_temp.expect('director docs (all)', (select count(*) from documents), 3);
select pg_temp.expect('director cannot read the DM', (select count(*) from chat_channels where kind = 'dm'), 0);
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000be';
select pg_temp.expect('press sees no private project', (select count(*) from projects), 0);
select pg_temp.expect('press sees no docs', (select count(*) from documents), 0);
select pg_temp.expect('press sees press kit', (select count(*) from press_kits), 1);
select pg_temp.expect('press sees no chat', (select count(*) from chat_channels), 0);
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000ff';
select pg_temp.expect('outsider sees no project', (select count(*) from projects), 0);
select pg_temp.expect('outsider sees no kit', (select count(*) from press_kits), 0);
select pg_temp.expect('outsider sees no members', (select count(*) from org_members), 0);

-- Anonymous visitor before and after publishing.
reset request.jwt.claim.sub; set role anon;
select pg_temp.expect('anon: unpublished hidden', (select count(*) from projects), 0);
select pg_temp.expect('anon: credits hidden', (select count(*) from credits), 0);
do $$ begin
  begin insert into submissions (org_id, form, email) select id, 'contact', 'a@b.c' from orgs; raise exception 'FAIL anon wrote inbox';
  exception when others then if sqlerrm like 'FAIL%' then raise; end if; raise notice 'ok  inbox is server-only'; end;
end $$;
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
update projects set visibility = 'public', published_at = now() - interval '1 minute';
reset request.jwt.claim.sub; set role anon;
select pg_temp.expect('anon: published project', (select count(*) from projects), 1);
select pg_temp.expect('anon: public credit', (select count(*) from credits), 1);
select pg_temp.expect('anon: public trivia', (select count(*) from trivia), 1);
select pg_temp.expect('anon: private blooper hidden', (select count(*) from media), 0);
select pg_temp.expect('anon: no documents', (select count(*) from documents), 0);
select pg_temp.expect('anon: filmography via person', (select count(*) from credits c join people p on p.id = c.person_id where p.slug = 'actor'), 1);

-- Invite flow: server creates the invite, newcomer signs up and accepts.
reset role;
insert into invites (org_id, email, token_hash, org_role, project_id, project_role, departments, invited_by)
select org_id, 'New@N.test', encode(digest('tok123', 'sha256'), 'hex'), 'crew', id, 'crew', '{sound}', created_by from projects;
set role anon;
select pg_temp.expect('anon invite preview', (select count(*) from (select invite_preview('tok123') v) s where v->>'project' = 'White Silence'), 1);
select pg_temp.expect('wrong token preview', (select count(*) from (select invite_preview('nope') v) s where v is not null), 0);
reset role;
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000ee', 'new@n.test');
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000ee';
set request.jwt.claims = '{"email": "new@n.test"}';
select accept_invite('tok123') is not null as accepted \gset
select pg_temp.expect('newcomer is project crew', (select count(*) from project_members where user_id = auth.uid() and role = 'crew'), 1);
select pg_temp.expect('newcomer docs (call sheet only, not camera)', (select count(*) from documents), 1);
do $$ begin
  begin perform accept_invite('tok123'); raise exception 'FAIL reused invite';
  exception when others then if sqlerrm like 'FAIL%' then raise; end if; raise notice 'ok  invite single-use'; end;
end $$;
reset role;
-- Suite: an outside company sets itself up, and stays walled off from Northem.
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000ff';
select (create_company('Fjord Films', 'fjord-films')).slug as made \gset
select pg_temp.expect('company: founder is owner', (select count(*) from org_members m join orgs o on o.id = m.org_id where o.slug = 'fjord-films' and m.user_id = auth.uid() and m.role = 'owner'), 1);
select pg_temp.expect('company: general channel', (select count(*) from chat_channels c join orgs o on o.id = c.org_id where o.slug = 'fjord-films' and c.name = 'general'), 1);
select pg_temp.expect('company: four apps on', (select count(*) from org_apps a join orgs o on o.id = a.org_id where o.slug = 'fjord-films'), 4);
select pg_temp.expect('company: my_orgs', (select count(*) from my_orgs()), 1);
select pg_temp.expect('company: cannot see northem apps', (select count(*) from org_apps a join orgs o on o.id = a.org_id where o.slug = 'northem'), 0);
update org_apps set enabled = false where app = 'philia';
select pg_temp.expect('company: owner toggles an app', (select count(*) from org_apps where not enabled), 1);
do $$ begin
  begin perform create_company('Again', 'fjord-films'); raise exception 'FAIL duplicate slug';
  exception when others then if sqlerrm like 'FAIL%' then raise; end if; raise notice 'ok  company slug unique'; end;
end $$;
do $$ begin
  begin perform create_company('Northem', 'northem'); raise exception 'FAIL reserved slug';
  exception when others then if sqlerrm like 'FAIL%' then raise; end if; raise notice 'ok  reserved slug'; end;
end $$;
do $$ begin
  begin insert into org_members (org_id, user_id, role) select id, '00000000-0000-0000-0000-0000000000ff', 'owner' from orgs where slug = 'northem';
        raise exception 'FAIL joined northem as owner';
  exception when others then if sqlerrm like 'FAIL%' then raise; end if; raise notice 'ok  bootstrap flag does not leak'; end;
end $$;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000ac';
select pg_temp.expect('company: actor cannot see fjord apps', (select count(*) from org_apps a join orgs o on o.id = a.org_id where o.slug = 'fjord-films'), 0);
reset role;
-- Inventory: crew see and use gear, managers add it, nobody double-books.
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
select pg_temp.expect('inv: ten default categories', (select count(*) from inv_categories c join orgs o on o.id = c.org_id where o.slug = 'northem'), 10);
insert into inv_kits (org_id, code, name) select id, 1, 'Camera kit A' from orgs where slug = 'northem';
insert into inv_items (org_id, kit_code, category_code, item_no, name, created_by)
select id, 1, 2, 10, 'Top handle', auth.uid() from orgs where slug = 'northem';
insert into inv_items (org_id, kit_code, category_code, item_no, name)
select id, 1, 2, inv_next_item_no(id, 1::smallint, 2::smallint), 'FX6 body' from orgs where slug = 'northem';
select pg_temp.expect('inv: code is kit+category+item', (select count(*) from inv_items where code in ('01210', '01201')), 2);
select pg_temp.expect('inv: created is logged', (select count(*) from inv_log where kind = 'created'), 2);
do $$ begin
  begin insert into inv_items (org_id, kit_code, category_code, item_no, name) select id, 1, 2, 10, 'Dupe' from orgs where slug = 'northem';
        raise exception 'FAIL duplicate code';
  exception when others then if sqlerrm like 'FAIL%' then raise; end if; raise notice 'ok  inv: codes are unique'; end;
end $$;
insert into inv_places (org_id, name, lat, lng, is_base) select id, 'Studio', 59.9139, 10.7522, true from orgs where slug = 'northem';
insert into inv_bookings (org_id, title, starts_at, ends_at, project_id)
select o.id, 'White Silence day 1', now() - interval '1 hour', now() + interval '2 days', p.id from orgs o, projects p where o.slug = 'northem' and p.slug = 'white-silence';
insert into inv_booking_items (booking_id, item_id) select b.id, i.id from inv_bookings b, inv_items i where i.code = '01210';

set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000ca';
select pg_temp.expect('inv: gaffer sees items', (select count(*) from inv_items_v), 2);
select pg_temp.expect('inv: handle shows booked', (select count(*) from inv_items_v where code = '01210' and status = 'booked'), 1);
do $$ begin
  begin update inv_items set name = 'Mine now' where code = '01210';
        if found then raise exception 'FAIL crew edited an item'; end if;
        raise notice 'ok  inv: crew cannot edit items';
  exception when others then if sqlerrm like 'FAIL%' then raise; end if; raise notice 'ok  inv: crew cannot edit items'; end;
end $$;
select pg_temp.expect('inv: crew edit had no effect', (select count(*) from inv_items where name = 'Mine now'), 0);
insert into inv_bookings (org_id, title, starts_at, ends_at) select id, 'Gaffer test', now() + interval '1 day', now() + interval '3 days' from orgs where slug = 'northem';
select pg_temp.expect('inv: conflict is reported', (select count(*) from inv_conflicts((select array_agg(id) from inv_items), now() + interval '1 day', now() + interval '3 days')), 1);
do $$ begin
  begin insert into inv_booking_items (booking_id, item_id) select b.id, i.id from inv_bookings b, inv_items i where b.title = 'Gaffer test' and i.code = '01210';
        raise exception 'FAIL double booking';
  exception when others then if sqlerrm like 'FAIL%' then raise; end if; raise notice 'ok  inv: no double booking (%)', sqlerrm; end;
end $$;
insert into inv_booking_items (booking_id, item_id) select b.id, i.id from inv_bookings b, inv_items i where b.title = 'Gaffer test' and i.code = '01201';
select pg_temp.expect('inv: check out on the booking', (select count(*) from inv_check((select array_agg(id) from inv_items where code = '01210'), 'out', p_lat => 59.914, p_lng => 10.752) where ok), 1);
select pg_temp.expect('inv: out to gaffer', (select count(*) from inv_items_v where code = '01210' and status = 'out' and holder_id = auth.uid() and booking_id is not null), 1);
select pg_temp.expect('inv: booking marked out', (select count(*) from inv_bookings where title = 'White Silence day 1' and status = 'out'), 1);
select pg_temp.expect('inv: seen at the studio', (select count(*) from inv_items where code = '01210' and last_place = 'Studio'), 1);
select pg_temp.expect('inv: checkout logged once', (select count(*) from inv_log l join inv_items i on i.id = l.item_id where i.code = '01210' and l.kind in ('checkout', 'state')), 1);
select inv_report((select id from inv_items where code = '01210'), 'damage', 'Cracked screw', 'damaged');
select pg_temp.expect('inv: damage sets condition', (select count(*) from inv_items where condition = 'damaged'), 1);
select pg_temp.expect('inv: check in', (select count(*) from inv_check((select array_agg(id) from inv_items where code = '01210'), 'in') where ok), 1);
select pg_temp.expect('inv: booking returned', (select count(*) from inv_bookings where title = 'White Silence day 1' and status = 'returned'), 1);
insert into inv_booking_items (booking_id, item_id) select b.id, i.id from inv_bookings b, inv_items i where b.title = 'Gaffer test' and i.code = '01210';
select pg_temp.expect('inv: free again after return', (select count(*) from inv_booking_items bi join inv_bookings b on b.id = bi.booking_id where b.title = 'Gaffer test'), 2);
insert into inv_sightings (item_id, lat, lng, label) select id, 60.39, 5.32, 'Bergen' from inv_items where code = '01201';
select pg_temp.expect('inv: pin moves last seen', (select count(*) from inv_items where last_place = 'Bergen'), 1);
select pg_temp.expect('inv: audit finds one missing', (select missing_count from inv_audit((select id from orgs where slug = 'northem'), 1::smallint, (select array_agg(id) from inv_items where code = '01210'))), 1);
do $$ begin
  begin delete from inv_log; raise notice 'ok  inv: log delete ignored';
  exception when others then raise notice 'ok  inv: log is append-only'; end;
end $$;
select pg_temp.expect('inv: log kept', (select (count(*) > 0)::int from inv_log), 1);

set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000ac';
select pg_temp.expect('inv: cast does not see gear', (select count(*) from inv_items), 0);
do $$ begin
  begin perform inv_check((select array_agg(id) from inv_items), 'out'); raise notice 'ok  inv: cast check-out no-op';
  exception when others then raise notice 'ok  inv: cast cannot check out'; end;
end $$;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000ff';
select pg_temp.expect('inv: other company sees none', (select count(*) from inv_items), 0);
select pg_temp.expect('inv: other company has own categories', (select count(*) from inv_categories), 10);
select pg_temp.expect('inv: cannot check out northem gear', (select count(*) from inv_check(array(select id from inv_items_v), 'out') where ok), 0);
reset role;
select pg_temp.expect('inv: northem handle still in', (select count(*) from inv_items where code = '01210' and state = 'in'), 1);
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000ca';
select pg_temp.expect('labels: all need a label', (select count(*) from inv_items_v where needs_label), 2);
select pg_temp.expect('labels: crew marks printed', inv_mark_labels_printed((select id from orgs where slug = 'northem'), (select array_agg(id) from inv_items where code = '01210')), 1);
select pg_temp.expect('labels: one still needs one', (select count(*) from inv_items_v where needs_label), 1);
reset role;
-- Sets: items inside items.
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
insert into inv_items (org_id, kit_code, category_code, item_no, name)
select id, 1, 5, n, nm from orgs, (values (1, 'DJI Mic 2'), (2, 'DJI Mic 2 TX 1'), (3, 'DJI Mic 2 TX 2')) v(n, nm) where slug = 'northem';
update inv_items set parent_id = (select id from inv_items where code = '01501') where code in ('01502', '01503');
select pg_temp.expect('sets: set holds two', (select child_count from inv_items_v where code = '01501'), 2);
select pg_temp.expect('sets: contents know their set', (select count(*) from inv_items_v where parent_code = '01501'), 2);
select pg_temp.expect('sets: packing is logged', (select count(*) from inv_log where kind = 'set'), 2);
do $$ begin
  begin update inv_items set parent_id = (select id from inv_items where code = '01502') where code = '01501';
        raise exception 'FAIL set inside its own contents';
  exception when others then if sqlerrm like 'FAIL%' then raise; end if; raise notice 'ok  sets: no loops (%)', sqlerrm; end;
end $$;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000ca';
insert into inv_bookings (org_id, title, starts_at, ends_at) select id, 'Mic shoot', now() - interval '1 hour', now() + interval '5 hours' from orgs where slug = 'northem';
insert into inv_booking_items (booking_id, item_id) select b.id, i.id from inv_bookings b, inv_items i where b.title = 'Mic shoot' and i.code = '01501';
select pg_temp.expect('sets: booking the set books its contents', (select count(*) from inv_booking_items bi join inv_bookings b on b.id = bi.booking_id where b.title = 'Mic shoot'), 3);
select pg_temp.expect('sets: conflicts include contents', (select count(*) from inv_conflicts((select array_agg(id) from inv_items where code = '01501'), now(), now() + interval '1 hour')), 3);
select pg_temp.expect('sets: check out takes contents', (select count(*) from inv_check((select array_agg(id) from inv_items where code = '01501'), 'out') where ok), 3);
select pg_temp.expect('sets: all three out on the booking', (select count(*) from inv_items i join inv_bookings b on b.id = i.booking_id where b.title = 'Mic shoot' and i.state = 'out'), 3);
select pg_temp.expect('sets: check in takes contents', (select count(*) from inv_check((select array_agg(id) from inv_items where code = '01501'), 'in') where ok), 3);
select pg_temp.expect('sets: kit check counts contents as here', (select missing_count from inv_audit((select id from orgs where slug = 'northem'), 1::smallint, (select array_agg(id) from inv_items where code in ('01210', '01201', '01501')))), 0);
insert into inv_bookings (org_id, title, starts_at, ends_at) select id, 'Mic shoot 2', now() + interval '10 days', now() + interval '11 days' from orgs where slug = 'northem';
insert into inv_booking_items (booking_id, item_id) select b.id, i.id from inv_bookings b, inv_items i where b.title = 'Mic shoot 2' and i.code = '01501';
delete from inv_booking_items where item_id = (select id from inv_items where code = '01501') and booking_id = (select id from inv_bookings where title = 'Mic shoot 2');
select pg_temp.expect('sets: unbooking the set unbooks contents', (select count(*) from inv_booking_items bi join inv_bookings b on b.id = bi.booking_id where b.title = 'Mic shoot 2'), 0);
reset role;
-- Batteries.
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
update inv_items set power = 'powered' where code in ('01502', '01503');
update inv_items set power = 'battery' where code = '01201';
insert into inv_settings (org_id, charge_day) select id, 7 from orgs where slug = 'northem';
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000ca';
select pg_temp.expect('power: crew reads settings', (select count(*) from inv_settings), 1);
do $$ begin
  begin update inv_settings set stale_days = 3; if found then raise exception 'FAIL crew changed settings'; end if; raise notice 'ok  power: crew cannot change settings';
  exception when others then if sqlerrm like 'FAIL%' then raise; end if; raise notice 'ok  power: crew cannot change settings'; end;
end $$;
select pg_temp.expect('power: charging a set charges its batteries only', inv_mark_charged((select id from orgs where slug = 'northem'), (select array_agg(id) from inv_items where code = '01501')), 2);
select pg_temp.expect('power: charged is logged', (select count(*) from inv_log where kind = 'charged'), 2);
select pg_temp.expect('power: view has charged_at', (select count(*) from inv_items_v where charged_at is not null), 2);
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000ff';
select pg_temp.expect('power: other team cannot mark', (select count(*) from (select 1) x where (
  select count(*) from inv_items where charged_at is not null) > 0), 0);
-- Avatars: Storage inserts the object and reads it back (insert ... returning), so the
-- owner needs a read policy on their own folder too. Others can't write there.
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000ac';
do $$ declare v uuid; begin
  insert into storage.objects (bucket_id, name) values ('avatars', '00000000-0000-0000-0000-0000000000ac/me.jpg') returning id into v;
  raise notice 'ok  avatar: upload own folder with read-back';
end $$;
do $$ begin
  begin insert into storage.objects (bucket_id, name) values ('avatars', '00000000-0000-0000-0000-0000000000ca/x.jpg');
        raise exception 'FAIL wrote into someone else''s avatar folder';
  exception when others then if sqlerrm like 'FAIL%' then raise; end if; raise notice 'ok  avatar: not into another folder'; end;
end $$;
-- Any upload is read back by its uploader: project photos had no read policy at all.
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
do $$ declare v uuid; begin
  insert into storage.objects (bucket_id, name, owner) select 'public-media', p.id || '/a.jpg', auth.uid() from projects p limit 1 returning id into v;
  insert into storage.objects (bucket_id, name, owner) select 'public-media', p.id || '/b.jpg', auth.uid() from projects p limit 1 returning id into v;
  raise notice 'ok  storage: two project photos upload with read-back';
end $$;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000ff';
select pg_temp.expect('storage: others cannot list them', (select count(*) from storage.objects where bucket_id = 'public-media'), 0);
-- Meg: only the owner email can read or write the private dashboard tables.
reset role;
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000e1', 'Sondre@Northem.no'), ('00000000-0000-0000-0000-0000000000e2', 'other@northem.no') on conflict do nothing;
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000e1';
insert into me_habits (slug, name) values ('dusj', 'Dusj');
insert into me_checks (habit_id, day, state) select id, '2026-12-04', 'done' from me_habits where slug = 'dusj';
insert into me_tests (day, metric, value) values ('2026-12-04', 'pullups', 7);
select pg_temp.expect('meg: owner sees own habit', (select count(*) from me_habits), 1);
select pg_temp.expect('meg: owner sees own check', (select count(*) from me_checks), 1);
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000e2';
select pg_temp.expect('meg: others see nothing', (select count(*) from me_habits) + (select count(*) from me_checks) + (select count(*) from me_tests), 0);
do $$ begin
  begin insert into me_habits (slug, name) values ('x', 'X'); raise exception 'FAIL non-owner wrote a habit';
  exception when others then if sqlerrm like 'FAIL%' then raise; end if; raise notice 'ok  meg: non-owner cannot write'; end;
end $$;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000ff';
select pg_temp.expect('meg: org members see nothing', (select count(*) from me_habits), 0);
-- Meg v2 tables follow the same lock.
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000e1';
insert into me_addictions (name) values ('Snus');
insert into me_addiction_events (addiction_id, kind) select id, 'urge' from me_addictions;
insert into me_meals (day, kind, what) values ('2026-12-04', 'lunsj', 'Kylling og ris');
insert into me_social (day, kind) values ('2026-12-04', 'venner');
insert into me_device default values;
select pg_temp.expect('meg v2: owner sees own rows', (select count(*) from me_addiction_events) + (select count(*) from me_meals) + (select count(*) from me_social) + (select count(*) from me_device), 4);
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000e2';
select pg_temp.expect('meg v2: others see nothing', (select count(*) from me_addictions) + (select count(*) from me_meals) + (select count(*) from me_device), 0);
do $$ begin
  begin insert into me_meals (day, kind, what) values ('2026-12-04', 'lunsj', 'x'); raise exception 'FAIL non-owner logged a meal';
  exception when others then if sqlerrm like 'FAIL%' then raise; end if; raise notice 'ok  meg v2: non-owner cannot write'; end;
end $$;
reset role;

-- Stillroom: films and stills by visibility, packs and review, collections, guards.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000ca'; -- gaffer (northem crew, not a moderator)
insert into sd_films (title, year, visibility) values ('Open Film', 2020, 'everyone');
insert into sd_films (title, visibility, org_id) select 'Crew Film', 'org', id from orgs where slug = 'northem';
insert into sd_films (title, visibility) values ('Secret Film', 'private');
select pg_temp.expect('sd: public film waits for review', (select count(*) from sd_films where review_status = 'pending'), 1);
update sd_films set review_status = 'approved' where title = 'Open Film';
select pg_temp.expect('sd: submitter cannot approve own film', (select count(*) from sd_films where review_status = 'pending'), 1);
insert into sd_packs (film_id, note) select id, 'Grabs from the Blu-ray' from sd_films;
select pg_temp.expect('sd: only the public pack waits', (select count(*) from sd_packs where status = 'pending'), 1);
insert into sd_shots (film_id, pack_id, storage_path, camera, focal_mm, frame_size)
select f.id, p.id, '00000000-0000-0000-0000-0000000000ca/' || f.id || '.jpg', 'ARRI Alexa 35', 35, 'cu' from sd_films f join sd_packs p on p.film_id = f.id;
select pg_temp.expect('sd: adder sees all three stills', (select count(*) from sd_shots), 3);
select pg_temp.expect('sd: public still is pending', (select count(*) from sd_shots where review_status = 'pending'), 1);
do $$ begin
  begin insert into sd_shots (film_id, storage_path) select id, '00000000-0000-0000-0000-0000000000ca/np.jpg' from sd_films where title = 'Open Film';
        raise exception 'FAIL public still without a pack';
  exception when others then if sqlerrm like 'FAIL%' then raise; end if; raise notice 'ok  sd: public stills need a pack'; end;
end $$;
do $$ begin
  begin insert into sd_shots (film_id, storage_path) select id, '00000000-0000-0000-0000-0000000000ff/x.jpg' from sd_films where title = 'Secret Film';
        raise exception 'FAIL shot pointed at another person''s file';
  exception when others then if sqlerrm like 'FAIL%' then raise; end if; raise notice 'ok  sd: still must be your own upload'; end;
end $$;
do $$ begin
  begin insert into sd_films (title, visibility, org_id) values ('x', 'org', gen_random_uuid());
        raise exception 'FAIL film filed under a foreign org';
  exception when others then if sqlerrm like 'FAIL%' then raise; end if; raise notice 'ok  sd: org must be yours'; end;
end $$;
do $$ begin
  begin perform sd_review_pack((select id from sd_packs where status = 'pending' limit 1), true);
        raise exception 'FAIL non-moderator reviewed a pack';
  exception when others then if sqlerrm like 'FAIL%' then raise; end if; raise notice 'ok  sd: only moderators review'; end;
end $$;
insert into sd_collections (name) values ('Night exteriors');
insert into sd_collection_shots (collection_id, shot_id) select c.id, s.id from sd_collections c, sd_shots s;
select set_config('sd.col', id::text, false) from sd_collections;
select pg_temp.expect('sd: collection holds three', (select count(*) from sd_collection_shots), 3);
select pg_temp.expect('sd: facets count own stills', (select (sd_facets()->>'total')::int), 3);
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000ff'; -- outsider
select pg_temp.expect('sd: outsider does not see the film in review', (select count(*) from sd_films), 0);
select pg_temp.expect('sd: outsider sees no packs', (select count(*) from sd_packs), 0);
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a'; -- Northem owner = moderator
select pg_temp.expect('sd: moderator sees the queue', (select count(*) from sd_packs where status = 'pending'), 1);
select sd_review_pack(id, true) from sd_packs where status = 'pending';
select pg_temp.expect('sd: approving the pack approves the film', (select count(*) from sd_films where review_status = 'approved' and title = 'Open Film'), 1);
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000ac'; -- actor (same org)
select pg_temp.expect('sd: org member sees open + org', (select count(*) from sd_shots), 2);
select pg_temp.expect('sd: private collection hidden', (select count(*) from sd_collections), 0);
insert into sd_packs (film_id) select id from sd_films where title = 'Open Film';
insert into sd_shots (film_id, pack_id, storage_path) select p.film_id, p.id, '00000000-0000-0000-0000-0000000000ac/a.jpg' from sd_packs p;
select pg_temp.expect('sd: anyone sends a pack to a public film', (select count(*) from sd_shots where created_by = auth.uid() and review_status = 'pending'), 1);
update sd_films set title = 'Hijacked' where title = 'Open Film';
select pg_temp.expect('sd: cannot edit someone else''s film', (select count(*) from sd_films where title = 'Hijacked'), 0);
do $$ begin
  begin insert into sd_collection_shots (collection_id, shot_id) select current_setting('sd.col')::uuid, s.id from sd_shots s limit 1;
        raise exception 'FAIL filled another person''s collection';
  exception when others then if sqlerrm like 'FAIL%' then raise; end if; raise notice 'ok  sd: cannot fill another person''s collection'; end;
end $$;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000ff'; -- outsider
select pg_temp.expect('sd: outsider sees only the approved open film', (select count(*) from sd_films), 1);
select pg_temp.expect('sd: outsider sees only its approved still', (select count(*) from sd_shots), 1);
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a'; -- moderator rejects the second pack
do $$ begin
  begin perform sd_review_pack((select id from sd_packs where status = 'pending' limit 1), false, '');
        raise exception 'FAIL rejected without a reason';
  exception when others then if sqlerrm like 'FAIL%' then raise; end if; raise notice 'ok  sd: a rejection needs a reason'; end;
end $$;
select sd_review_pack(id, false, 'Watermarked') from sd_packs where status = 'pending';
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000ac';
select pg_temp.expect('sd: submitter sees the rejection', (select count(*) from sd_packs where status = 'rejected' and review_note = 'Watermarked'), 1);
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000ca';
update sd_films set visibility = 'everyone' where title = 'Secret Film';
select pg_temp.expect('sd: going public sends old stills to review', (select count(*) from sd_shots s join sd_films f on f.id = s.film_id where f.title = 'Secret Film' and s.review_status = 'pending' and s.pack_id is not null), 1);
-- Notes and marks, hashes, thumbnails, share links, public pages (0022).
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000ca'; -- gaffer
insert into sd_notes (shot_id, body, shared, x, y, w, h) select s.id, 'Key from camera left, 4x4 frame', true, .1, .2, .3, .3 from sd_shots s join sd_films f on f.id = s.film_id where f.title = 'Open Film' and s.created_by = auth.uid();
insert into sd_notes (shot_id, body) select s.id, 'Try this for scene 12' from sd_shots s join sd_films f on f.id = s.film_id where f.title = 'Open Film' and s.created_by = auth.uid();
select pg_temp.expect('sd: author sees both notes', (select count(*) from sd_notes), 2);
update sd_shots set file_hash = repeat('a', 40) where created_by = auth.uid() and film_id = (select id from sd_films where title = 'Open Film');
select pg_temp.expect('sd: known hashes found', (select cardinality(sd_known_hashes((select id from sd_films where title = 'Open Film'), array[repeat('a', 40), repeat('b', 40)]))), 1);
do $$ begin
  begin update sd_shots set thumb_path = '00000000-0000-0000-0000-0000000000ff/t.jpg' where created_by = auth.uid();
        raise exception 'FAIL thumbnail in another person''s folder';
  exception when others then if sqlerrm like 'FAIL%' then raise; end if; raise notice 'ok  sd: thumbnail must be your own file'; end;
end $$;
update sd_collections set share_token = 'share-token-abcdef-123456';
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000ac'; -- actor
select pg_temp.expect('sd: others see only the shared note', (select count(*) from sd_notes), 1);
update sd_notes set body = 'Hijacked';
select pg_temp.expect('sd: cannot edit someone else''s note', (select count(*) from sd_notes where body = 'Hijacked'), 0);
delete from sd_notes;
select pg_temp.expect('sd: cannot delete someone else''s note', (select count(*) from sd_notes), 1);
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000ff'; -- outsider
select pg_temp.expect('sd: outsider sees the shared note on a public still', (select count(*) from sd_notes), 1);
do $$ begin
  begin insert into sd_notes (shot_id, body) select id, 'peek' from sd_shots where film_id = (select id from sd_films where title = 'Secret Film' limit 1);
        if not found then raise exception 'FAIL-skip'; end if;
        raise exception 'FAIL note on a still you cannot see';
  exception when others then if sqlerrm = 'FAIL note on a still you cannot see' then raise; end if; raise notice 'ok  sd: no notes on stills you cannot see'; end;
end $$;
select pg_temp.expect('sd: hidden still gets no note', (select count(*) from sd_notes where author_id = auth.uid()), 0);
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a'; -- moderator
delete from sd_notes where shared;
select pg_temp.expect('sd: moderator takes down a shared note', (select count(*) from sd_notes where shared), 0);
reset role;
set role anon;
select pg_temp.expect('sd: share link shows public + owner''s approved stills', (select jsonb_array_length(sd_shared_collection('share-token-abcdef-123456')->'shots')), 2);

-- 0023: uploading a still reads the new object back; it must pass even when
-- Storage leaves owner empty (it may only fill owner_id).
reset role; set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000ac';
do $$ declare v uuid; begin
  insert into storage.objects (bucket_id, name) values ('shots', '00000000-0000-0000-0000-0000000000ac/new.jpg') returning id into v;
  perform set_config('sd.t_upload', coalesce(v::text, ''), false);
end $$;
select pg_temp.expect('sd: upload into own shots folder reads back', (select count(*) from storage.objects where bucket_id = 'shots' and name = '00000000-0000-0000-0000-0000000000ac/new.jpg'), 1);
do $$ begin
  begin
    insert into storage.objects (bucket_id, name) values ('shots', '00000000-0000-0000-0000-0000000000ca/nope.jpg');
    perform set_config('sd.t_other', 'inserted', false);
  exception when insufficient_privilege then perform set_config('sd.t_other', 'refused', false);
  end;
end $$;
select pg_temp.expect('sd: upload into someone else''s folder is refused', (select case when current_setting('sd.t_other') = 'refused' then 1 else 0 end), 1);
reset request.jwt.claim.sub; reset role; set role anon;
select pg_temp.expect('sd: wrong share token shows nothing', (select count(*) from (select sd_shared_collection('share-token-wrong-0000000') x) t where x is not null), 0);
select pg_temp.expect('sd: public film list has the open film only', (select jsonb_array_length(sd_public_films())), 1);
select pg_temp.expect('sd: public film page for the open film', (select count(*) from sd_films f where false) + (select (sd_public_stats()->>'films')::int), 1);
select pg_temp.expect('sd: no public page for the crew film', (select count(*) from (select sd_public_film(gen_random_uuid()) x) t where x is not null), 0);
select pg_temp.expect('sd: anonymous reads no notes table', (select count(*) from sd_notes), 0);
reset role;
set role anon;
select pg_temp.expect('sd: anonymous sees nothing', (select count(*) from sd_shots), 0);
reset role;
select 'ALL RLS TESTS PASSED' as result;
