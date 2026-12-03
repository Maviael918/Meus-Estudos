begin;

create or replace function public.record_study_reminder_activity()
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

  insert into public.study_reminders (owner_id) values (v_owner_id)
  on conflict (owner_id) do nothing;

  update public.study_reminders
  set next_reminder_at = now() + make_interval(hours => reminder_interval_hours),
      warning_sent_at = null,
      penalty_at = null,
      updated_at = now()
  where owner_id = v_owner_id and reminders_enabled
  returning * into v_state;

  if not found then
    select * into v_state from public.study_reminders where owner_id = v_owner_id;
  end if;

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

revoke all on function public.record_study_reminder_activity() from public, anon;
grant execute on function public.record_study_reminder_activity() to authenticated;

notify pgrst, 'reload schema';

commit;
