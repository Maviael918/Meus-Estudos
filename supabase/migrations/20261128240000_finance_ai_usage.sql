begin;

create table if not exists public.finance_ai_usage (
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  usage_date date not null default current_date,
  request_count integer not null default 0 check (request_count between 0 and 20),
  primary key (owner_id, usage_date)
);

alter table public.finance_ai_usage enable row level security;
drop policy if exists finance_ai_usage_owner_select on public.finance_ai_usage;
create policy finance_ai_usage_owner_select on public.finance_ai_usage
for select to authenticated using ((select auth.uid()) = owner_id);
grant select on public.finance_ai_usage to authenticated;
revoke all on public.finance_ai_usage from anon;

create or replace function public.reserve_finance_ai_request()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner_id uuid := auth.uid();
  v_count integer;
begin
  if v_owner_id is null then
    raise exception 'É necessário entrar na conta.' using errcode = '28000';
  end if;

  insert into public.finance_ai_usage (owner_id, usage_date, request_count)
  values (v_owner_id, (now() at time zone 'America/Sao_Paulo')::date, 1)
  on conflict (owner_id, usage_date) do update
    set request_count = public.finance_ai_usage.request_count + 1
    where public.finance_ai_usage.request_count < 20
  returning request_count into v_count;

  if v_count is null then
    raise exception 'Limite diário de 20 consultas da IA atingido.' using errcode = 'P0001';
  end if;
  return v_count;
end;
$$;

revoke all on function public.reserve_finance_ai_request() from public, anon;
grant execute on function public.reserve_finance_ai_request() to authenticated;

commit;
