begin;

alter table public.finance_transactions
  add column if not exists income_nature text null
  check (income_nature is null or (transaction_type = 'income' and income_nature in ('fixed', 'variable')));

commit;
