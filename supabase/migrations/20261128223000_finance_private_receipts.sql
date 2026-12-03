begin;

alter table public.finance_transactions
  add column if not exists receipt_path text null;

create or replace function public.validate_finance_receipt_path()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.receipt_path is not null and new.receipt_path !~ ('^' || new.owner_id::text || '/' || new.id::text || '/[^/]+$') then
    raise exception 'O comprovante precisa ficar na pasta privada deste usuário e lançamento.' using errcode = '23514';
  end if;
  return new;
end;
$$;

drop trigger if exists finance_transactions_validate_receipt_path on public.finance_transactions;
create trigger finance_transactions_validate_receipt_path
before insert or update of receipt_path, owner_id, id
on public.finance_transactions for each row execute function public.validate_finance_receipt_path();

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('finance-receipts', 'finance-receipts', false, 10485760, array['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = false, file_size_limit = 10485760,
  allowed_mime_types = array['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];

drop policy if exists "Finance users read own receipts" on storage.objects;
create policy "Finance users read own receipts" on storage.objects
for select to authenticated
using (bucket_id = 'finance-receipts' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "Finance users upload own receipts" on storage.objects;
create policy "Finance users upload own receipts" on storage.objects
for insert to authenticated
with check (bucket_id = 'finance-receipts' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "Finance users delete own receipts" on storage.objects;
create policy "Finance users delete own receipts" on storage.objects
for delete to authenticated
using (bucket_id = 'finance-receipts' and (storage.foldername(name))[1] = (select auth.uid())::text);

commit;
