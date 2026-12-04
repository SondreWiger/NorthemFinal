-- Meg (meg.northem.group): Sondre's private dashboard for the rules, the habit
-- year grids, the training plan and the goal (Delta or 330 skvadron).
--
-- Private by design: every row belongs to its user AND that user's email must be
-- in me_owners. The app checks the same thing, but the database is the real lock,
-- so nobody else can read or write these tables even with a valid sign-in.

create table if not exists me_owners (email text primary key check (email = lower(email)));
alter table me_owners enable row level security;   -- no policies: only me_is_owner() reads it
insert into me_owners (email) values ('sondre@northem.no') on conflict do nothing;

create or replace function me_is_owner() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from auth.users u join me_owners o on o.email = lower(u.email)
    where u.id = auth.uid()
  );
$$;
revoke all on function me_is_owner() from public;
grant execute on function me_is_owner() to authenticated;

create table if not exists me_profile (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  goal text not null default 'begge' check (goal in ('delta', '330', 'begge')),
  plan_start date not null default current_date,
  updated_at timestamptz not null default now()
);

create table if not exists me_habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  slug text not null,
  name text not null,
  color text not null default '#ff5a1f',
  weekly_target int check (weekly_target between 1 and 7),
  sort int not null default 0,
  archived boolean not null default false,
  unique (user_id, slug)
);

-- No row = not done. 'none' is the X: no data for that day.
create table if not exists me_checks (
  habit_id uuid not null references me_habits(id) on delete cascade,
  day date not null,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  state text not null check (state in ('done', 'part', 'none')),
  updated_at timestamptz not null default now(),
  primary key (habit_id, day)
);
create index if not exists me_checks_user_day on me_checks (user_id, day);

-- One row per day: sleep (rule 1), school (rule 2) and a note.
create table if not exists me_days (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  day date not null,
  bed_at time,
  up_at time,
  school_min int check (school_min between 0 and 960),
  phone_free boolean,
  note text check (char_length(note) <= 4000),
  primary key (user_id, day)
);

create table if not exists me_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  day date not null,
  kind text not null check (kind in ('lop', 'styrke', 'svom', 'klatring', 'annet')),
  minutes int check (minutes between 0 and 600),
  km numeric(6, 2) check (km >= 0),
  plan_key text,
  note text check (char_length(note) <= 2000),
  created_at timestamptz not null default now()
);
create index if not exists me_sessions_user_day on me_sessions (user_id, day desc);

-- Test results against the admission standards (metric keys live in the app).
create table if not exists me_tests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  day date not null,
  metric text not null check (metric ~ '^[a-z0-9_]{2,40}$'),
  value numeric(10, 2) not null,
  note text check (char_length(note) <= 500),
  created_at timestamptz not null default now()
);
create index if not exists me_tests_user_metric on me_tests (user_id, metric, day desc);

-- Rule 7: the Sunday status. week = the Monday of that week.
create table if not exists me_reports (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  week date not null,
  sleep int check (sleep between 1 and 10),
  training int check (training between 1 and 10),
  school int check (school between 1 and 10),
  relationship int check (relationship between 1 and 10),
  motivation int check (motivation between 1 and 10),
  note text check (char_length(note) <= 4000),
  updated_at timestamptz not null default now(),
  primary key (user_id, week)
);

do $$ declare t text; begin
  foreach t in array array['me_profile', 'me_habits', 'me_checks', 'me_days', 'me_sessions', 'me_tests', 'me_reports'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists own_rows on %I', t);
    execute format('create policy own_rows on %I for all to authenticated using (user_id = auth.uid() and me_is_owner()) with check (user_id = auth.uid() and me_is_owner())', t);
    execute format('revoke all on %I from anon', t);
  end loop;
end $$;

-- A check must point at the caller's own habit.
create or replace function me_checks_guard() returns trigger language plpgsql as $$
begin
  if not exists (select 1 from me_habits h where h.id = new.habit_id and h.user_id = new.user_id) then
    raise exception 'habit does not belong to this user';
  end if;
  return new;
end $$;
drop trigger if exists me_checks_guard on me_checks;
create trigger me_checks_guard before insert or update on me_checks for each row execute function me_checks_guard();
