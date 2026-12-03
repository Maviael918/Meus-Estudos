begin;

create table if not exists public.system_reminders (
  owner_id uuid not null references auth.users(id) on delete cascade,
  system_key text not null check (system_key in ('finance', 'vehicle')),
  reminders_enabled boolean not null default false,
  reminder_interval_hours integer not null default 2
    check (reminder_interval_hours between 1 and 24),
  reminder_message text not null default 'Acesse este sistema para manter sua rotina em dia.'
    check (char_length(btrim(reminder_message)) between 1 and 240),
  next_reminder_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (owner_id, system_key)
);

create index if not exists system_reminders_due_idx
  on public.system_reminders (next_reminder_at)
  where reminders_enabled;

alter table public.system_reminders enable row level security;
revoke all on public.system_reminders from public, anon, authenticated;
grant select on public.system_reminders to authenticated;
grant select, update on public.system_reminders to service_role;

drop policy if exists system_reminders_owner_select on public.system_reminders;
create policy system_reminders_owner_select on public.system_reminders
for select to authenticated using ((select auth.uid()) = owner_id);

create or replace function public.delete_study_reminder_settings()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner_id uuid := auth.uid();
begin
  if v_owner_id is null then
    raise exception 'É necessário entrar na conta.';
  end if;

  update public.study_reminders
  set reminders_enabled = false,
      reminder_interval_hours = 2,
      reminder_message = 'Você tem metas de estudo para alcançar. Reserve um tempo para estudar agora e continue avançando!',
      next_reminder_at = null,
      warning_sent_at = null,
      penalty_at = null,
      updated_at = now()
  where owner_id = v_owner_id;

  return jsonb_build_object('deleted', found);
end;
$$;

create or replace function public.update_system_reminder_settings(
  p_system_key text,
  p_enabled boolean,
  p_interval_hours integer,
  p_message text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner_id uuid := auth.uid();
  v_state public.system_reminders%rowtype;
begin
  if v_owner_id is null then
    raise exception 'É necessário entrar na conta.';
  end if;
  if p_system_key is null or p_system_key not in ('finance', 'vehicle') then
    raise exception 'Sistema de lembrete inválido.';
  end if;
  if p_enabled is null then
    raise exception 'A preferência de lembretes é inválida.';
  end if;
  if p_interval_hours is null or p_interval_hours not between 1 and 24 then
    raise exception 'Escolha um intervalo entre 1 e 24 horas.';
  end if;
  if p_message is null or char_length(btrim(p_message)) not between 1 and 240 then
    raise exception 'A mensagem deve ter entre 1 e 240 caracteres.';
  end if;

  insert into public.system_reminders (
    owner_id, system_key, reminders_enabled, reminder_interval_hours, reminder_message, next_reminder_at
  )
  values (
    v_owner_id, p_system_key, p_enabled, p_interval_hours, btrim(p_message),
    case when p_enabled then now() + make_interval(hours => p_interval_hours) else null end
  )
  on conflict (owner_id, system_key) do update set
    reminders_enabled = excluded.reminders_enabled,
    reminder_interval_hours = excluded.reminder_interval_hours,
    reminder_message = excluded.reminder_message,
    next_reminder_at = case
      when excluded.reminders_enabled then now() + make_interval(hours => excluded.reminder_interval_hours)
      else null
    end,
    updated_at = now()
  returning * into v_state;

  return jsonb_build_object(
    'system_key', v_state.system_key,
    'reminders_enabled', v_state.reminders_enabled,
    'reminder_interval_hours', v_state.reminder_interval_hours,
    'reminder_message', v_state.reminder_message
  );
end;
$$;

create or replace function public.delete_system_reminder_settings(p_system_key text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner_id uuid := auth.uid();
  v_deleted boolean;
begin
  if v_owner_id is null then
    raise exception 'É necessário entrar na conta.';
  end if;
  if p_system_key is null or p_system_key not in ('finance', 'vehicle') then
    raise exception 'Sistema de lembrete inválido.';
  end if;

  delete from public.system_reminders
  where owner_id = v_owner_id and system_key = p_system_key;
  v_deleted := found;

  return jsonb_build_object('deleted', v_deleted);
end;
$$;

create or replace function public.record_system_reminder_activity(p_system_key text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner_id uuid := auth.uid();
  v_state public.system_reminders%rowtype;
begin
  if v_owner_id is null then
    raise exception 'É necessário entrar na conta.';
  end if;
  if p_system_key is null or p_system_key not in ('finance', 'vehicle') then
    raise exception 'Sistema de lembrete inválido.';
  end if;

  update public.system_reminders
  set next_reminder_at = now() + make_interval(hours => reminder_interval_hours),
      updated_at = now()
  where owner_id = v_owner_id and system_key = p_system_key and reminders_enabled
  returning * into v_state;

  return jsonb_build_object('applied', found);
end;
$$;

create or replace function public.apply_system_reminder(p_owner_id uuid, p_system_key text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_state public.system_reminders%rowtype;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Acesso não autorizado.';
  end if;
  if p_system_key is null or p_system_key not in ('finance', 'vehicle') then
    raise exception 'Sistema de lembrete inválido.';
  end if;

  update public.system_reminders
  set next_reminder_at = now() + make_interval(hours => reminder_interval_hours),
      updated_at = now()
  where owner_id = p_owner_id and system_key = p_system_key
    and reminders_enabled and next_reminder_at <= now()
  returning * into v_state;

  if not found then
    return jsonb_build_object('applied', false);
  end if;

  return jsonb_build_object(
    'applied', true,
    'reminder_message', v_state.reminder_message,
    'reminder_interval_hours', v_state.reminder_interval_hours
  );
end;
$$;

revoke all on function public.delete_study_reminder_settings() from public, anon;
revoke all on function public.update_system_reminder_settings(text, boolean, integer, text) from public, anon;
revoke all on function public.delete_system_reminder_settings(text) from public, anon;
revoke all on function public.record_system_reminder_activity(text) from public, anon;
revoke all on function public.apply_system_reminder(uuid, text) from public, anon, authenticated;
grant execute on function public.delete_study_reminder_settings() to authenticated;
grant execute on function public.update_system_reminder_settings(text, boolean, integer, text) to authenticated;
grant execute on function public.delete_system_reminder_settings(text) to authenticated;
grant execute on function public.record_system_reminder_activity(text) to authenticated;
grant execute on function public.apply_system_reminder(uuid, text) to service_role;

do $$
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'system_reminders'
  ) then
    alter publication supabase_realtime add table public.system_reminders;
  end if;
end;
$$;

notify pgrst, 'reload schema';

commit;
