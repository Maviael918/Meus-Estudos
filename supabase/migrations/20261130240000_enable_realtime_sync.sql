begin;

do $$
declare
  table_name text;
  realtime_tables text[] := array[
    'study_progress',
    'study_reminders',
    'finance_accounts',
    'finance_categories',
    'finance_subcategories',
    'finance_transactions',
    'finance_debts',
    'finance_debt_installments',
    'finance_debt_payments',
    'finance_budgets',
    'finance_goals',
    'finance_goal_contributions',
    'vehicles',
    'vehicle_records'
  ];
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;

  foreach table_name in array realtime_tables loop
    if to_regclass(format('public.%I', table_name)) is null then
      raise exception 'Missing public.% table. Apply the study, finance, and vehicle migrations first.', table_name;
    end if;

    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = table_name
    ) then
      execute format('alter publication %I add table public.%I', 'supabase_realtime', table_name);
    end if;
  end loop;
end;
$$;

commit;
