begin;

create or replace function public.register_finance_debt_payment(
  p_transaction_id uuid,
  p_payment_id uuid,
  p_debt_id uuid,
  p_installment_id uuid,
  p_account_id uuid,
  p_amount_cents bigint,
  p_paid_on date
)
returns table (transaction_id uuid, payment_id uuid)
language plpgsql
set search_path = ''
as $$
declare
  v_owner_id uuid := auth.uid();
  v_creditor text;
  v_original_amount bigint;
  v_paid_total bigint;
begin
  if v_owner_id is null then
    raise exception 'É necessário entrar na conta.' using errcode = '28000';
  end if;
  if p_amount_cents is null or p_amount_cents <= 0 or p_paid_on is null then
    raise exception 'Informe um valor e uma data válidos.' using errcode = '23514';
  end if;

  select debt.creditor, debt.original_amount_cents into v_creditor, v_original_amount
    from public.finance_debts as debt
   where debt.id = p_debt_id and debt.owner_id = v_owner_id and debt.status <> 'archived'
   for update;
  if not found then
    raise exception 'A dívida não pertence a este usuário ou está arquivada.' using errcode = '23503';
  end if;

  insert into public.finance_transactions (
    id, owner_id, transaction_type, amount_cents, transaction_date, due_date, description,
    status, account_id, debt_id, debt_installment_id, recurrence
  ) values (
    p_transaction_id, v_owner_id, 'expense', p_amount_cents, p_paid_on, p_paid_on,
    pg_catalog.left('Pagamento de dívida: ' || v_creditor, 80), 'paid', p_account_id, p_debt_id, p_installment_id, 'once'
  );

  insert into public.finance_debt_payments (
    id, owner_id, debt_id, installment_id, transaction_id, amount_cents, paid_at
  ) values (
    p_payment_id, v_owner_id, p_debt_id, p_installment_id, p_transaction_id, p_amount_cents, p_paid_on
  );

  select coalesce(sum(payment.amount_cents), 0) into v_paid_total
    from public.finance_debt_payments as payment
   where payment.debt_id = p_debt_id and payment.owner_id = v_owner_id;
  update public.finance_debts as debt
     set status = case when v_paid_total >= v_original_amount then 'paid' else 'active' end
   where debt.id = p_debt_id and debt.owner_id = v_owner_id;

  return query select p_transaction_id, p_payment_id;
end;
$$;

revoke all on function public.register_finance_debt_payment(uuid, uuid, uuid, uuid, uuid, bigint, date) from public, anon;
grant execute on function public.register_finance_debt_payment(uuid, uuid, uuid, uuid, uuid, bigint, date) to authenticated;

commit;
