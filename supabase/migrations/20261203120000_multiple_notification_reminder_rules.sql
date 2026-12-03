begin;

create table if not exists public.notification_reminder_rules (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  system_key text not null check (system_key in ('study', 'finance', 'vehicle')),
  condition_type text not null check (condition_type in ('inactivity', 'finance_due', 'vehicle_due')),
  reminders_enabled boolean not null default true,
  interval_hours integer null check (interval_hours is null or interval_hours between 1 and 24),
  lead_days integer null check (lead_days is null or lead_days between 0 and 30),
  reminder_message text not null check (char_length(btrim(reminder_message)) between 1 and 240),
  next_reminder_at timestamptz null,
  last_triggered_at timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (condition_type = 'inactivity' and interval_hours is not null and lead_days is null)
    or (condition_type in ('finance_due', 'vehicle_due') and interval_hours is null and lead_days is not null)
  ),
  check (
    (system_key = 'study' and condition_type = 'inactivity')
    or (system_key = 'finance' and condition_type in ('inactivity', 'finance_due'))
    or (system_key = 'vehicle' and condition_type in ('inactivity', 'vehicle_due'))
  )
);

create index if not exists notification_reminder_rules_inactivity_due_idx
  on public.notification_reminder_rules (next_reminder_at)
  where reminders_enabled and condition_type = 'inactivity';
create index if not exists notification_reminder_rules_owner_system_idx
  on public.notification_reminder_rules (owner_id, system_key);

create table if not exists public.notification_reminder_deliveries (
  rule_id uuid not null references public.notification_reminder_rules(id) on delete cascade,
  event_key text not null check (char_length(event_key) between 1 and 200),
  sent_at timestamptz not null default now(),
  primary key (rule_id, event_key)
);

alter table public.notification_reminder_rules enable row level security;
alter table public.notification_reminder_deliveries enable row level security;
revoke all on public.notification_reminder_rules, public.notification_reminder_deliveries from public, anon, authenticated;
grant select on public.notification_reminder_rules to authenticated;
grant select, update on public.notification_reminder_rules to service_role;
grant select, insert on public.notification_reminder_deliveries to service_role;

drop policy if exists notification_reminder_rules_owner_select on public.notification_reminder_rules;
create policy notification_reminder_rules_owner_select on public.notification_reminder_rules
for select to authenticated using ((select auth.uid()) = owner_id);

insert into public.notification_reminder_rules (
  owner_id, system_key, condition_type, reminders_enabled, interval_hours,
  lead_days, reminder_message, next_reminder_at
)
select
  legacy.owner_id,
  legacy.system_key,
  'inactivity',
  legacy.reminders_enabled,
  legacy.reminder_interval_hours,
  null,
  legacy.reminder_message,
  case
    when legacy.reminders_enabled then coalesce(
      legacy.next_reminder_at,
      now() + make_interval(hours => legacy.reminder_interval_hours)
    )
    else null
  end
from public.system_reminders as legacy
where not exists (
  select 1
  from public.notification_reminder_rules as existing
  where existing.owner_id = legacy.owner_id
    and existing.system_key = legacy.system_key
    and existing.condition_type = 'inactivity'
);

update public.system_reminders
set reminders_enabled = false,
    next_reminder_at = null,
    updated_at = now();

create or replace function public.save_notification_reminder_rule(
  p_rule_id uuid,
  p_system_key text,
  p_condition_type text,
  p_interval_hours integer,
  p_lead_days integer,
  p_enabled boolean,
  p_message text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner_id uuid := auth.uid();
  v_rule public.notification_reminder_rules%rowtype;
  v_limit integer;
  v_previous_condition text;
  v_previous_lead_days integer;
begin
  if v_owner_id is null then
    raise exception 'É necessário entrar na conta.';
  end if;
  if p_system_key is null or p_system_key not in ('study', 'finance', 'vehicle') then
    raise exception 'Sistema de lembrete inválido.';
  end if;
  if p_condition_type is null
     or (p_system_key = 'study' and p_condition_type <> 'inactivity')
     or (p_system_key = 'finance' and p_condition_type not in ('inactivity', 'finance_due'))
     or (p_system_key = 'vehicle' and p_condition_type not in ('inactivity', 'vehicle_due')) then
    raise exception 'Condição de lembrete inválida para este sistema.';
  end if;
  if p_enabled is null then
    raise exception 'A preferência de lembretes é inválida.';
  end if;
  if p_condition_type = 'inactivity'
     and (p_interval_hours is null or p_interval_hours not between 1 and 24 or p_lead_days is not null) then
    raise exception 'Escolha um intervalo entre 1 e 24 horas.';
  end if;
  if p_condition_type in ('finance_due', 'vehicle_due')
     and (p_lead_days is null or p_lead_days not between 0 and 30 or p_interval_hours is not null) then
    raise exception 'Escolha uma antecedência entre 0 e 30 dias.';
  end if;
  if p_message is null or char_length(btrim(p_message)) not between 1 and 240 then
    raise exception 'A mensagem deve ter entre 1 e 240 caracteres.';
  end if;

  perform pg_advisory_xact_lock(hashtext(v_owner_id::text), hashtext(p_system_key));
  v_limit := case when p_system_key = 'study' then 4 else 5 end;

  if p_rule_id is null then
    if (
      select count(*)
      from public.notification_reminder_rules
      where owner_id = v_owner_id and system_key = p_system_key
    ) >= v_limit then
      raise exception 'Este sistema já atingiu o limite de % regras.', v_limit;
    end if;

    insert into public.notification_reminder_rules (
      owner_id, system_key, condition_type, reminders_enabled, interval_hours,
      lead_days, reminder_message, next_reminder_at, last_triggered_at, updated_at
    )
    values (
      v_owner_id, p_system_key, p_condition_type, p_enabled, p_interval_hours,
      p_lead_days, btrim(p_message),
      case when p_enabled and p_condition_type = 'inactivity'
        then now() + make_interval(hours => p_interval_hours)
        else null
      end,
      null, now()
    )
    returning * into v_rule;
  else
    select condition_type, lead_days
    into v_previous_condition, v_previous_lead_days
    from public.notification_reminder_rules
    where id = p_rule_id
      and owner_id = v_owner_id
      and system_key = p_system_key
    for update;
    if not found then
      raise exception 'Regra de lembrete não encontrada.';
    end if;

    update public.notification_reminder_rules
    set condition_type = p_condition_type,
        reminders_enabled = p_enabled,
        interval_hours = p_interval_hours,
        lead_days = p_lead_days,
        reminder_message = btrim(p_message),
        next_reminder_at = case
          when p_enabled and p_condition_type = 'inactivity'
            then now() + make_interval(hours => p_interval_hours)
          else null
        end,
        last_triggered_at = null,
        updated_at = now()
    where id = p_rule_id
      and owner_id = v_owner_id
      and system_key = p_system_key
    returning * into v_rule;
    if not found then
      raise exception 'Regra de lembrete não encontrada.';
    end if;
    if v_previous_condition is distinct from p_condition_type
       or v_previous_lead_days is distinct from p_lead_days then
      delete from public.notification_reminder_deliveries
      where rule_id = v_rule.id;
    end if;
  end if;

  return jsonb_build_object(
    'id', v_rule.id,
    'system_key', v_rule.system_key,
    'condition_type', v_rule.condition_type,
    'reminders_enabled', v_rule.reminders_enabled,
    'interval_hours', v_rule.interval_hours,
    'lead_days', v_rule.lead_days,
    'reminder_message', v_rule.reminder_message,
    'next_reminder_at', v_rule.next_reminder_at,
    'last_triggered_at', v_rule.last_triggered_at
  );
end;
$$;

create or replace function public.delete_notification_reminder_rule(p_rule_id uuid)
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

  delete from public.notification_reminder_rules
  where id = p_rule_id and owner_id = v_owner_id;
  v_deleted := found;
  return jsonb_build_object('deleted', v_deleted);
end;
$$;

create or replace function public.record_notification_reminder_activity(p_system_key text)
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
  if p_system_key is null or p_system_key not in ('study', 'finance', 'vehicle') then
    raise exception 'Sistema de lembrete inválido.';
  end if;

  update public.notification_reminder_rules
  set next_reminder_at = now() + make_interval(hours => interval_hours),
      last_triggered_at = null,
      updated_at = now()
  where owner_id = v_owner_id
    and system_key = p_system_key
    and condition_type = 'inactivity'
    and reminders_enabled;

  return jsonb_build_object('applied', found);
end;
$$;

create or replace function public.apply_notification_reminder(p_rule_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rule public.notification_reminder_rules%rowtype;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Acesso não autorizado.';
  end if;

  update public.notification_reminder_rules
  set next_reminder_at = null,
      last_triggered_at = now(),
      updated_at = now()
  where id = p_rule_id
    and condition_type = 'inactivity'
    and reminders_enabled
    and next_reminder_at <= now()
  returning * into v_rule;

  if not found then
    return jsonb_build_object('applied', false);
  end if;

  return jsonb_build_object(
    'applied', true,
    'owner_id', v_rule.owner_id,
    'system_key', v_rule.system_key,
    'reminder_message', v_rule.reminder_message
  );
end;
$$;

create or replace function public.apply_notification_event_reminder(p_rule_id uuid, p_event_key text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rule public.notification_reminder_rules%rowtype;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Acesso não autorizado.';
  end if;
  if p_event_key is null or char_length(p_event_key) not between 1 and 200 then
    raise exception 'Evento de lembrete inválido.';
  end if;

  select * into v_rule
  from public.notification_reminder_rules
  where id = p_rule_id
    and reminders_enabled
    and condition_type in ('finance_due', 'vehicle_due');
  if not found then
    return jsonb_build_object('applied', false);
  end if;

  insert into public.notification_reminder_deliveries (rule_id, event_key)
  values (v_rule.id, p_event_key)
  on conflict (rule_id, event_key) do nothing;
  if not found then
    return jsonb_build_object('applied', false);
  end if;

  return jsonb_build_object(
    'applied', true,
    'owner_id', v_rule.owner_id,
    'system_key', v_rule.system_key,
    'reminder_message', v_rule.reminder_message
  );
end;
$$;

revoke all on function public.save_notification_reminder_rule(uuid, text, text, integer, integer, boolean, text) from public, anon;
revoke all on function public.delete_notification_reminder_rule(uuid) from public, anon;
revoke all on function public.record_notification_reminder_activity(text) from public, anon;
revoke all on function public.apply_notification_reminder(uuid) from public, anon, authenticated;
revoke all on function public.apply_notification_event_reminder(uuid, text) from public, anon, authenticated;
grant execute on function public.save_notification_reminder_rule(uuid, text, text, integer, integer, boolean, text) to authenticated;
grant execute on function public.delete_notification_reminder_rule(uuid) to authenticated;
grant execute on function public.record_notification_reminder_activity(text) to authenticated;
grant execute on function public.apply_notification_reminder(uuid) to service_role;
grant execute on function public.apply_notification_event_reminder(uuid, text) to service_role;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'notification_reminder_rules'
  ) then
    alter publication supabase_realtime add table public.notification_reminder_rules;
  end if;
end;
$$;

notify pgrst, 'reload schema';

commit;
