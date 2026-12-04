-- Meg v2: food, addictions, social log, screen time, and the phone policy the
-- iPhone app reads (dumb-phone hours). Same lock as 0017: own rows + me_is_owner().

alter table me_days add column if not exists water int check (water between 0 and 40);
alter table me_days add column if not exists mood int check (mood between 1 and 5);
alter table me_days add column if not exists energy int check (energy between 1 and 5);
alter table me_days add column if not exists screen_min int check (screen_min between 0 and 1440);
alter table me_days add column if not exists pickups int check (pickups between 0 and 2000);

create table if not exists me_meals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  day date not null,
  at time,
  kind text not null check (kind in ('frokost', 'lunsj', 'middag', 'kvelds', 'snack')),
  what text not null check (char_length(what) between 1 and 300),
  quality text not null default 'ok' check (quality in ('bra', 'ok', 'soppel')),
  protein_g int check (protein_g between 0 and 300),
  created_at timestamptz not null default now()
);
create index if not exists me_meals_user_day on me_meals (user_id, day desc);

create table if not exists me_addictions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  color text not null default '#8b6cff',
  clean_since timestamptz not null default now(),
  best_days int not null default 0,
  sort int not null default 0,
  archived boolean not null default false,
  created_at timestamptz not null default now()
);

-- 'urge' = a craving you rode out, 'relapse' = it won. A relapse resets clean_since in the app.
create table if not exists me_addiction_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  addiction_id uuid not null references me_addictions(id) on delete cascade,
  at timestamptz not null default now(),
  kind text not null check (kind in ('urge', 'relapse')),
  intensity int check (intensity between 1 and 5),
  trigger text check (char_length(trigger) <= 80),
  note text check (char_length(note) <= 1000)
);
create index if not exists me_addiction_events_user_at on me_addiction_events (user_id, at desc);

create table if not exists me_social (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  day date not null,
  kind text not null check (kind in ('kjaereste', 'venner', 'familie', 'oppfolging', 'annet')),
  who text check (char_length(who) <= 120),
  minutes int check (minutes between 0 and 1440),
  quality int check (quality between 1 and 5),
  planned boolean not null default false,
  note text check (char_length(note) <= 1000),
  created_at timestamptz not null default now()
);
create index if not exists me_social_user_day on me_social (user_id, day desc);

-- The phone policy. The iPhone app reads this and shields apps in the window.
create table if not exists me_device (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  dumb_from time not null default '21:15',
  dumb_until time not null default '07:15',
  strict int not null default 2 check (strict between 1 and 3),
  nag_minutes int not null default 10 check (nag_minutes between 2 and 120),
  deny_app_removal boolean not null default true,
  allow_note text check (char_length(allow_note) <= 500),
  updated_at timestamptz not null default now()
);

-- What the phone reports back: shield started/ended, thresholds hit, policy changes.
create table if not exists me_device_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  at timestamptz not null default now(),
  kind text not null check (kind ~ '^[a-z_]{2,40}$'),
  detail jsonb not null default '{}'
);
create index if not exists me_device_events_user_at on me_device_events (user_id, at desc);

do $$ declare t text; begin
  foreach t in array array['me_meals', 'me_addictions', 'me_addiction_events', 'me_social', 'me_device', 'me_device_events'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists own_rows on %I', t);
    execute format('create policy own_rows on %I for all to authenticated using (user_id = auth.uid() and me_is_owner()) with check (user_id = auth.uid() and me_is_owner())', t);
    execute format('revoke all on %I from anon', t);
  end loop;
end $$;

create or replace function me_addiction_events_guard() returns trigger language plpgsql as $$
begin
  if not exists (select 1 from me_addictions a where a.id = new.addiction_id and a.user_id = new.user_id) then
    raise exception 'addiction does not belong to this user';
  end if;
  return new;
end $$;
drop trigger if exists me_addiction_events_guard on me_addiction_events;
create trigger me_addiction_events_guard before insert or update on me_addiction_events for each row execute function me_addiction_events_guard();
