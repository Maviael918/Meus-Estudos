begin;

alter table public.vehicles
  add column if not exists monthly_budget_cents bigint not null default 0
    check (monthly_budget_cents >= 0),
  add column if not exists expense_types text[] not null
    default array['Manutenção', 'Seguro', 'Combustível', 'Documentação', 'Outros'];

alter table public.vehicle_records
  add column if not exists expense_category text not null default 'Outros'
    check (char_length(btrim(expense_category)) between 1 and 40);

create index if not exists vehicle_records_owner_due_date_idx
  on public.vehicle_records (owner_id, due_date desc);

notify pgrst, 'reload schema';
commit;
