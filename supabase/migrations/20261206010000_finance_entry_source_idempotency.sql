-- Fase 1: origem idempotente dos lançamentos de Finanças.
--
-- NÃO APLICADA na nuvem ainda (ver SUPABASE.md): o app continua funcionando
-- sem ela — syncFinanceEntryFromSource usa a chave localmente e por
-- vehicle_records.finance_transaction_id, e o insert tenta de novo sem as
-- colunas source_* quando elas ainda não existem (PGRST204). Depois de
-- aplicar esta migração no SQL Editor, inclua source_system,
-- source_record_id e idempotency_key no select de finance_transactions em
-- supabase-client.js para que as linhas carregadas da nuvem já tragam o vínculo.
begin;

alter table public.finance_transactions
  add column if not exists source_system text null,
  add column if not exists source_record_id uuid null,
  add column if not exists idempotency_key text
    generated always as (
      case when source_system is not null and source_record_id is not null
        then source_system || ':' || source_record_id::text
        else null end
    ) stored;

-- Um mesmo par (sistema, registro de origem) só pode ter um lançamento ativo
-- por usuário. A chave gerada dispensa o app de calculá-la na escrita.
create unique index if not exists finance_transactions_source_entry_unique
  on public.finance_transactions (owner_id, idempotency_key)
  where idempotency_key is not null and deleted_at is null;

-- Backfill: os lançamentos já vinculados a registros do veículo passam a
-- carregar a origem "vehicle:<id do registro>".
update public.finance_transactions as tx
   set source_system = 'vehicle',
       source_record_id = vr.id
  from public.vehicle_records as vr
 where vr.finance_transaction_id = tx.id
   and tx.source_system is null;

-- RPC atômica (mesmo padrão de register_finance_debt_payment): auth.uid()
-- delimita tudo; cria só se não houver lançamento ativo para a chave,
-- atualiza em place (reativando com deleted_at = null) se houver, e anula
-- por soft-delete de forma idempotente. Na atualização NÃO toca em
-- account_id/category_id/subcategory_id/payment_method/natures.
create or replace function public.sync_finance_entry_from_source(
  p_source_system text,
  p_source_record_id uuid,
  p_transaction_type text,
  p_amount_cents bigint,
  p_transaction_date date,
  p_due_date date default null,
  p_description text default null,
  p_status text default null,
  p_notes text default null,
  p_account_id uuid default null,
  p_category_id uuid default null,
  p_subcategory_id uuid default null,
  p_payment_method text default null,
  p_expense_nature text default null,
  p_income_nature text default null,
  p_action text default 'upsert',
  p_existing_transaction_id uuid default null
)
returns table (transaction_id uuid, state text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner_id uuid := auth.uid();
  v_key text := p_source_system || ':' || p_source_record_id::text;
  v_transaction_id uuid;
  v_status text := coalesce(p_status, case when p_transaction_type = 'income' then 'received' else 'paid' end);
begin
  if v_owner_id is null then
    raise exception 'É necessário entrar na conta.' using errcode = '28000';
  end if;
  if p_source_system is null or p_source_record_id is null then
    raise exception 'Informe o sistema e o registro de origem.' using errcode = '23514';
  end if;
  if p_transaction_type not in ('income', 'expense') then
    raise exception 'Tipo de lançamento inválido.' using errcode = '23514';
  end if;
  if p_action not in ('upsert', 'void') then
    raise exception 'Ação inválida.' using errcode = '23514';
  end if;

  select tx.id into v_transaction_id
    from public.finance_transactions as tx
   where tx.owner_id = v_owner_id
     and tx.idempotency_key = v_key
   order by tx.deleted_at nulls first
   limit 1
     for update;

  if v_transaction_id is null and p_existing_transaction_id is not null then
    select tx.id into v_transaction_id
      from public.finance_transactions as tx
     where tx.owner_id = v_owner_id
       and tx.id = p_existing_transaction_id
       for update;
  end if;

  if p_action = 'void' then
    if v_transaction_id is not null then
      update public.finance_transactions as tx
         set deleted_at = coalesce(tx.deleted_at, now())
       where tx.id = v_transaction_id and tx.owner_id = v_owner_id;
      return query select v_transaction_id, 'voided'::text;
    end if;
    return query select null::uuid, 'voided'::text;
  end if;

  if p_amount_cents is null or p_amount_cents <= 0 or p_transaction_date is null then
    raise exception 'Informe um valor e uma data válidos.' using errcode = '23514';
  end if;

  if v_transaction_id is not null then
    update public.finance_transactions as tx
       set amount_cents = p_amount_cents,
           transaction_date = p_transaction_date,
           due_date = coalesce(p_due_date, p_transaction_date),
           description = pg_catalog.left(p_description, 80),
           status = v_status,
           notes = p_notes,
           deleted_at = null
     where tx.id = v_transaction_id and tx.owner_id = v_owner_id;
    return query select v_transaction_id, 'active'::text;
  end if;

  begin
    insert into public.finance_transactions (
      owner_id, transaction_type, amount_cents, transaction_date, due_date,
      description, status, account_id, category_id, subcategory_id,
      payment_method, expense_nature, income_nature, recurrence, notes,
      source_system, source_record_id
    ) values (
      v_owner_id, p_transaction_type, p_amount_cents, p_transaction_date,
      coalesce(p_due_date, p_transaction_date),
      pg_catalog.left(p_description, 80), v_status, p_account_id, p_category_id,
      p_subcategory_id, p_payment_method, p_expense_nature, p_income_nature,
      'once', p_notes, p_source_system, p_source_record_id
    )
    returning id into v_transaction_id;
  exception when unique_violation then
    -- Concorrência: outra chamada criou o lançamento entre a busca e o insert.
    select tx.id into v_transaction_id
      from public.finance_transactions as tx
     where tx.owner_id = v_owner_id
       and tx.idempotency_key = v_key
       and tx.deleted_at is null
       for update;
    if v_transaction_id is null then raise; end if;
    update public.finance_transactions as tx
       set amount_cents = p_amount_cents,
           transaction_date = p_transaction_date,
           due_date = coalesce(p_due_date, p_transaction_date),
           description = pg_catalog.left(p_description, 80),
           status = v_status,
           notes = p_notes,
           deleted_at = null
     where tx.id = v_transaction_id and tx.owner_id = v_owner_id;
  end;

  return query select v_transaction_id, 'active'::text;
end;
$$;

revoke all on function public.sync_finance_entry_from_source(text, uuid, text, bigint, date, date, text, text, text, uuid, uuid, uuid, text, text, text, text, uuid) from public, anon;
grant execute on function public.sync_finance_entry_from_source(text, uuid, text, bigint, date, date, text, text, text, uuid, uuid, uuid, text, text, text, text, uuid) to authenticated;

notify pgrst, 'reload schema';
commit;
