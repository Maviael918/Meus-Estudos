begin;

-- Fase 8: toque no Telegram depois de mais de 2h sem abrir o sistema.
-- Só guarda um carimbo de hora por usuário (quando o app foi aberto por
-- último). Nenhum dado de estudo, finanças ou Bem-estar vai para cá:
-- Bem-estar continua somente local e nunca é enviado ao Supabase.

create table if not exists public.app_activity_heartbeats (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  last_opened_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.app_activity_heartbeats enable row level security;
revoke all on public.app_activity_heartbeats from public, anon;
grant select, insert, update on public.app_activity_heartbeats to authenticated;

drop policy if exists app_activity_heartbeats_owner_select on public.app_activity_heartbeats;
create policy app_activity_heartbeats_owner_select on public.app_activity_heartbeats
for select to authenticated using ((select auth.uid()) = owner_id);

drop policy if exists app_activity_heartbeats_owner_insert on public.app_activity_heartbeats;
create policy app_activity_heartbeats_owner_insert on public.app_activity_heartbeats
for insert to authenticated with check ((select auth.uid()) = owner_id);

drop policy if exists app_activity_heartbeats_owner_update on public.app_activity_heartbeats;
create policy app_activity_heartbeats_owner_update on public.app_activity_heartbeats
for update to authenticated
using ((select auth.uid()) = owner_id)
with check ((select auth.uid()) = owner_id);

create or replace function public.set_app_activity_heartbeat_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists set_app_activity_heartbeat_updated_at on public.app_activity_heartbeats;
create trigger set_app_activity_heartbeat_updated_at
before update on public.app_activity_heartbeats
for each row execute function public.set_app_activity_heartbeat_updated_at();

-- Grava a última abertura do app para o usuário conectado. Sem RPC não
-- daria para fazer upsert por owner_id com a chave pública sem expor
-- escrita livre; a função só toca a linha do próprio usuário.
create or replace function public.record_app_activity()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner_id uuid := auth.uid();
  v_opened_at timestamptz;
begin
  if v_owner_id is null then
    raise exception 'É necessário entrar na conta.';
  end if;

  insert into public.app_activity_heartbeats (owner_id, last_opened_at)
  values (v_owner_id, now())
  on conflict (owner_id) do update
    set last_opened_at = excluded.last_opened_at
  returning last_opened_at into v_opened_at;

  return jsonb_build_object('last_opened_at', v_opened_at);
end;
$$;

revoke all on function public.record_app_activity() from public, anon;
grant execute on function public.record_app_activity() to authenticated;

notify pgrst, 'reload schema';

commit;
