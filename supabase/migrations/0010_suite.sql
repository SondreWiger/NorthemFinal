-- Northem Suite: any company can run its own org on the portal and get
-- Screenplay Studio, Graphite, Cinderra and Philia with one account.
--
-- The portal is the identity hub. Each app signs people in with a short-lived
-- assertion the portal signs (see packages/core/src/suite.ts and SUITE.md) and
-- makes one workspace per org on its side. These tables record which apps an
-- org uses and who has opened which app, so the portal can show it.

-- Which suite apps an org has turned on. No row means on (the default), so a
-- new org gets every app without a write per app.
create table if not exists org_apps (
  org_id uuid not null references orgs(id) on delete cascade,
  app text not null check (app in ('screenplay_studio', 'graphite', 'cinderra', 'philia', 'castingcall')),
  enabled boolean not null default true,
  -- The org's workspace in that app, reported back by the app (company id,
  -- workspace id, server id). Informational: the apps key on the org id.
  external_id text,
  external_url text,
  settings jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (org_id, app)
);
drop trigger if exists org_apps_updated on org_apps;
create trigger org_apps_updated before update on org_apps for each row execute function set_updated_at();

alter table org_apps enable row level security;
drop policy if exists org_apps_read on org_apps;
create policy org_apps_read on org_apps for select using (my_org_role(org_id) is not null);
drop policy if exists org_apps_write on org_apps;
create policy org_apps_write on org_apps for all
  using (org_role_at_least(org_id, 'admin')) with check (org_role_at_least(org_id, 'admin'));

-- Who has signed in to which app through the portal. Written by the server
-- with the service role on every hand-off; people read their own rows.
create table if not exists suite_links (
  user_id uuid not null references auth.users(id) on delete cascade,
  app text not null,
  org_id uuid references orgs(id) on delete set null,
  first_at timestamptz not null default now(),
  last_at timestamptz not null default now(),
  primary key (user_id, app)
);
alter table suite_links enable row level security;
drop policy if exists suite_links_read on suite_links;
create policy suite_links_read on suite_links for select using (user_id = auth.uid());

-- Projects can link to Philia channels too.
alter table project_links drop constraint if exists project_links_provider_check;
do $$ begin
  alter table project_links add constraint project_links_provider_check
  check (provider in ('screenplay_studio', 'graphite', 'cinderra', 'castingcall', 'philia', 'github', 'other'));
exception when duplicate_object or duplicate_table then null; end $$;

-- Self-serve: a signed-in person sets up their company. They become its
-- owner; seed_role_permissions runs from the orgs insert trigger. Capped at
-- five owned orgs a person so the form can't be used to fill the table.
create or replace function create_company(p_name text, p_slug text) returns orgs
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  o orgs;
  v_slug text := lower(trim(p_slug));
  v_name text := trim(p_name);
begin
  if me is null then raise exception 'sign in first'; end if;
  if char_length(v_name) not between 2 and 80 then raise exception 'name must be 2 to 80 characters'; end if;
  if v_slug !~ '^[a-z0-9][a-z0-9-]{1,40}$' then raise exception 'use 2 to 41 lowercase letters, digits or dashes'; end if;
  if v_slug in ('northem', 'admin', 'portal', 'www', 'api', 'app', 'apps', 'suite', 'start', 'login') then
    raise exception 'that address is taken';
  end if;
  if (select count(*) from org_members where user_id = me and role = 'owner') >= 5 then
    raise exception 'you already own five companies';
  end if;
  if exists (select 1 from orgs where orgs.slug = v_slug) then raise exception 'that address is taken'; end if;

  insert into orgs (slug, name, plan, branding)
    values (v_slug, v_name, 'suite', jsonb_build_object('product_name', v_name))
    returning * into o;
  -- The caller isn't a member yet, so the membership guard would refuse them.
  -- This transaction-local flag lets exactly this first owner through.
  perform set_config('northem.bootstrap_org', o.id::text, true);
  insert into org_members (org_id, user_id, role, title) values (o.id, me, 'owner', 'Founder');
  insert into chat_channels (org_id, kind, name, topic, min_org_role, created_by)
    values (o.id, 'channel', 'general', 'Everyone at ' || v_name, 'guest', me);
  insert into org_apps (org_id, app) values
    (o.id, 'screenplay_studio'), (o.id, 'graphite'), (o.id, 'cinderra'), (o.id, 'philia')
    on conflict do nothing;
  return o;
end $$;
revoke all on function create_company(text, text) from public, anon;
grant execute on function create_company(text, text) to authenticated;

-- Let create_company's first owner through the membership guard. The flag is
-- transaction-local (set_config(..., true)) and only matches that new org.
create or replace function org_members_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  actor org_role;
  owners int;
begin
  if auth.uid() is null then return coalesce(new, old); end if;
  if tg_op = 'INSERT' and new.user_id = auth.uid() and new.role = 'owner'
     and current_setting('northem.bootstrap_org', true) = new.org_id::text
     and not exists (select 1 from org_members where org_id = new.org_id) then
    return new;
  end if;
  actor := my_org_role(coalesce(new.org_id, old.org_id));

  if tg_op = 'DELETE' and old.user_id = auth.uid() and old.role <> 'owner' then return old; end if;

  if tg_op in ('INSERT', 'UPDATE') and new.user_id = auth.uid() and exists (
       select 1 from invites i
       where i.org_id = new.org_id and lower(i.email::text) = lower(coalesce(auth.jwt()->>'email', ''))
         and i.accepted_at is null and i.revoked_at is null and i.expires_at > now()
         and (i.org_role >= new.role or (tg_op = 'UPDATE' and new.role = old.role))) then
    return new;
  end if;

  if actor is null then raise exception 'not a member of this org'; end if;
  if actor <> 'owner' then
    if tg_op in ('UPDATE', 'DELETE') and old.role >= actor then
      raise exception 'you cannot change someone at or above your own role';
    end if;
    if tg_op in ('INSERT', 'UPDATE') and new.role >= actor then
      raise exception 'you cannot grant a role at or above your own';
    end if;
  end if;

  if tg_op in ('UPDATE', 'DELETE') and old.role = 'owner'
     and (tg_op = 'DELETE' or new.role <> 'owner' or new.status <> 'active') then
    select count(*) into owners from org_members
      where org_id = old.org_id and role = 'owner' and status = 'active';
    if owners <= 1 then raise exception 'an org needs at least one owner'; end if;
  end if;
  if tg_op = 'UPDATE' and (new.org_id <> old.org_id or new.user_id <> old.user_id) then
    raise exception 'membership cannot be moved';
  end if;
  return coalesce(new, old);
end $$;

-- The orgs a person belongs to, for the company switcher.
create or replace function my_orgs() returns table (id uuid, slug citext, name text, role org_role, logo_url text)
language sql stable security definer set search_path = public as $$
  select o.id, o.slug, o.name, m.role, o.branding->>'logo_url'
  from org_members m join orgs o on o.id = m.org_id
  where m.user_id = auth.uid() and m.status = 'active'
  order by o.name;
$$;
revoke all on function my_orgs() from public, anon;
grant execute on function my_orgs() to authenticated;
