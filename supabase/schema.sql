-- Dropi schema + Row Level Security
-- Run this in the Supabase SQL Editor (Dashboard → SQL → New query)

-- Profiles (extends auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  plan text check (plan is null or plan in ('trial', 'lifetime')) default 'trial',
  created_at timestamptz not null default now()
);

-- Routes
create table if not exists public.routes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists routes_owner_id_idx on public.routes(owner_id);

-- Stops (ordered points on a route)
create table if not exists public.stops (
  id uuid primary key default gen_random_uuid(),
  route_id uuid not null references public.routes(id) on delete cascade,
  position int not null,
  lat double precision not null,
  lng double precision not null,
  accuracy double precision,
  note text,
  photo_url text,
  unique (route_id, position)
);

create index if not exists stops_route_id_idx on public.stops(route_id);

-- Share codes
create table if not exists public.route_shares (
  id uuid primary key default gen_random_uuid(),
  route_id uuid not null references public.routes(id) on delete cascade,
  share_code text not null unique,
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);

create index if not exists route_shares_code_idx on public.route_shares(share_code);

-- Auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, plan)
  values (new.id, new.email, 'trial')
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- updated_at helper
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists routes_set_updated_at on public.routes;
create trigger routes_set_updated_at
  before update on public.routes
  for each row execute function public.set_updated_at();

-- RLS
alter table public.profiles enable row level security;
alter table public.routes enable row level security;
alter table public.stops enable row level security;
alter table public.route_shares enable row level security;

-- Profiles policies
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles for insert
  with check (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  using (auth.uid() = id);

-- Backfill profiles for users created before the trigger existed
insert into public.profiles (id, email, plan)
select id, email, 'trial'
from auth.users
on conflict (id) do nothing;

-- Routes: owner full access
drop policy if exists "routes_select_own" on public.routes;
create policy "routes_select_own"
  on public.routes for select
  using (auth.uid() = owner_id);

drop policy if exists "routes_insert_own" on public.routes;
create policy "routes_insert_own"
  on public.routes for insert
  with check (auth.uid() = owner_id);

drop policy if exists "routes_update_own" on public.routes;
create policy "routes_update_own"
  on public.routes for update
  using (auth.uid() = owner_id);

drop policy if exists "routes_delete_own" on public.routes;
create policy "routes_delete_own"
  on public.routes for delete
  using (auth.uid() = owner_id);

-- Stops: via owning the parent route
drop policy if exists "stops_select_own" on public.stops;
create policy "stops_select_own"
  on public.stops for select
  using (
    exists (
      select 1 from public.routes r
      where r.id = stops.route_id and r.owner_id = auth.uid()
    )
  );

drop policy if exists "stops_insert_own" on public.stops;
create policy "stops_insert_own"
  on public.stops for insert
  with check (
    exists (
      select 1 from public.routes r
      where r.id = stops.route_id and r.owner_id = auth.uid()
    )
  );

drop policy if exists "stops_update_own" on public.stops;
create policy "stops_update_own"
  on public.stops for update
  using (
    exists (
      select 1 from public.routes r
      where r.id = stops.route_id and r.owner_id = auth.uid()
    )
  );

drop policy if exists "stops_delete_own" on public.stops;
create policy "stops_delete_own"
  on public.stops for delete
  using (
    exists (
      select 1 from public.routes r
      where r.id = stops.route_id and r.owner_id = auth.uid()
    )
  );

-- Route shares: creator can manage; any authenticated user can look up by code
drop policy if exists "shares_select_own" on public.route_shares;
create policy "shares_select_own"
  on public.route_shares for select
  using (auth.uid() = created_by);

drop policy if exists "shares_select_by_code" on public.route_shares;
create policy "shares_select_by_code"
  on public.route_shares for select
  to authenticated
  using (true);

drop policy if exists "shares_insert_own" on public.route_shares;
create policy "shares_insert_own"
  on public.route_shares for insert
  with check (
    auth.uid() = created_by
    and exists (
      select 1 from public.routes r
      where r.id = route_shares.route_id and r.owner_id = auth.uid()
    )
  );

drop policy if exists "shares_delete_own" on public.route_shares;
create policy "shares_delete_own"
  on public.route_shares for delete
  using (auth.uid() = created_by);

-- Allow reading a shared route + its stops when you know the share code
-- (used by a SECURITY DEFINER RPC so we don't open all routes)

create or replace function public.get_shared_route(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  result jsonb;
begin
  select jsonb_build_object(
    'route', to_jsonb(r),
    'stops', coalesce(
      (
        select jsonb_agg(to_jsonb(s) order by s.position)
        from public.stops s
        where s.route_id = r.id
      ),
      '[]'::jsonb
    )
  )
  into result
  from public.route_shares rs
  join public.routes r on r.id = rs.route_id
  where rs.share_code = upper(trim(p_code));

  return result;
end;
$$;

revoke all on function public.get_shared_route(text) from public;
grant execute on function public.get_shared_route(text) to authenticated;

-- Optional: storage bucket for stop photos (create in Dashboard → Storage if desired)
-- insert into storage.buckets (id, name, public) values ('stop-photos', 'stop-photos', false);
