begin;

create table if not exists public.finance_categories (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 40),
  created_at timestamptz not null default now()
);

create unique index if not exists finance_categories_owner_name_unique
  on public.finance_categories (owner_id, lower(name));

create table if not exists public.finance_subcategories (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  category_id uuid not null references public.finance_categories(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 40),
  created_at timestamptz not null default now()
);

create unique index if not exists finance_subcategories_owner_category_name_unique
  on public.finance_subcategories (owner_id, category_id, lower(name));

create index if not exists finance_subcategories_owner_category_idx
  on public.finance_subcategories (owner_id, category_id);

create table if not exists public.finance_transactions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  transaction_type text not null check (transaction_type in ('income', 'expense')),
  amount_cents bigint not null check (amount_cents > 0),
  transaction_date date not null default current_date,
  description text null check (description is null or char_length(description) <= 80),
  category_id uuid null references public.finance_categories(id) on delete set null,
  subcategory_id uuid null references public.finance_subcategories(id) on delete set null,
  category_name text null,
  subcategory_name text null,
  created_at timestamptz not null default now(),
  check (subcategory_id is null or category_id is not null)
);

create index if not exists finance_transactions_owner_date_idx
  on public.finance_transactions (owner_id, transaction_date desc, created_at desc);

create index if not exists finance_transactions_owner_category_date_idx
  on public.finance_transactions (owner_id, category_id, transaction_date desc);

create or replace function public.validate_finance_subcategory_owner()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (
    select 1
      from public.finance_categories as category
     where category.id = new.category_id
       and category.owner_id = new.owner_id
  ) then
    raise exception 'A categoria não pertence a este usuário.' using errcode = '23503';
  end if;

  new.name := pg_catalog.btrim(new.name);
  return new;
end;
$$;

drop trigger if exists finance_subcategories_validate_owner on public.finance_subcategories;
create trigger finance_subcategories_validate_owner
before insert or update of owner_id, category_id, name
on public.finance_subcategories
for each row execute function public.validate_finance_subcategory_owner();

create or replace function public.validate_finance_transaction_links()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_category_name text;
  v_subcategory_name text;
begin
  new.description := nullif(pg_catalog.btrim(new.description), '');

  if new.category_id is null then
    new.subcategory_id := null;
    new.category_name := null;
    new.subcategory_name := null;
    return new;
  end if;

  select category.name
    into v_category_name
    from public.finance_categories as category
   where category.id = new.category_id
     and category.owner_id = new.owner_id;

  if not found then
    raise exception 'A categoria não pertence a este usuário.' using errcode = '23503';
  end if;

  new.category_name := v_category_name;

  if new.subcategory_id is null then
    new.subcategory_name := null;
    return new;
  end if;

  select subcategory.name
    into v_subcategory_name
    from public.finance_subcategories as subcategory
   where subcategory.id = new.subcategory_id
     and subcategory.category_id = new.category_id
     and subcategory.owner_id = new.owner_id;

  if not found then
    raise exception 'A subcategoria não pertence à categoria selecionada.' using errcode = '23503';
  end if;

  new.subcategory_name := v_subcategory_name;
  return new;
end;
$$;

drop trigger if exists finance_transactions_validate_links on public.finance_transactions;
create trigger finance_transactions_validate_links
before insert or update
on public.finance_transactions
for each row execute function public.validate_finance_transaction_links();

create or replace function public.detach_finance_transactions_from_category()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  update public.finance_transactions
     set category_id = null,
         subcategory_id = null
   where owner_id = old.owner_id
     and category_id = old.id;
  return old;
end;
$$;

drop trigger if exists finance_categories_detach_transactions on public.finance_categories;
create trigger finance_categories_detach_transactions
before delete
on public.finance_categories
for each row execute function public.detach_finance_transactions_from_category();

create or replace function public.detach_finance_transactions_from_subcategory()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  update public.finance_transactions
     set subcategory_id = null
   where owner_id = old.owner_id
     and subcategory_id = old.id;
  return old;
end;
$$;

drop trigger if exists finance_subcategories_detach_transactions on public.finance_subcategories;
create trigger finance_subcategories_detach_transactions
before delete
on public.finance_subcategories
for each row execute function public.detach_finance_transactions_from_subcategory();

alter table public.finance_categories enable row level security;
alter table public.finance_subcategories enable row level security;
alter table public.finance_transactions enable row level security;

drop policy if exists "Users manage their own finance categories" on public.finance_categories;
create policy "Users manage their own finance categories"
  on public.finance_categories
  for all to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

drop policy if exists "Users manage their own finance subcategories" on public.finance_subcategories;
create policy "Users manage their own finance subcategories"
  on public.finance_subcategories
  for all to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

drop policy if exists "Users manage their own finance transactions" on public.finance_transactions;
create policy "Users manage their own finance transactions"
  on public.finance_transactions
  for all to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

grant select, insert, update, delete on public.finance_categories to authenticated;
grant select, insert, update, delete on public.finance_subcategories to authenticated;
grant select, insert, update, delete on public.finance_transactions to authenticated;

revoke all on public.finance_categories from anon;
revoke all on public.finance_subcategories from anon;
revoke all on public.finance_transactions from anon;

commit;
