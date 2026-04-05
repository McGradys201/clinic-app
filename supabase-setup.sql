-- Виконайте цей SQL у Supabase → SQL Editor → New query

create table appointments (
  id uuid default gen_random_uuid() primary key,
  doctor_id integer not null,
  day text not null,
  time text not null,
  patient_name text not null,
  patient_phone text not null,
  reason text,
  status text default 'pending',
  created_at timestamp default now()
);

create table doctor_schedule (
  id uuid default gen_random_uuid() primary key,
  doctor_id integer not null,
  day_name text not null,
  slots text[] default '{}',
  unique(doctor_id, day_name)
);

-- Дозволяємо читання і запис для всіх (публічний доступ)
alter table appointments enable row level security;
alter table doctor_schedule enable row level security;

create policy "allow all" on appointments for all using (true) with check (true);
create policy "allow all" on doctor_schedule for all using (true) with check (true);
