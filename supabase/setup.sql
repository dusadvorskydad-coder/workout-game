-- Celá databáze hry. V Supabase: SQL Editor -> New query -> vložit celý soubor -> Run.
-- Dá se spustit i opakovaně, uložená data zůstanou.

-- Hráči. Každý má jednu přezdívku, která se nesmí opakovat (bez ohledu na velikost písmen).
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nickname text not null check (char_length(btrim(nickname)) between 2 and 20),
  created_at timestamptz not null default now()
);

create unique index if not exists profiles_nickname_unique on public.profiles (lower(btrim(nickname)));

-- Výsledky. Hodnota je počet opakování, nebo čas v milisekundách.
create table if not exists public.results (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  spot_id text not null check (char_length(spot_id) between 1 and 64),
  challenge_id text not null check (char_length(challenge_id) between 1 and 64),
  value integer not null check (value > 0 and value < 100000000),
  verified boolean not null default false,
  created_at timestamptz not null default now()
);

-- Kdy byl dodán výsledek zapsaný bez připojení (u běžných je prázdné).
alter table public.results add column if not exists synced_at timestamptz;

create index if not exists results_board on public.results (spot_id, challenge_id, created_at);

-- Pravidla přístupu: číst může každý, zapisovat jen přihlášený hráč sám za sebe.
alter table public.profiles enable row level security;
alter table public.results enable row level security;

drop policy if exists "profiles: cist muze kazdy" on public.profiles;
create policy "profiles: cist muze kazdy" on public.profiles
  for select using (true);
drop policy if exists "profiles: zalozit jen svuj" on public.profiles;
create policy "profiles: zalozit jen svuj" on public.profiles
  for insert to authenticated with check (id = (select auth.uid()));
drop policy if exists "profiles: upravit jen svuj" on public.profiles;
create policy "profiles: upravit jen svuj" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

drop policy if exists "results: cist muze kazdy" on public.results;
create policy "results: cist muze kazdy" on public.results
  for select using (true);
drop policy if exists "results: zapsat jen za sebe" on public.results;
create policy "results: zapsat jen za sebe" on public.results
  for insert to authenticated with check (user_id = (select auth.uid()));

-- Oprávnění. U výsledků smí klient poslat jen čtyři sloupce; hráče a čas
-- zápisu doplní databáze, takže je nejde podvrhnout. Výsledky nejdou měnit ani mazat.
revoke all on public.profiles, public.results from anon, authenticated;
grant select on public.profiles, public.results to anon, authenticated;
-- Úprava sloupce id je povolená jen kvůli způsobu, jakým Supabase posílá upsert;
-- změnit ho na cizí hodnotu nedovolí pravidlo výše.
grant insert (id, nickname), update (id, nickname) on public.profiles to authenticated;
grant insert (spot_id, challenge_id, value, verified) on public.results to authenticated;


-- ---------- Profily: avatar ----------
alter table public.profiles add column if not exists avatar jsonb not null default '{}'::jsonb
  check (pg_column_size(avatar) < 2000);
grant update (avatar) on public.profiles to authenticated;

-- Pomocná funkce: čas aktualizace.
create or replace function public.set_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at = now(); return new; end $$;

-- ---------- Check-iny (jeden za den na hřišti) ----------
create table if not exists public.checkins (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  spot_id text not null check (char_length(spot_id) between 1 and 64),
  day date not null default ((now() at time zone 'Europe/Prague')::date),
  created_at timestamptz not null default now(),
  unique (user_id, spot_id, day)
);
alter table public.checkins enable row level security;
-- Kdo kde byl, vidí jen on sám.
drop policy if exists "checkins: cist jen svoje" on public.checkins;
create policy "checkins: cist jen svoje" on public.checkins
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "checkins: zapsat jen za sebe" on public.checkins;
create policy "checkins: zapsat jen za sebe" on public.checkins
  for insert to authenticated with check (user_id = (select auth.uid()));
revoke all on public.checkins from anon, authenticated;
grant select on public.checkins to authenticated;
grant insert (spot_id) on public.checkins to authenticated;

-- ---------- Hodnocení stavu hřiště 0–5 hvězd ----------
create table if not exists public.ratings (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  spot_id text not null check (char_length(spot_id) between 1 and 64),
  stars smallint not null check (stars between 0 and 5),
  updated_at timestamptz not null default now(),
  primary key (user_id, spot_id)
);
create or replace trigger ratings_updated before update on public.ratings
  for each row execute function public.set_updated_at();
alter table public.ratings enable row level security;
drop policy if exists "ratings: cist muze kazdy" on public.ratings;
create policy "ratings: cist muze kazdy" on public.ratings for select using (true);
drop policy if exists "ratings: zapsat jen za sebe" on public.ratings;
create policy "ratings: zapsat jen za sebe" on public.ratings
  for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists "ratings: upravit jen svoje" on public.ratings;
create policy "ratings: upravit jen svoje" on public.ratings
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.ratings from anon, authenticated;
grant select on public.ratings to anon, authenticated;
grant insert (user_id, spot_id, stars), update (user_id, spot_id, stars) on public.ratings to authenticated;

-- ---------- Fotky hřišť ----------
create table if not exists public.photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  spot_id text not null check (char_length(spot_id) between 1 and 64),
  path text not null check (char_length(path) < 200),
  report_count integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists photos_spot on public.photos (spot_id, created_at desc);
alter table public.photos enable row level security;
-- Po třech nahlášeních se fotka skryje (autor ji vidí dál).
drop policy if exists "photos: cist neskryte" on public.photos;
create policy "photos: cist neskryte" on public.photos
  for select using (report_count < 3 or user_id = (select auth.uid()));
drop policy if exists "photos: pridat jen svoje" on public.photos;
create policy "photos: pridat jen svoje" on public.photos
  for insert to authenticated
  with check (user_id = (select auth.uid()) and path like (select auth.uid())::text || '/%');
drop policy if exists "photos: smazat jen svoje" on public.photos;
create policy "photos: smazat jen svoje" on public.photos
  for delete to authenticated using (user_id = (select auth.uid()));
revoke all on public.photos from anon, authenticated;
grant select on public.photos to anon, authenticated;
grant insert (spot_id, path), delete on public.photos to authenticated;

create table if not exists public.photo_reports (
  photo_id uuid not null references public.photos (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (photo_id, user_id)
);
alter table public.photo_reports enable row level security;
drop policy if exists "reports: nahlasit za sebe" on public.photo_reports;
create policy "reports: nahlasit za sebe" on public.photo_reports
  for insert to authenticated with check (user_id = (select auth.uid()));
revoke all on public.photo_reports from anon, authenticated;
grant insert (photo_id) on public.photo_reports to authenticated;

create or replace function public.count_photo_report() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.photos set report_count = report_count + 1 where id = new.photo_id;
  return new;
end $$;
create or replace trigger photo_reported after insert on public.photo_reports
  for each row execute function public.count_photo_report();

-- Úložiště fotek: číst může každý, nahrávat jen do složky se svým ID, max 5 MB.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('spot-photos', 'spot-photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
drop policy if exists "spot-photos: nahrat do sve slozky" on storage.objects;
create policy "spot-photos: nahrat do sve slozky" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'spot-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "spot-photos: smazat svoje" on storage.objects;
create policy "spot-photos: smazat svoje" on storage.objects
  for delete to authenticated
  using (bucket_id = 'spot-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ---------- Výhry v sezónách (pro odznak Rekordman) ----------
create or replace function public.season_wins(uid uuid) returns integer
language sql stable set search_path = public as $$
  with best as (
    select date_trunc('month', created_at at time zone 'Europe/Prague') as season,
           spot_id, challenge_id, user_id,
           case when challenge_id = 'stovka' then min(value) else max(value) end as v,
           min(created_at) as first_at
    from public.results
    where verified
      -- Výsledek dodaný až po konci měsíce už pořadí nezmění.
      and (synced_at is null or date_trunc('month', synced_at at time zone 'Europe/Prague') = date_trunc('month', created_at at time zone 'Europe/Prague'))
      and created_at < (date_trunc('month', now() at time zone 'Europe/Prague') at time zone 'Europe/Prague')
    group by 1, 2, 3, 4
  ), ranked as (
    select user_id, row_number() over (
      partition by season, spot_id, challenge_id
      order by case when challenge_id = 'stovka' then v else -v end, first_at) as rn
    from best
  )
  select count(*)::int from ranked where rn = 1 and user_id = uid;
$$;
grant execute on function public.season_wins(uuid) to anon, authenticated;

-- ---------- Trenér AFA ----------
-- Trenéry přidáváš ručně: Table Editor -> coaches -> Insert row -> user_id hráče.
create table if not exists public.coaches (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.coaches enable row level security;
drop policy if exists "coaches: cist svuj radek" on public.coaches;
create policy "coaches: cist svuj radek" on public.coaches
  for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.coaches from anon, authenticated;
grant select on public.coaches to authenticated;

create or replace function public.is_coach() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.coaches where user_id = auth.uid());
$$;

-- Prémiové členství. Nastavuješ ručně (premium_until = do kdy platí).
create table if not exists public.memberships (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  premium_until timestamptz not null,
  created_at timestamptz not null default now()
);
alter table public.memberships enable row level security;
drop policy if exists "memberships: cist svoje nebo trener" on public.memberships;
create policy "memberships: cist svoje nebo trener" on public.memberships
  for select to authenticated using (user_id = (select auth.uid()) or (select public.is_coach()));
revoke all on public.memberships from anon, authenticated;
grant select on public.memberships to authenticated;

create or replace function public.is_premium() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.memberships where user_id = auth.uid() and premium_until > now());
$$;

-- Žádosti o prémium (trenér se pak ozve).
create table if not exists public.premium_requests (
  user_id uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  note text not null default '' check (char_length(note) <= 500),
  created_at timestamptz not null default now()
);
alter table public.premium_requests enable row level security;
drop policy if exists "requests: zalozit za sebe" on public.premium_requests;
create policy "requests: zalozit za sebe" on public.premium_requests
  for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists "requests: cist svoje nebo trener" on public.premium_requests;
create policy "requests: cist svoje nebo trener" on public.premium_requests
  for select to authenticated using (user_id = (select auth.uid()) or (select public.is_coach()));
revoke all on public.premium_requests from anon, authenticated;
grant select on public.premium_requests to authenticated;
grant insert (note) on public.premium_requests to authenticated;

-- Vstupní dotazník (obsahuje údaje o zdraví: vidí ho jen klient a trenéři).
create table if not exists public.coach_intake (
  user_id uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  answers jsonb not null check (pg_column_size(answers) < 60000),
  updated_at timestamptz not null default now()
);
create or replace trigger intake_updated before update on public.coach_intake
  for each row execute function public.set_updated_at();
alter table public.coach_intake enable row level security;
drop policy if exists "intake: cist svuj nebo trener" on public.coach_intake;
create policy "intake: cist svuj nebo trener" on public.coach_intake
  for select to authenticated using (user_id = (select auth.uid()) or (select public.is_coach()));
drop policy if exists "intake: zalozit svuj" on public.coach_intake;
create policy "intake: zalozit svuj" on public.coach_intake
  for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists "intake: upravit svuj" on public.coach_intake;
create policy "intake: upravit svuj" on public.coach_intake
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.coach_intake from anon, authenticated;
grant select on public.coach_intake to authenticated;
grant insert (user_id, answers), update (user_id, answers) on public.coach_intake to authenticated;

-- Chat s trenérem. Klient píše jen s aktivním prémiem, trenér vždy.
create table if not exists public.coach_messages (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles (id) on delete cascade,
  sender_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index if not exists coach_messages_client on public.coach_messages (client_id, created_at);
alter table public.coach_messages enable row level security;
drop policy if exists "messages: cist svoje nebo trener" on public.coach_messages;
create policy "messages: cist svoje nebo trener" on public.coach_messages
  for select to authenticated using (client_id = (select auth.uid()) or (select public.is_coach()));
drop policy if exists "messages: psat" on public.coach_messages;
create policy "messages: psat" on public.coach_messages
  for insert to authenticated with check (
    sender_id = (select auth.uid())
    and ((client_id = (select auth.uid()) and (select public.is_premium())) or (select public.is_coach()))
  );
revoke all on public.coach_messages from anon, authenticated;
grant select on public.coach_messages to authenticated;
grant insert (client_id, body) on public.coach_messages to authenticated;

-- Osobní plán, který píše trenér.
create table if not exists public.coach_plans (
  client_id uuid primary key references public.profiles (id) on delete cascade,
  coach_id uuid default auth.uid() references public.profiles (id) on delete set null,
  body text not null check (char_length(body) <= 20000),
  updated_at timestamptz not null default now()
);
create or replace trigger plans_updated before update on public.coach_plans
  for each row execute function public.set_updated_at();
alter table public.coach_plans enable row level security;
drop policy if exists "plans: cist svuj nebo trener" on public.coach_plans;
create policy "plans: cist svuj nebo trener" on public.coach_plans
  for select to authenticated using (client_id = (select auth.uid()) or (select public.is_coach()));
drop policy if exists "plans: zalozit trener" on public.coach_plans;
create policy "plans: zalozit trener" on public.coach_plans
  for insert to authenticated with check ((select public.is_coach()) and coach_id = (select auth.uid()));
drop policy if exists "plans: upravit trener" on public.coach_plans;
create policy "plans: upravit trener" on public.coach_plans
  for update to authenticated using ((select public.is_coach())) with check ((select public.is_coach()));
revoke all on public.coach_plans from anon, authenticated;
grant select on public.coach_plans to authenticated;
grant insert (client_id, body), update (client_id, body) on public.coach_plans to authenticated;

-- ---------- Vlastní výzvy (jen členové s předplatným) ----------
create table if not exists public.custom_challenges (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  spot_id text not null check (char_length(spot_id) between 1 and 64),
  name text not null check (char_length(btrim(name)) between 3 and 60),
  description text not null default '' check (char_length(description) <= 1000),
  kind text not null check (kind in ('reps', 'time')),
  better text not null check (better in ('higher', 'lower')),
  created_at timestamptz not null default now()
);
create index if not exists custom_challenges_spot on public.custom_challenges (spot_id, created_at desc);
alter table public.custom_challenges enable row level security;
drop policy if exists "custom: cist muze kazdy" on public.custom_challenges;
create policy "custom: cist muze kazdy" on public.custom_challenges for select using (true);
drop policy if exists "custom: zalozit clen" on public.custom_challenges;
create policy "custom: zalozit clen" on public.custom_challenges
  for insert to authenticated with check (creator_id = (select auth.uid()) and (select public.is_premium()));
drop policy if exists "custom: smazat svoje" on public.custom_challenges;
create policy "custom: smazat svoje" on public.custom_challenges
  for delete to authenticated using (creator_id = (select auth.uid()));
revoke all on public.custom_challenges from anon, authenticated;
grant select on public.custom_challenges to anon, authenticated;
grant insert (spot_id, name, description, kind, better), delete on public.custom_challenges to authenticated;

-- ---------- Běhy ----------
create table if not exists public.runs (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  started_at timestamptz not null,
  duration_s integer not null check (duration_s between 1 and 86400),
  distance_m integer not null check (distance_m between 0 and 300000),
  route_id text check (char_length(route_id) <= 300),
  path jsonb not null default '[]'::jsonb check (pg_column_size(path) < 200000),
  created_at timestamptz not null default now()
);
create index if not exists runs_user on public.runs (user_id, started_at desc);
alter table public.runs enable row level security;
drop policy if exists "runs: cist svoje" on public.runs;
create policy "runs: cist svoje" on public.runs for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "runs: zapsat za sebe" on public.runs;
create policy "runs: zapsat za sebe" on public.runs for insert to authenticated with check (user_id = (select auth.uid()));
revoke all on public.runs from anon, authenticated;
grant select on public.runs to authenticated;
grant insert (started_at, duration_s, distance_m, route_id, path) on public.runs to authenticated;

-- ---------- Hřiště přidaná hráči ----------
create table if not exists public.user_spots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 3 and 60),
  city text check (char_length(city) <= 80),
  lat double precision not null check (lat between 48.5 and 51.1),
  lon double precision not null check (lon between 12.0 and 18.9),
  equipment text[] not null default '{}' check (cardinality(equipment) <= 20),
  note text not null default '' check (char_length(note) <= 500),
  report_count integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists user_spots_user_day on public.user_spots (user_id, created_at);
alter table public.user_spots enable row level security;
-- Nahlášená hřiště (3 a víc) vidí jen ten, kdo je přidal.
drop policy if exists "user_spots: cist" on public.user_spots;
create policy "user_spots: cist" on public.user_spots for select
  using (report_count < 3 or user_id = (select auth.uid()));
drop policy if exists "user_spots: pridat za sebe" on public.user_spots;
create policy "user_spots: pridat za sebe" on public.user_spots for insert to authenticated
  with check (user_id = (select auth.uid()));
drop policy if exists "user_spots: smazat svoje" on public.user_spots;
create policy "user_spots: smazat svoje" on public.user_spots for delete to authenticated
  using (user_id = (select auth.uid()));
revoke all on public.user_spots from anon, authenticated;
grant select (id, name, city, lat, lon, equipment, note, created_at) on public.user_spots to anon, authenticated;
grant insert (name, city, lat, lon, equipment, note), delete on public.user_spots to authenticated;

-- Nejvýš 5 nových hřišť za den od jednoho hráče.
create or replace function public.user_spots_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.user_spots
      where user_id = new.user_id and created_at > now() - interval '1 day') >= 5 then
    raise exception 'limit' using errcode = 'P0001';
  end if;
  return new;
end $$;
create or replace trigger user_spots_limit before insert on public.user_spots
  for each row execute function public.user_spots_limit();

-- ---------------------------------------------------------------------------
-- Vlastní názvy hřišť od hráčů. Platí název, pro který hlasovalo nejvíc lidí.
-- ---------------------------------------------------------------------------
create table if not exists public.spot_names (
  spot_id text not null,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 3 and 60),
  created_at timestamptz not null default now(),
  primary key (spot_id, user_id)
);
alter table public.spot_names enable row level security;
drop policy if exists "spot_names read" on public.spot_names;
create policy "spot_names read" on public.spot_names for select using (true);
drop policy if exists "spot_names insert own" on public.spot_names;
create policy "spot_names insert own" on public.spot_names for insert with check (user_id = auth.uid());
drop policy if exists "spot_names update own" on public.spot_names;
create policy "spot_names update own" on public.spot_names for update using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "spot_names delete own" on public.spot_names;
create policy "spot_names delete own" on public.spot_names for delete using (user_id = auth.uid());
revoke all on public.spot_names from anon, authenticated;
grant select on public.spot_names to anon, authenticated;
grant insert, update, delete on public.spot_names to authenticated;

create or replace view public.spot_top_names with (security_invoker = on) as
select distinct on (spot_id) spot_id, name, votes
from (
  select spot_id, btrim(name) as name, count(*) as votes, max(created_at) as last_at
  from public.spot_names group by spot_id, btrim(name)
) t
order by spot_id, votes desc, last_at desc;
grant select on public.spot_top_names to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Videa: ukázky na hřišti a důkazy výsledků ve výzvách (max 50 MB, 60 s).
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('spot-videos', 'spot-videos', true, 52428800, array['video/mp4', 'video/quicktime', 'video/webm'])
on conflict (id) do nothing;
drop policy if exists "spot-videos: nahrat do sve slozky" on storage.objects;
create policy "spot-videos: nahrat do sve slozky" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'spot-videos' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "spot-videos: smazat svoje" on storage.objects;
create policy "spot-videos: smazat svoje" on storage.objects
  for delete to authenticated
  using (bucket_id = 'spot-videos' and (storage.foldername(name))[1] = (select auth.uid())::text);

create table if not exists public.videos (
  id uuid primary key default gen_random_uuid(),
  spot_id text not null check (char_length(spot_id) between 1 and 64),
  challenge_id text check (char_length(challenge_id) between 1 and 64),
  result_id uuid references public.results (id) on delete set null,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  path text not null check (char_length(path) < 300),
  caption text not null default '' check (char_length(caption) <= 140),
  duration_s integer check (duration_s between 0 and 61),
  report_count integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists videos_spot on public.videos (spot_id, created_at desc);
alter table public.videos enable row level security;
drop policy if exists "videos read" on public.videos;
create policy "videos read" on public.videos for select using (report_count < 3 or user_id = auth.uid());
drop policy if exists "videos insert own" on public.videos;
create policy "videos insert own" on public.videos for insert to authenticated
  with check (user_id = auth.uid() and split_part(path, '/', 1) = auth.uid()::text
    and (result_id is null or exists (select 1 from public.results r where r.id = result_id and r.user_id = auth.uid())));
drop policy if exists "videos delete own" on public.videos;
create policy "videos delete own" on public.videos for delete to authenticated using (user_id = auth.uid());
revoke all on public.videos from anon, authenticated;
grant select on public.videos to anon, authenticated;
grant insert (spot_id, challenge_id, result_id, path, caption, duration_s), delete on public.videos to authenticated;

-- Nejvýš 200 výsledků za den od jednoho hráče.
create or replace function public.results_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.synced_at is null and (select count(*) from public.results
      where user_id = new.user_id and created_at > now() - interval '1 day') >= 200 then
    raise exception 'limit' using errcode = 'P0001';
  end if;
  return new;
end $$;
create or replace trigger results_limit before insert on public.results
  for each row execute function public.results_limit();

-- ---------- Postup zapsaný v telefonu bez připojení ----------
-- Volat jde opakovaně, stejný záznam se podruhé nepřidá.
create or replace function public.import_progress(p jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  prague_today date := (now() at time zone 'Europe/Prague')::date;
begin
  if me is null then raise exception 'login' using errcode = '42501'; end if;
  -- Dvě odeslání naráz by jinak zapsala totéž dvakrát.
  perform pg_advisory_xact_lock(hashtextextended(me::text, 0));
  if pg_column_size(p) > 2000000 then raise exception 'too big' using errcode = 'P0001'; end if;

  insert into public.checkins (user_id, spot_id, day, created_at)
  select me, x."spotId", x.day, x.at
  from jsonb_to_recordset(coalesce(p->'checkins', '[]')) as x("spotId" text, day date, at timestamptz)
  where char_length(x."spotId") between 1 and 64 and x.day between date '2026-11-01' and prague_today and x.at <= now() + interval '5 minutes'
  on conflict do nothing;

  insert into public.results (user_id, spot_id, challenge_id, value, verified, created_at, synced_at)
  select distinct me, x."spotId", x."challengeId", round(x.value)::integer, coalesce(x.verified, false), x.at, now()
  from jsonb_to_recordset(coalesce(p->'results', '[]')) as x("spotId" text, "challengeId" text, value numeric, verified boolean, at timestamptz)
  where char_length(x."spotId") between 1 and 64 and char_length(x."challengeId") between 1 and 64
    and x.value >= 1 and x.value < 99999999
    and x.at between timestamptz '2026-11-01' and now() + interval '5 minutes'
    and not exists (select 1 from public.results r where r.user_id = me and r.spot_id = x."spotId"
      and r.challenge_id = x."challengeId" and r.created_at = x.at);

  insert into public.ratings (user_id, spot_id, stars)
  select me, x."spotId", x.stars
  from jsonb_to_recordset(coalesce(p->'ratings', '[]')) as x("spotId" text, stars smallint)
  where char_length(x."spotId") between 1 and 64 and x.stars between 0 and 5
  on conflict do nothing;

  insert into public.runs (user_id, started_at, duration_s, distance_m, route_id)
  select distinct me, x.at, round(x."durationS")::integer, round(x."distanceM")::integer, x."routeId"
  from jsonb_to_recordset(coalesce(p->'runs', '[]')) as x(at timestamptz, "durationS" numeric, "distanceM" numeric, "routeId" text)
  where x."durationS" between 1 and 86400 and x."distanceM" between 0 and 300000
    and x.at between timestamptz '2026-11-01' and now() + interval '5 minutes'
    and char_length(coalesce(x."routeId", '')) <= 300
    and not exists (select 1 from public.runs r where r.user_id = me and r.started_at = x.at);
end $$;
revoke all on function public.import_progress(jsonb) from public, anon;
grant execute on function public.import_progress(jsonb) to authenticated;

-- Podle tohohle hra pozná, že je databáze připravená. Musí zůstat úplně na konci.
create or replace function public.app_version() returns integer
language sql stable set search_path = '' as $$ select 3 $$;
grant execute on function public.app_version() to anon, authenticated;
notify pgrst, 'reload schema';
