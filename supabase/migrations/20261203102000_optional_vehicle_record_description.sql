begin;

alter table public.vehicle_records
  alter column description drop not null;

alter table public.vehicle_records
  drop constraint if exists vehicle_records_description_check;

alter table public.vehicle_records
  add constraint vehicle_records_description_check
  check (description is null or char_length(btrim(description)) between 1 and 120);

notify pgrst, 'reload schema';

commit;
