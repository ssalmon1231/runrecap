-- RunRecap 2.0 — initial schema (Phase 1)
-- Run in Supabase → SQL Editor, or with the Supabase CLI: supabase db push
-- Every user table is protected by Row Level Security. Strava tokens are only reachable with the service role (server).

create extension if not exists pgcrypto;

-- ---------- profiles ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  avatar_url text,
  unit_mi boolean not null default false,
  lang text not null default 'vi' check (lang in ('vi', 'en')),
  strava_athlete_id bigint unique,
  strava_connected boolean not null default false,
  strava_last_synced_at timestamptz,
  is_pro boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
drop policy if exists "profiles: read own" on public.profiles;
create policy "profiles: read own" on public.profiles for select using (auth.uid() = id);
drop policy if exists "profiles: update own" on public.profiles;
create policy "profiles: update own" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);
-- Users may only change their own display settings. Strava / Pro columns are written by the server only.
revoke update on public.profiles from authenticated, anon;
grant update (display_name, avatar_url, unit_mi, lang, updated_at) on public.profiles to authenticated;

-- A profile row for every new account (email, Google, Apple or Strava).
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture')
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- ---------- strava_connections (server only) ----------
create table if not exists public.strava_connections (
  user_id uuid primary key references auth.users (id) on delete cascade,
  athlete_id bigint not null unique,
  access_token_enc text not null,
  refresh_token_enc text not null,
  expires_at timestamptz not null,
  scope text not null default '',
  last_synced_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.strava_connections enable row level security;
-- No policies on purpose: anon / authenticated get nothing. Only the service role (Vercel functions) can read tokens.
revoke all on public.strava_connections from anon, authenticated;

-- ---------- activities ----------
create table if not exists public.activities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  source text not null check (source in ('strava', 'file', 'manual', 'healthkit', 'healthconnect')),
  external_id text not null,
  start_date timestamptz not null,
  type text not null default 'Other',
  sport_group text not null default 'Other',
  name text not null default '',
  distance_m real not null default 0,
  moving_sec integer not null default 0,
  elapsed_sec integer not null default 0,
  elev_gain_m real not null default 0,
  avg_hr real not null default 0,
  calories real not null default 0,
  summary_polyline text,
  has_streams boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, source, external_id)
);
create index if not exists activities_user_date on public.activities (user_id, start_date desc);

alter table public.activities enable row level security;
drop policy if exists "activities: own rows" on public.activities;
create policy "activities: own rows" on public.activities for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------- activity_streams_cache ----------
create table if not exists public.activity_streams_cache (
  activity_id uuid primary key references public.activities (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  latlng_json jsonb,
  altitude_json jsonb,
  time_json jsonb,
  distance_json jsonb,
  heartrate_json jsonb,
  fetched_at timestamptz not null default now()
);
alter table public.activity_streams_cache enable row level security;
drop policy if exists "streams: read own" on public.activity_streams_cache;
create policy "streams: read own" on public.activity_streams_cache for select using (auth.uid() = user_id);

-- ---------- user_goals ----------
create table if not exists public.user_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  year integer not null,
  sport_group text not null default 'All',
  target_km real not null check (target_km > 0),
  created_at timestamptz not null default now(),
  unique (user_id, year, sport_group)
);
alter table public.user_goals enable row level security;
drop policy if exists "goals: own rows" on public.user_goals;
create policy "goals: own rows" on public.user_goals for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
