create table if not exists public.admin_alerts (
  id uuid default gen_random_uuid() primary key,
  sender_id uuid references public.profiles(id) on delete set null,
  audience text not null check (audience in ('all_doctors', 'one_doctor', 'all_patients', 'one_patient')),
  recipient_id uuid references public.profiles(id) on delete cascade,
  severity text not null default 'info' check (severity in ('info', 'warning', 'message')),
  title text not null,
  body text not null,
  created_at timestamp with time zone default now(),
  constraint admin_alerts_recipient_check check (
    (audience in ('all_doctors', 'all_patients') and recipient_id is null) or
    (audience in ('one_doctor', 'one_patient') and recipient_id is not null)
  )
);

create table if not exists public.admin_alert_reads (
  alert_id uuid references public.admin_alerts(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete cascade,
  read_at timestamp with time zone default now(),
  primary key (alert_id, user_id)
);

alter table public.admin_alerts enable row level security;
alter table public.admin_alert_reads enable row level security;

create policy "Admins can manage all alerts"
  on public.admin_alerts for all
  using (is_admin())
  with check (is_admin());

create policy "Doctors can view their alerts"
  on public.admin_alerts for select
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'doctor'
    )
    and (
      audience = 'all_doctors'
      or (audience = 'one_doctor' and recipient_id = auth.uid())
    )
  );

create policy "Patients can view their alerts"
  on public.admin_alerts for select
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'patient'
    )
    and (
      audience = 'all_patients'
      or (audience = 'one_patient' and recipient_id = auth.uid())
    )
  );

create policy "Users can view own alert reads"
  on public.admin_alert_reads for select
  using (auth.uid() = user_id or is_admin());

create policy "Users can mark alerts read"
  on public.admin_alert_reads for insert
  with check (auth.uid() = user_id);
