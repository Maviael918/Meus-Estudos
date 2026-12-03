begin;

create table if not exists public.study_reminders (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  points integer not null default 0 check (points >= 0),
  reminders_enabled boolean not null default false,
  next_reminder_at timestamptz,
  warning_sent_at timestamptz,
  penalty_at timestamptz,
  last_answer_at timestamptz,
  updated_at timestamptz not null default now()
);

create index if not exists study_reminders_due_idx
  on public.study_reminders (next_reminder_at)
  where reminders_enabled;

create table if not exists public.study_push_subscriptions (
  endpoint text primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

create index if not exists study_push_subscriptions_owner_idx
  on public.study_push_subscriptions (owner_id);

alter table public.study_reminders enable row level security;
alter table public.study_push_subscriptions enable row level security;

revoke all on public.study_reminders from public, anon, authenticated;
grant select on public.study_reminders to authenticated;

revoke all on public.study_push_subscriptions from public, anon;
grant select, insert, update, delete on public.study_push_subscriptions to authenticated;

drop policy if exists study_reminders_owner_select on public.study_reminders;
create policy study_reminders_owner_select on public.study_reminders
for select to authenticated using ((select auth.uid()) = owner_id);

drop policy if exists study_push_subscriptions_owner_select on public.study_push_subscriptions;
create policy study_push_subscriptions_owner_select on public.study_push_subscriptions
for select to authenticated using ((select auth.uid()) = owner_id);

drop policy if exists study_push_subscriptions_owner_insert on public.study_push_subscriptions;
create policy study_push_subscriptions_owner_insert on public.study_push_subscriptions
for insert to authenticated with check ((select auth.uid()) = owner_id);

drop policy if exists study_push_subscriptions_owner_update on public.study_push_subscriptions;
create policy study_push_subscriptions_owner_update on public.study_push_subscriptions
for update to authenticated using ((select auth.uid()) = owner_id)
with check ((select auth.uid()) = owner_id);

drop policy if exists study_push_subscriptions_owner_delete on public.study_push_subscriptions;
create policy study_push_subscriptions_owner_delete on public.study_push_subscriptions
for delete to authenticated using ((select auth.uid()) = owner_id);

create or replace function public.initialize_study_points(p_initial_points integer default 0)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner_id uuid := auth.uid();
  v_state public.study_reminders%rowtype;
begin
  if v_owner_id is null then
    raise exception 'É necessário entrar na conta.';
  end if;

  insert into public.study_reminders (owner_id, points)
  values (v_owner_id, greatest(coalesce(p_initial_points, 0), 0))
  on conflict (owner_id) do nothing;

  select * into v_state from public.study_reminders where owner_id = v_owner_id;
  return jsonb_build_object('points', v_state.points, 'reminders_enabled', v_state.reminders_enabled);
end;
$$;

create or replace function public.record_study_answer(p_points integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner_id uuid := auth.uid();
  v_state public.study_reminders%rowtype;
begin
  if v_owner_id is null then
    raise exception 'É necessário entrar na conta.';
  end if;
  if p_points is null or p_points not in (0, 2, 4) then
    raise exception 'Pontuação de resposta inválida.';
  end if;

  insert into public.study_reminders (owner_id, points, last_answer_at)
  values (v_owner_id, p_points, now())
  on conflict (owner_id) do update set
    points = least(2147483647::bigint, public.study_reminders.points::bigint + excluded.points)::integer,
    last_answer_at = now(),
    next_reminder_at = case
      when public.study_reminders.reminders_enabled then now() + interval '2 hours'
      else null
    end,
    warning_sent_at = null,
    penalty_at = null,
    updated_at = now()
  returning * into v_state;

  return jsonb_build_object(
    'points', v_state.points,
    'reminders_enabled', v_state.reminders_enabled
  );
end;
$$;

create or replace function public.set_study_reminders(p_enabled boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner_id uuid := auth.uid();
  v_state public.study_reminders%rowtype;
begin
  if v_owner_id is null then
    raise exception 'É necessário entrar na conta.';
  end if;
  if p_enabled is null then
    raise exception 'A preferência de lembretes é inválida.';
  end if;

  insert into public.study_reminders (owner_id, reminders_enabled, next_reminder_at)
  values (v_owner_id, p_enabled, case when p_enabled then now() + interval '2 hours' else null end)
  on conflict (owner_id) do update set
    reminders_enabled = excluded.reminders_enabled,
    next_reminder_at = case
      when excluded.reminders_enabled and not public.study_reminders.reminders_enabled
        then now() + interval '2 hours'
      when not excluded.reminders_enabled then null
      else public.study_reminders.next_reminder_at
    end,
    warning_sent_at = null,
    penalty_at = null,
    updated_at = now()
  returning * into v_state;

  return jsonb_build_object(
    'points', v_state.points,
    'reminders_enabled', v_state.reminders_enabled
  );
end;
$$;

create or replace function public.apply_study_reminder(p_owner_id uuid, p_phase text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_state public.study_reminders%rowtype;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Acesso não autorizado.';
  end if;

  if p_phase = 'warning' then
    update public.study_reminders
    set warning_sent_at = now(), penalty_at = now() + interval '30 minutes', updated_at = now()
    where owner_id = p_owner_id and reminders_enabled
      and warning_sent_at is null and next_reminder_at <= now()
    returning * into v_state;
  elsif p_phase = 'penalty' then
    update public.study_reminders
    set points = greatest(points - 4, 0),
        next_reminder_at = now() + interval '2 hours',
        warning_sent_at = null,
        penalty_at = null,
        updated_at = now()
    where owner_id = p_owner_id and reminders_enabled
      and warning_sent_at is not null and penalty_at <= now()
    returning * into v_state;
  else
    raise exception 'Fase de lembrete inválida.';
  end if;

  if not found then
    return jsonb_build_object('applied', false);
  end if;

  return jsonb_build_object(
    'applied', true,
    'points', v_state.points,
    'reminders_enabled', v_state.reminders_enabled
  );
end;
$$;

revoke all on function public.initialize_study_points(integer) from public, anon;
revoke all on function public.record_study_answer(integer) from public, anon;
revoke all on function public.set_study_reminders(boolean) from public, anon;
revoke all on function public.apply_study_reminder(uuid, text) from public, anon, authenticated;
grant execute on function public.initialize_study_points(integer) to authenticated;
grant execute on function public.record_study_answer(integer) to authenticated;
grant execute on function public.set_study_reminders(boolean) to authenticated;
grant execute on function public.apply_study_reminder(uuid, text) to service_role;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'study_reminders'
    ) then
    alter publication supabase_realtime add table public.study_reminders;
  end if;
end;
$$;

notify pgrst, 'reload schema';

commit;
