export const DOCTOR_PATIENT_PROFILE_RLS_SQL = `create or replace function public.is_doctor_of(p_patient_id uuid)
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.appointments a
    where a.patient_id = p_patient_id
      and a.doctor_id = auth.uid()
  ) or exists (
    select 1
    from public.prescriptions rx
    where rx.patient_id = p_patient_id
      and rx.doctor_id = auth.uid()
  );
$$;

drop policy if exists "Doctors can view their patients profiles" on public.profiles;
create policy "Doctors can view their patients profiles"
  on public.profiles for select
  using (public.is_doctor_of(id));`
