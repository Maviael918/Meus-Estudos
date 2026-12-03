begin;

-- The preceding study_progress migration has already copied the study seals.
-- Remove the old city economy and its challenge tables from deployed databases.
drop table if exists public.city_save_operations cascade;
drop table if exists public.cities cascade;

drop table if exists public.study_completions cascade;
drop table if exists public.study_attempts cascade;
drop table if exists public.study_answer_keys cascade;
drop table if exists public.study_options cascade;
drop table if exists public.study_challenges cascade;
drop table if exists public.study_subjects cascade;

drop function if exists public.charge_teacher_daily_salary_before_clock_update();
drop function if exists public.process_city_simulation(integer);
drop function if exists public.sync_city_clock();
drop function if exists public.save_city_state(text, jsonb, bigint, bigint, text);
drop function if exists public.append_city_transaction(jsonb, text, bigint, date);
drop function if exists public.set_city_updated_at();
drop function if exists public.get_study_challenges();
drop function if exists public.get_my_study_progress();
drop function if exists public.submit_study_answer(uuid, uuid);

notify pgrst, 'reload schema';

commit;
