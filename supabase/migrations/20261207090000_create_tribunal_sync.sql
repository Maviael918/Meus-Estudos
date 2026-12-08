begin;

-- Fase 12: Tribunal sincroniza pelo Supabase.
-- Uma linha por usuário com o estado inteiro do Tribunal (leis, casos,
-- descumprimentos e recursos) em JSONB, para o celular e o PC mostrarem
-- o mesmo Tribunal. Nada de Bem-estar vai para cá: Bem-estar continua
-- somente local e nunca é enviado ao Supabase.
-- Última escrita vence: o app compara o updated_at local com o updated_at
-- do servidor e fica com o mais recente; em empate, fica o local.
-- Escrita direta com RLS, como study_progress: as políticas só deixam o
-- dono da linha ler e escrever nela, então não precisa de RPC.
-- NÃO aplicar automaticamente: o usuário aplica esta migração à mão no
-- editor SQL do painel do Supabase, como nas Fases 1 e 8.

create table if not exists public.tribunal_sync (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.tribunal_sync enable row level security;
revoke all on public.tribunal_sync from public, anon;
grant select, insert, update on public.tribunal_sync to authenticated;

drop policy if exists tribunal_sync_owner_select on public.tribunal_sync;
create policy tribunal_sync_owner_select on public.tribunal_sync
for select to authenticated using ((select auth.uid()) = owner_id);

drop policy if exists tribunal_sync_owner_insert on public.tribunal_sync;
create policy tribunal_sync_owner_insert on public.tribunal_sync
for insert to authenticated with check ((select auth.uid()) = owner_id);

drop policy if exists tribunal_sync_owner_update on public.tribunal_sync;
create policy tribunal_sync_owner_update on public.tribunal_sync
for update to authenticated
using ((select auth.uid()) = owner_id)
with check ((select auth.uid()) = owner_id);

create or replace function public.set_tribunal_sync_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists set_tribunal_sync_updated_at on public.tribunal_sync;
create trigger set_tribunal_sync_updated_at
before update on public.tribunal_sync
for each row execute function public.set_tribunal_sync_updated_at();

notify pgrst, 'reload schema';

commit;
