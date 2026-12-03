begin;

create or replace function public.validate_finance_recurring_parent()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.recurring_parent_id is not null and not exists (
    select 1 from public.finance_transactions as parent
     where parent.id = new.recurring_parent_id and parent.owner_id = new.owner_id
       and parent.transaction_type = new.transaction_type and parent.id <> new.id
       and parent.recurring_parent_id is null and parent.recurrence <> 'once'
  ) then
    raise exception 'A recorrência precisa apontar para um lançamento recorrente do mesmo usuário.' using errcode = '23503';
  end if;
  return new;
end;
$$;

create or replace function public.validate_finance_debt_payment()
returns trigger language plpgsql set search_path = '' as $$
declare
  v_debt_amount bigint;
  v_installment_amount bigint;
  v_existing_debt_payments bigint;
  v_existing_installment_payments bigint;
begin
  select debt.original_amount_cents into v_debt_amount
    from public.finance_debts as debt
   where debt.id = new.debt_id and debt.owner_id = new.owner_id
   for update;
  if not found then
    raise exception 'A dívida não pertence a este usuário.' using errcode = '23503';
  end if;

  select coalesce(sum(payment.amount_cents), 0) into v_existing_debt_payments
    from public.finance_debt_payments as payment
   where payment.debt_id = new.debt_id and payment.owner_id = new.owner_id
     and payment.id <> coalesce(new.id, '00000000-0000-0000-0000-000000000000'::uuid);
  if v_existing_debt_payments + new.amount_cents > v_debt_amount then
    raise exception 'O pagamento excede o saldo devedor.' using errcode = '23514';
  end if;

  if new.installment_id is not null then
    select installment.amount_cents into v_installment_amount
      from public.finance_debt_installments as installment
     where installment.id = new.installment_id and installment.debt_id = new.debt_id and installment.owner_id = new.owner_id
     for update;
    if not found then
      raise exception 'A parcela não pertence à dívida selecionada.' using errcode = '23503';
    end if;
    select coalesce(sum(payment.amount_cents), 0) into v_existing_installment_payments
      from public.finance_debt_payments as payment
     where payment.installment_id = new.installment_id and payment.owner_id = new.owner_id
       and payment.id <> coalesce(new.id, '00000000-0000-0000-0000-000000000000'::uuid);
    if v_existing_installment_payments + new.amount_cents > v_installment_amount then
      raise exception 'O pagamento excede o saldo da parcela.' using errcode = '23514';
    end if;
  end if;

  if not exists (
    select 1 from public.finance_transactions as movement
     where movement.id = new.transaction_id and movement.owner_id = new.owner_id
       and movement.transaction_type = 'expense' and movement.status = 'paid'
       and movement.amount_cents = new.amount_cents and movement.debt_id = new.debt_id
       and movement.debt_installment_id is not distinct from new.installment_id
       and movement.deleted_at is null
  ) then
    raise exception 'O pagamento precisa corresponder à despesa paga da dívida.' using errcode = '23514';
  end if;
  return new;
end;
$$;

drop trigger if exists finance_transactions_validate_recurring_parent on public.finance_transactions;
create trigger finance_transactions_validate_recurring_parent
before insert or update of recurring_parent_id, owner_id, transaction_type
on public.finance_transactions for each row execute function public.validate_finance_recurring_parent();

create unique index if not exists finance_transactions_recurring_occurrence_unique
  on public.finance_transactions (owner_id, recurring_parent_id, transaction_date)
  where recurring_parent_id is not null and deleted_at is null;

commit;
