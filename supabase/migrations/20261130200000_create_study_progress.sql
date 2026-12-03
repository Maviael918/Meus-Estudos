begin;

create table if not exists public.study_progress (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  progress jsonb not null default '{"version":1,"adminCursor":0,"achievements":{}}'::jsonb
    check (jsonb_typeof(progress) = 'object'),
  updated_at timestamptz not null default now()
);

alter table public.study_progress enable row level security;
revoke all on public.study_progress from public, anon;
grant select, insert, update on public.study_progress to authenticated;

drop policy if exists study_progress_owner_select on public.study_progress;
create policy study_progress_owner_select on public.study_progress
for select to authenticated using ((select auth.uid()) = owner_id);

drop policy if exists study_progress_owner_insert on public.study_progress;
create policy study_progress_owner_insert on public.study_progress
for insert to authenticated with check ((select auth.uid()) = owner_id);

drop policy if exists study_progress_owner_update on public.study_progress;
create policy study_progress_owner_update on public.study_progress
for update to authenticated
using ((select auth.uid()) = owner_id)
with check ((select auth.uid()) = owner_id);

create or replace function public.set_study_progress_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists set_study_progress_updated_at on public.study_progress;
create trigger set_study_progress_updated_at
before update on public.study_progress
for each row execute function public.set_study_progress_updated_at();

-- Carry forward achievement progress saved in the former city game, when present.
do $$
begin
  if to_regclass('public.cities') is not null then
    execute $migration$
      insert into public.study_progress (owner_id, progress)
      select
        c.owner_id,
        jsonb_build_object(
          'version', 1,
          'adminCursor', case
            when coalesce(c.game_state #>> '{study,adminCursor}', '') ~ '^[0-9]+$'
              then (c.game_state #>> '{study,adminCursor}')::integer
            else 0
          end,
          'achievements', c.game_state #> '{study,achievements}'
        )
      from public.cities c
      where jsonb_typeof(c.game_state #> '{study,achievements}') = 'object'
      on conflict (owner_id) do nothing
    $migration$;
  end if;
end;
$$;

notify pgrst, 'reload schema';

commit;
