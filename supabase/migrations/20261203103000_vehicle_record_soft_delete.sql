begin;

alter table public.vehicle_records
  add column if not exists deleted_at timestamptz;

create or replace function public.delete_vehicle_record(p_record_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner_id uuid := auth.uid();
  v_finance_transaction_id uuid;
  v_deleted boolean;
begin
  if v_owner_id is null then
    raise exception 'É necessário entrar na conta.';
  end if;

  select finance_transaction_id into v_finance_transaction_id
  from public.vehicle_records
  where id = p_record_id and owner_id = v_owner_id and deleted_at is null
  for update;

  if not found then
    return jsonb_build_object('deleted', false);
  end if;

  if v_finance_transaction_id is not null then
    update public.finance_transactions
    set deleted_at = coalesce(deleted_at, now())
    where id = v_finance_transaction_id and owner_id = v_owner_id;
  end if;

  update public.vehicle_records
  set deleted_at = coalesce(deleted_at, now())
  where id = p_record_id and owner_id = v_owner_id and deleted_at is null;
  v_deleted := found;

  return jsonb_build_object('deleted', v_deleted);
end;
$$;

revoke all on function public.delete_vehicle_record(uuid) from public, anon;
grant execute on function public.delete_vehicle_record(uuid) to authenticated;

notify pgrst, 'reload schema';

commit;
