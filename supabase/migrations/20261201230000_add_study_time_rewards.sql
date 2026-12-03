begin;

alter table public.study_reminders
  add column if not exists study_seconds bigint not null default 0 check (study_seconds >= 0),
  add column if not exists study_remainder_seconds integer not null default 0
    check (study_remainder_seconds between 0 and 1799),
  add column if not exists timer_session_id uuid,
  add column if not exists timer_last_heartbeat_at timestamptz;

drop function if exists public.initialize_study_points(integer);

create or replace function public.initialize_study_points(
  p_initial_points integer default 0,
  p_initial_study_seconds bigint default 0,
  p_initial_remainder_seconds integer default 0
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner_id uuid := auth.uid();
  v_state public.study_reminders%rowtype;
  v_initial_seconds bigint := greatest(coalesce(p_initial_study_seconds, 0), 0);
  v_initial_remainder integer;
begin
  if v_owner_id is null then
    raise exception 'É necessário entrar na conta.';
  end if;

  v_initial_remainder := case
    when p_initial_remainder_seconds between 0 and 1799 then p_initial_remainder_seconds
    else mod(v_initial_seconds, 1800)::integer
  end;

  insert into public.study_reminders (
    owner_id, points, study_seconds, study_remainder_seconds
  )
  values (
    v_owner_id,
    greatest(coalesce(p_initial_points, 0), 0),
    v_initial_seconds,
    v_initial_remainder
  )
  on conflict (owner_id) do nothing;

  select * into v_state from public.study_reminders where owner_id = v_owner_id;
  return jsonb_build_object(
    'points', v_state.points,
    'reminders_enabled', v_state.reminders_enabled,
    'study_seconds', v_state.study_seconds,
    'study_remainder_seconds', v_state.study_remainder_seconds
  );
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
    'reminders_enabled', v_state.reminders_enabled,
    'study_seconds', v_state.study_seconds,
    'study_remainder_seconds', v_state.study_remainder_seconds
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
    'reminders_enabled', v_state.reminders_enabled,
    'study_seconds', v_state.study_seconds,
    'study_remainder_seconds', v_state.study_remainder_seconds
  );
end;
$$;

create or replace function public.record_study_time(p_session_id uuid, p_active boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner_id uuid := auth.uid();
  v_state public.study_reminders%rowtype;
  v_elapsed_seconds integer := 0;
  v_total_remainder integer;
  v_awarded_points integer := 0;
begin
  if v_owner_id is null then
    raise exception 'É necessário entrar na conta.';
  end if;
  if p_session_id is null or p_active is null then
    raise exception 'Sessão de estudo inválida.';
  end if;

  insert into public.study_reminders (owner_id) values (v_owner_id)
  on conflict (owner_id) do nothing;

  select * into v_state
  from public.study_reminders
  where owner_id = v_owner_id
  for update;

  if v_state.timer_last_heartbeat_at is not null
    and (p_active or v_state.timer_session_id = p_session_id) then
    v_elapsed_seconds := floor(
      extract(epoch from (now() - v_state.timer_last_heartbeat_at))
    )::integer;
    if v_elapsed_seconds < 0 or v_elapsed_seconds > 60 then
      v_elapsed_seconds := 0;
    end if;
  end if;

  v_total_remainder := v_state.study_remainder_seconds + v_elapsed_seconds;
  v_awarded_points := (v_total_remainder / 1800) * 15;

  update public.study_reminders
  set study_seconds = study_seconds + v_elapsed_seconds,
      study_remainder_seconds = mod(v_total_remainder, 1800),
      points = least(2147483647::bigint, points::bigint + v_awarded_points)::integer,
      timer_session_id = case when p_active then p_session_id else null end,
      timer_last_heartbeat_at = case when p_active then now() else null end,
      updated_at = now()
  where owner_id = v_owner_id
  returning * into v_state;

  return jsonb_build_object(
    'points', v_state.points,
    'reminders_enabled', v_state.reminders_enabled,
    'study_seconds', v_state.study_seconds,
    'study_remainder_seconds', v_state.study_remainder_seconds,
    'awarded_points', v_awarded_points
  );
end;
$$;

revoke all on function public.initialize_study_points(integer, bigint, integer) from public, anon;
revoke all on function public.record_study_time(uuid, boolean) from public, anon;
grant execute on function public.initialize_study_points(integer, bigint, integer) to authenticated;
grant execute on function public.record_study_time(uuid, boolean) to authenticated;

notify pgrst, 'reload schema';

commit;
