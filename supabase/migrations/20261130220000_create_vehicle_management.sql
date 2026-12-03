begin;

create table if not exists public.vehicles (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  model text not null check (char_length(btrim(model)) between 1 and 80),
  plate text null check (plate is null or char_length(btrim(plate)) between 1 and 10),
  odometer_km integer null check (odometer_km is null or odometer_km >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.vehicle_records (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  record_type text not null check (record_type in ('maintenance', 'insurance', 'expense', 'loan')),
  description text not null check (char_length(btrim(description)) between 1 and 120),
  amount_cents bigint not null check (amount_cents > 0),
  due_date date not null,
  status text not null check (status in ('paid', 'pending')),
  finance_transaction_id uuid null references public.finance_transactions(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.vehicles enable row level security;
alter table public.vehicle_records enable row level security;

revoke all on public.vehicles, public.vehicle_records from public, anon;
grant select, insert, update, delete on public.vehicles, public.vehicle_records to authenticated;

drop policy if exists vehicles_owner on public.vehicles;
create policy vehicles_owner on public.vehicles for all to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);

drop policy if exists vehicle_records_owner on public.vehicle_records;
create policy vehicle_records_owner on public.vehicle_records for all to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);

create or replace function public.set_vehicle_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end;
$$;

drop trigger if exists set_vehicle_updated_at on public.vehicles;
create trigger set_vehicle_updated_at before update on public.vehicles
for each row execute function public.set_vehicle_updated_at();

notify pgrst, 'reload schema';
commit;
