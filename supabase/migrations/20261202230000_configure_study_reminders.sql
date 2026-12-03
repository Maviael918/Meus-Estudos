begin;

alter table public.study_reminders
  add column if not exists reminder_interval_hours integer not null default 2
    check (reminder_interval_hours between 1 and 24),
  add column if not exists reminder_message text not null
    default 'Você tem metas de estudo para alcançar. Reserve um tempo para estudar agora e continue avançando!'
    check (char_length(btrim(reminder_message)) between 1 and 240);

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
    'study_remainder_seconds', v_state.study_remainder_seconds,
    'reminder_interval_hours', v_state.reminder_interval_hours,
    'reminder_message', v_state.reminder_message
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
      when public.study_reminders.reminders_enabled
        then now() + make_interval(hours => public.study_reminders.reminder_interval_hours)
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
    'study_remainder_seconds', v_state.study_remainder_seconds,
    'reminder_interval_hours', v_state.reminder_interval_hours,
    'reminder_message', v_state.reminder_message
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
  values (
    v_owner_id,
    p_enabled,
    case when p_enabled then now() + interval '2 hours' else null end
  )
  on conflict (owner_id) do update set
    reminders_enabled = excluded.reminders_enabled,
    next_reminder_at = case
      when excluded.reminders_enabled and not public.study_reminders.reminders_enabled
        then now() + make_interval(hours => public.study_reminders.reminder_interval_hours)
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
    'study_remainder_seconds', v_state.study_remainder_seconds,
    'reminder_interval_hours', v_state.reminder_interval_hours,
    'reminder_message', v_state.reminder_message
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
        next_reminder_at = now() + make_interval(hours => public.study_reminders.reminder_interval_hours),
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
    'reminders_enabled', v_state.reminders_enabled,
    'reminder_interval_hours', v_state.reminder_interval_hours,
    'reminder_message', v_state.reminder_message
  );
end;
$$;

create or replace function public.update_study_reminder_settings(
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
  v_state public.study_reminders%rowtype;
begin
  if v_owner_id is null then
    raise exception 'É necessário entrar na conta.';
  end if;
  if p_interval_hours is null or p_interval_hours not between 1 and 24 then
    raise exception 'Escolha um intervalo entre 1 e 24 horas.';
  end if;
  if p_message is null or char_length(btrim(p_message)) not between 1 and 240 then
    raise exception 'A mensagem deve ter entre 1 e 240 caracteres.';
  end if;

  insert into public.study_reminders (owner_id, reminder_interval_hours, reminder_message)
  values (v_owner_id, p_interval_hours, btrim(p_message))
  on conflict (owner_id) do update set
    reminder_interval_hours = excluded.reminder_interval_hours,
    reminder_message = excluded.reminder_message,
    next_reminder_at = case
      when public.study_reminders.reminders_enabled
        then now() + make_interval(hours => excluded.reminder_interval_hours)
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
    'study_remainder_seconds', v_state.study_remainder_seconds,
    'reminder_interval_hours', v_state.reminder_interval_hours,
    'reminder_message', v_state.reminder_message
  );
end;
$$;

revoke all on function public.initialize_study_points(integer, bigint, integer) from public, anon;
revoke all on function public.record_study_answer(integer) from public, anon;
revoke all on function public.set_study_reminders(boolean) from public, anon;
revoke all on function public.apply_study_reminder(uuid, text) from public, anon, authenticated;
revoke all on function public.update_study_reminder_settings(integer, text) from public, anon;
grant execute on function public.initialize_study_points(integer, bigint, integer) to authenticated;
grant execute on function public.record_study_answer(integer) to authenticated;
grant execute on function public.set_study_reminders(boolean) to authenticated;
grant execute on function public.apply_study_reminder(uuid, text) to service_role;
grant execute on function public.update_study_reminder_settings(integer, text) to authenticated;

notify pgrst, 'reload schema';

commit;
