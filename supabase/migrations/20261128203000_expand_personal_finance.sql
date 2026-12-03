begin;

create table if not exists public.finance_accounts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  account_type text not null check (account_type in ('cash', 'bank', 'savings', 'wallet', 'other')),
  opening_balance_cents bigint not null default 0,
  include_in_total boolean not null default true,
  is_archived boolean not null default false,
  created_at timestamptz not null default now()
);

create unique index if not exists finance_accounts_owner_name_unique
  on public.finance_accounts (owner_id, lower(name)) where not is_archived;

alter table public.finance_categories
  add column if not exists category_type text not null default 'expense'
  check (category_type in ('income', 'expense', 'both'));

create table if not exists public.finance_debts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  creditor text not null check (char_length(btrim(creditor)) between 1 and 100),
  description text null check (description is null or char_length(description) <= 500),
  original_amount_cents bigint not null check (original_amount_cents > 0),
  contracted_on date not null default current_date,
  due_date date null,
  installment_count integer not null default 1 check (installment_count between 1 and 1200),
  installment_amount_cents bigint null check (installment_amount_cents is null or installment_amount_cents > 0),
  monthly_interest_bps integer not null default 0 check (monthly_interest_bps between 0 and 100000),
  status text not null default 'active' check (status in ('active', 'paid', 'archived')),
  notes text null check (notes is null or char_length(notes) <= 2000),
  created_at timestamptz not null default now()
);

create table if not exists public.finance_debt_installments (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  debt_id uuid not null references public.finance_debts(id) on delete cascade,
  installment_number integer not null check (installment_number > 0),
  due_date date not null,
  amount_cents bigint not null check (amount_cents > 0),
  amount_paid_cents bigint not null default 0 check (amount_paid_cents >= 0),
  status text not null default 'pending' check (status in ('pending', 'partial', 'paid', 'cancelled')),
  created_at timestamptz not null default now(),
  unique (debt_id, installment_number),
  check (amount_paid_cents <= amount_cents)
);

alter table public.finance_transactions
  add column if not exists account_id uuid null references public.finance_accounts(id) on delete restrict,
  add column if not exists source_account_id uuid null references public.finance_accounts(id) on delete restrict,
  add column if not exists destination_account_id uuid null references public.finance_accounts(id) on delete restrict,
  add column if not exists due_date date null,
  add column if not exists paid_at timestamptz null,
  add column if not exists payment_method text null check (payment_method is null or payment_method in ('cash', 'debit_card', 'credit_card', 'pix', 'transfer', 'boleto', 'other')),
  add column if not exists expense_nature text null check (expense_nature is null or expense_nature in ('fixed', 'variable')),
  add column if not exists recurrence text not null default 'once' check (recurrence in ('once', 'weekly', 'monthly', 'yearly')),
  add column if not exists status text,
  add column if not exists notes text null check (notes is null or char_length(notes) <= 2000),
  add column if not exists debt_id uuid null references public.finance_debts(id) on delete set null,
  add column if not exists debt_installment_id uuid null references public.finance_debt_installments(id) on delete set null,
  add column if not exists recurring_parent_id uuid null references public.finance_transactions(id) on delete set null,
  add column if not exists deleted_at timestamptz null;

update public.finance_transactions
   set status = case transaction_type when 'income' then 'received' else 'paid' end
 where status is null;

alter table public.finance_transactions alter column status set not null;
alter table public.finance_transactions drop constraint if exists finance_transactions_transaction_type_check;
alter table public.finance_transactions add constraint finance_transactions_transaction_type_check
  check (transaction_type in ('income', 'expense', 'transfer'));
alter table public.finance_transactions drop constraint if exists finance_transactions_status_check;
alter table public.finance_transactions add constraint finance_transactions_status_check
  check (
    (transaction_type = 'income' and status in ('received', 'forecast', 'cancelled'))
    or (transaction_type = 'expense' and status in ('paid', 'pending', 'overdue', 'cancelled'))
    or (transaction_type = 'transfer' and status in ('completed', 'pending', 'cancelled'))
  );

create table if not exists public.finance_debt_payments (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  debt_id uuid not null references public.finance_debts(id) on delete cascade,
  installment_id uuid null references public.finance_debt_installments(id) on delete set null,
  transaction_id uuid not null unique references public.finance_transactions(id) on delete restrict,
  amount_cents bigint not null check (amount_cents > 0),
  paid_at date not null default current_date,
  notes text null check (notes is null or char_length(notes) <= 1000),
  created_at timestamptz not null default now()
);

create table if not exists public.finance_budgets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  budget_type text not null default 'expense' check (budget_type in ('income', 'expense')),
  category_id uuid null references public.finance_categories(id) on delete set null,
  subcategory_id uuid null references public.finance_subcategories(id) on delete set null,
  amount_cents bigint not null check (amount_cents > 0),
  period_type text not null default 'monthly' check (period_type in ('monthly', 'custom')),
  starts_on date not null default current_date,
  ends_on date null,
  alert_thresholds smallint[] not null default array[70, 90, 100]::smallint[],
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  check (ends_on is null or ends_on >= starts_on),
  check (subcategory_id is null or category_id is not null)
);

create table if not exists public.finance_goals (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 100),
  target_amount_cents bigint not null check (target_amount_cents > 0),
  target_date date null,
  status text not null default 'active' check (status in ('active', 'completed', 'paused', 'archived')),
  notes text null check (notes is null or char_length(notes) <= 2000),
  created_at timestamptz not null default now()
);

create table if not exists public.finance_goal_contributions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  goal_id uuid not null references public.finance_goals(id) on delete cascade,
  account_id uuid null references public.finance_accounts(id) on delete set null,
  amount_cents bigint not null check (amount_cents <> 0),
  contribution_date date not null default current_date,
  notes text null check (notes is null or char_length(notes) <= 500),
  created_at timestamptz not null default now()
);

create table if not exists public.finance_tags (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 40),
  created_at timestamptz not null default now()
);

create unique index if not exists finance_tags_owner_name_unique
  on public.finance_tags (owner_id, lower(name));

create table if not exists public.finance_transaction_tags (
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  transaction_id uuid not null references public.finance_transactions(id) on delete cascade,
  tag_id uuid not null references public.finance_tags(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (transaction_id, tag_id)
);

create index if not exists finance_transactions_owner_due_idx
  on public.finance_transactions (owner_id, due_date) where due_date is not null and deleted_at is null;
create index if not exists finance_debts_owner_status_idx
  on public.finance_debts (owner_id, status);
create index if not exists finance_debt_installments_owner_due_idx
  on public.finance_debt_installments (owner_id, due_date, status);
create index if not exists finance_budgets_owner_active_idx
  on public.finance_budgets (owner_id, is_active);
create index if not exists finance_goals_owner_status_idx
  on public.finance_goals (owner_id, status);

create or replace function public.validate_finance_subcategory_owner()
returns trigger language plpgsql set search_path = '' as $$
begin
  if not exists (
    select 1 from public.finance_categories as category
     where category.id = new.category_id and category.owner_id = new.owner_id
  ) then
    raise exception 'A categoria não pertence a este usuário.' using errcode = '23503';
  end if;
  new.name := pg_catalog.btrim(new.name);
  return new;
end;
$$;

create or replace function public.validate_finance_transaction_links()
returns trigger language plpgsql set search_path = '' as $$
declare
  v_category_type text;
begin
  new.description := nullif(pg_catalog.btrim(new.description), '');

  if new.transaction_type = 'transfer' then
    if new.source_account_id is null or new.destination_account_id is null
       or new.source_account_id = new.destination_account_id or new.account_id is not null
       or new.category_id is not null or new.subcategory_id is not null
       or new.debt_id is not null or new.debt_installment_id is not null then
      raise exception 'A transferência precisa de duas contas distintas e não tem categoria.' using errcode = '23514';
    end if;
    if not exists (select 1 from public.finance_accounts where id = new.source_account_id and owner_id = new.owner_id and not is_archived)
       or not exists (select 1 from public.finance_accounts where id = new.destination_account_id and owner_id = new.owner_id and not is_archived) then
      raise exception 'As contas da transferência precisam pertencer a este usuário.' using errcode = '23503';
    end if;
    return new;
  end if;

  if new.account_id is null or new.source_account_id is not null or new.destination_account_id is not null then
    raise exception 'Selecione a conta relacionada ao lançamento.' using errcode = '23514';
  end if;
  if not exists (select 1 from public.finance_accounts where id = new.account_id and owner_id = new.owner_id and not is_archived) then
    raise exception 'A conta não pertence a este usuário ou está arquivada.' using errcode = '23503';
  end if;

  if new.debt_id is not null and not exists (
    select 1 from public.finance_debts as debt where debt.id = new.debt_id and debt.owner_id = new.owner_id
  ) then
    raise exception 'A dívida não pertence a este usuário.' using errcode = '23503';
  end if;
  if new.debt_installment_id is not null and not exists (
    select 1 from public.finance_debt_installments as installment
     where installment.id = new.debt_installment_id
       and installment.debt_id = new.debt_id and installment.owner_id = new.owner_id
  ) then
    raise exception 'A parcela não pertence à dívida selecionada.' using errcode = '23503';
  end if;
  if (new.debt_id is not null or new.debt_installment_id is not null) and new.transaction_type <> 'expense' then
    raise exception 'Um pagamento de dívida deve ser uma despesa.' using errcode = '23514';
  end if;

  if new.transaction_type = 'expense' then
    if new.expense_nature is null then new.expense_nature := 'variable'; end if;
  else
    new.expense_nature := null;
  end if;

  if new.category_id is null then
    new.subcategory_id := null;
    new.category_name := null;
    new.subcategory_name := null;
  else
    select category.category_type into v_category_type
      from public.finance_categories as category
     where category.id = new.category_id and category.owner_id = new.owner_id;
    if not found then
      raise exception 'A categoria não pertence a este usuário.' using errcode = '23503';
    end if;
    if v_category_type not in ('both', new.transaction_type) then
      raise exception 'A categoria não corresponde ao tipo do lançamento.' using errcode = '23514';
    end if;
    select category.name into new.category_name
      from public.finance_categories as category where category.id = new.category_id;

    if new.subcategory_id is null then
      new.subcategory_name := null;
    else
      select subcategory.name into new.subcategory_name
        from public.finance_subcategories as subcategory
       where subcategory.id = new.subcategory_id
         and subcategory.category_id = new.category_id
         and subcategory.owner_id = new.owner_id;
      if not found then
        raise exception 'A subcategoria não pertence à categoria selecionada.' using errcode = '23503';
      end if;
    end if;
  end if;

  if new.status in ('paid', 'received') then
    new.paid_at := coalesce(new.paid_at, now());
  else
    new.paid_at := null;
  end if;
  return new;
end;
$$;

create or replace function public.refresh_finance_installment_payment()
returns trigger language plpgsql set search_path = '' as $$
declare
  v_installment_id uuid;
begin
  if tg_op = 'DELETE' then
    v_installment_id := old.installment_id;
  else
    v_installment_id := new.installment_id;
  end if;
  if tg_op = 'UPDATE' and old.installment_id is distinct from new.installment_id and old.installment_id is not null then
    update public.finance_debt_installments as installment
       set amount_paid_cents = least(installment.amount_cents, coalesce((select sum(payment.amount_cents) from public.finance_debt_payments as payment where payment.installment_id = old.installment_id), 0)),
           status = case
             when coalesce((select sum(payment.amount_cents) from public.finance_debt_payments as payment where payment.installment_id = old.installment_id), 0) >= installment.amount_cents then 'paid'
             when coalesce((select sum(payment.amount_cents) from public.finance_debt_payments as payment where payment.installment_id = old.installment_id), 0) > 0 then 'partial'
             else 'pending'
           end
     where installment.id = old.installment_id;
  end if;
  if v_installment_id is null then
    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;
  update public.finance_debt_installments as installment
     set amount_paid_cents = least(installment.amount_cents, coalesce((
           select sum(payment.amount_cents)
             from public.finance_debt_payments as payment
            where payment.installment_id = v_installment_id
         ), 0)),
         status = case
           when coalesce((select sum(payment.amount_cents) from public.finance_debt_payments as payment where payment.installment_id = v_installment_id), 0) >= installment.amount_cents then 'paid'
           when coalesce((select sum(payment.amount_cents) from public.finance_debt_payments as payment where payment.installment_id = v_installment_id), 0) > 0 then 'partial'
           else 'pending'
         end
   where installment.id = v_installment_id;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

create or replace function public.validate_finance_debt_payment()
returns trigger language plpgsql set search_path = '' as $$
begin
  if not exists (
    select 1
      from public.finance_debts as debt
      left join public.finance_debt_installments as installment on installment.debt_id = debt.id
      join public.finance_transactions as movement on movement.id = new.transaction_id
     where debt.id = new.debt_id and debt.owner_id = new.owner_id
       and (new.installment_id is null or installment.id = new.installment_id)
       and movement.owner_id = new.owner_id
       and movement.transaction_type = 'expense'
       and movement.status = 'paid'
       and movement.amount_cents = new.amount_cents
  ) then
    raise exception 'O pagamento precisa corresponder a uma despesa paga do mesmo usuário.' using errcode = '23514';
  end if;
  return new;
end;
$$;

create or replace function public.validate_finance_installment_owner()
returns trigger language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from public.finance_debts where id = new.debt_id and owner_id = new.owner_id) then
    raise exception 'A dívida não pertence a este usuário.' using errcode = '23503';
  end if;
  return new;
end;
$$;

create or replace function public.validate_finance_budget_links()
returns trigger language plpgsql set search_path = '' as $$
declare
  v_category_type text;
begin
  if new.category_id is not null then
    select category.category_type into v_category_type
      from public.finance_categories as category
     where category.id = new.category_id and category.owner_id = new.owner_id;
    if not found or v_category_type not in ('both', new.budget_type) then
      raise exception 'A categoria não pertence a este usuário ou não corresponde ao orçamento.' using errcode = '23503';
    end if;
  end if;
  if new.subcategory_id is not null and not exists (
    select 1 from public.finance_subcategories as subcategory
     where subcategory.id = new.subcategory_id and subcategory.owner_id = new.owner_id
       and subcategory.category_id = new.category_id
  ) then
    raise exception 'A subcategoria não pertence à categoria selecionada.' using errcode = '23503';
  end if;
  return new;
end;
$$;

create or replace function public.validate_finance_goal_contribution_links()
returns trigger language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from public.finance_goals where id = new.goal_id and owner_id = new.owner_id) then
    raise exception 'A meta não pertence a este usuário.' using errcode = '23503';
  end if;
  if new.account_id is not null and not exists (
    select 1 from public.finance_accounts where id = new.account_id and owner_id = new.owner_id
  ) then
    raise exception 'A conta não pertence a este usuário.' using errcode = '23503';
  end if;
  return new;
end;
$$;

create or replace function public.validate_finance_transaction_tag_owner()
returns trigger language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from public.finance_transactions where id = new.transaction_id and owner_id = new.owner_id)
     or not exists (select 1 from public.finance_tags where id = new.tag_id and owner_id = new.owner_id) then
    raise exception 'A movimentação e a etiqueta precisam pertencer a este usuário.' using errcode = '23503';
  end if;
  return new;
end;
$$;

drop trigger if exists finance_subcategories_validate_owner on public.finance_subcategories;
create trigger finance_subcategories_validate_owner before insert or update of owner_id, category_id, name
on public.finance_subcategories for each row execute function public.validate_finance_subcategory_owner();
drop trigger if exists finance_transactions_validate_links on public.finance_transactions;
create trigger finance_transactions_validate_links before insert or update
on public.finance_transactions for each row execute function public.validate_finance_transaction_links();
drop trigger if exists finance_debt_payments_validate on public.finance_debt_payments;
create trigger finance_debt_payments_validate before insert or update
on public.finance_debt_payments for each row execute function public.validate_finance_debt_payment();
drop trigger if exists finance_debt_payments_refresh_installment on public.finance_debt_payments;
create trigger finance_debt_payments_refresh_installment after insert or update or delete
on public.finance_debt_payments for each row execute function public.refresh_finance_installment_payment();
drop trigger if exists finance_debt_installments_validate_owner on public.finance_debt_installments;
create trigger finance_debt_installments_validate_owner before insert or update of owner_id, debt_id
on public.finance_debt_installments for each row execute function public.validate_finance_installment_owner();
drop trigger if exists finance_budgets_validate_links on public.finance_budgets;
create trigger finance_budgets_validate_links before insert or update
on public.finance_budgets for each row execute function public.validate_finance_budget_links();
drop trigger if exists finance_goal_contributions_validate_links on public.finance_goal_contributions;
create trigger finance_goal_contributions_validate_links before insert or update
on public.finance_goal_contributions for each row execute function public.validate_finance_goal_contribution_links();
drop trigger if exists finance_transaction_tags_validate_owner on public.finance_transaction_tags;
create trigger finance_transaction_tags_validate_owner before insert or update
on public.finance_transaction_tags for each row execute function public.validate_finance_transaction_tag_owner();

create or replace view public.finance_account_balances with (security_invoker = true) as
select account.id as account_id,
       account.owner_id,
       account.name,
       account.account_type,
       account.include_in_total,
       account.is_archived,
       account.opening_balance_cents + coalesce(sum(
         case
           when movement.transaction_type = 'income' and movement.status = 'received' and movement.account_id = account.id then movement.amount_cents
           when movement.transaction_type = 'expense' and movement.status = 'paid' and movement.account_id = account.id then -movement.amount_cents
           when movement.transaction_type = 'transfer' and movement.status = 'completed' and movement.source_account_id = account.id then -movement.amount_cents
           when movement.transaction_type = 'transfer' and movement.status = 'completed' and movement.destination_account_id = account.id then movement.amount_cents
           else 0
         end
       ), 0)::bigint as balance_cents
  from public.finance_accounts as account
  left join public.finance_transactions as movement
    on movement.owner_id = account.owner_id
   and movement.deleted_at is null
   and (movement.account_id = account.id or movement.source_account_id = account.id or movement.destination_account_id = account.id)
 group by account.id, account.owner_id, account.name, account.account_type,
          account.include_in_total, account.is_archived, account.opening_balance_cents;

create or replace view public.finance_debt_balances with (security_invoker = true) as
select debt.id as debt_id,
       debt.owner_id,
       debt.creditor,
       debt.description,
       debt.original_amount_cents,
       greatest(debt.original_amount_cents - coalesce(sum(payment.amount_cents), 0), 0)::bigint as remaining_amount_cents,
       case
         when debt.status = 'archived' then 'archived'
         when greatest(debt.original_amount_cents - coalesce(sum(payment.amount_cents), 0), 0) = 0 then 'paid'
         when exists (
           select 1 from public.finance_debt_installments as installment
            where installment.debt_id = debt.id and installment.owner_id = debt.owner_id
              and installment.status in ('pending', 'partial') and installment.due_date < current_date
         ) then 'overdue'
         else 'active'
       end as status,
       debt.due_date
  from public.finance_debts as debt
  left join public.finance_debt_payments as payment
    on payment.debt_id = debt.id and payment.owner_id = debt.owner_id
 group by debt.id, debt.owner_id, debt.creditor, debt.description,
          debt.original_amount_cents, debt.status, debt.due_date;

drop policy if exists "Users manage their own finance categories" on public.finance_categories;
drop policy if exists "Users manage their own finance subcategories" on public.finance_subcategories;
drop policy if exists "Users manage their own finance transactions" on public.finance_transactions;

do $$
declare
  v_table text;
  v_policy text;
begin
  foreach v_table in array array[
    'finance_categories', 'finance_subcategories', 'finance_transactions',
    'finance_accounts', 'finance_debts', 'finance_debt_installments',
    'finance_debt_payments', 'finance_budgets', 'finance_goals',
    'finance_goal_contributions', 'finance_tags', 'finance_transaction_tags'
  ] loop
    execute pg_catalog.format('alter table public.%I enable row level security', v_table);
    v_policy := v_table || '_owner_all';
    execute pg_catalog.format('drop policy if exists %I on public.%I', v_policy, v_table);
    execute pg_catalog.format(
      'create policy %I on public.%I for all to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id)',
      v_policy, v_table
    );
    execute pg_catalog.format('grant select, insert, update, delete on public.%I to authenticated', v_table);
    execute pg_catalog.format('revoke all on public.%I from anon', v_table);
  end loop;
end;
$$;

grant select on public.finance_account_balances to authenticated;
revoke all on public.finance_account_balances from anon;
grant select on public.finance_debt_balances to authenticated;
revoke all on public.finance_debt_balances from anon;

commit;
