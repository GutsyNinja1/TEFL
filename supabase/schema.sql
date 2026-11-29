-- Mr. Isaac's English Book: database for progress sync.
-- Run once in Supabase → SQL Editor. Safe to run again (it drops and recreates the functions and policies, not the data).
-- Before running: put the teacher's email in is_teacher() below.

create extension if not exists pgcrypto;

-- ── Tables ─────────────────────────────────────────────────────────────
create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  first_name text not null check (length(btrim(first_name)) > 0),
  grade int not null check (grade in (2, 3, 4)),
  unit_id text not null default '',
  lesson_id text not null default '',
  notes jsonb not null default '[]'::jsonb,
  link_code text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.assignments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  lesson_id text not null,
  activity_ids text[] not null,
  created_at timestamptz not null default now()
);
create index if not exists assignments_student_idx on public.assignments (student_id, created_at);

create table if not exists public.results (
  id bigint generated always as identity primary key,
  assignment_id uuid not null references public.assignments (id) on delete cascade,
  activity_id text not null,
  -- the ISO time string made on the tablet; kept as text so the unique key matches it exactly
  at text not null,
  mode text not null check (mode in ('lesson', 'solo', 'parent', 'print')),
  correct int not null,
  total int not null,
  mistakes jsonb not null default '[]'::jsonb,
  rating text check (rating in ('happy', 'ok', 'unsure')),
  received_at timestamptz not null default now(),
  unique (assignment_id, activity_id, at)
);

-- ── Who is the teacher ─────────────────────────────────────────────────
create or replace function public.is_teacher() returns boolean
language sql stable
as $$ select lower(coalesce(auth.jwt() ->> 'email', '')) = lower('TEACHER_EMAIL_HERE') $$;

-- ── Row level security: only the teacher reads or writes the tables ────
alter table public.students enable row level security;
alter table public.assignments enable row level security;
alter table public.results enable row level security;

revoke all on public.students from anon;
revoke all on public.assignments from anon;
revoke all on public.results from anon;
grant select, insert, update, delete on public.students, public.assignments, public.results to authenticated;

drop policy if exists teacher_all on public.students;
drop policy if exists teacher_all on public.assignments;
drop policy if exists teacher_all on public.results;
create policy teacher_all on public.students for all to authenticated using (public.is_teacher()) with check (public.is_teacher());
create policy teacher_all on public.assignments for all to authenticated using (public.is_teacher()) with check (public.is_teacher());
create policy teacher_all on public.results for all to authenticated using (public.is_teacher()) with check (public.is_teacher());

-- ── Kid tablets: no login, only these two functions, each needs the tablet's code ──
-- The child's first name, grade and latest homework for ONE code. Never a list.
create or replace function public.get_assignment(p_code text) returns jsonb
language sql stable security definer set search_path = public
as $$
  select jsonb_build_object(
    'student', jsonb_build_object('firstName', s.first_name, 'grade', s.grade),
    'assignment', jsonb_build_object(
      'id', a.id, 'studentId', a.student_id, 'lessonId', a.lesson_id,
      'activityIds', to_jsonb(a.activity_ids), 'createdAt', a.created_at))
  from public.students s
  join public.assignments a on a.student_id = s.id
  where s.link_code = upper(regexp_replace(coalesce(p_code, ''), '\s', '', 'g'))
  order by a.created_at desc
  limit 1
$$;

-- Saves one result for an assignment that belongs to this code. Returns 'ok' or 'duplicate'.
create or replace function public.record_result(p_code text, p_result jsonb) returns text
language plpgsql security definer set search_path = public
as $$
declare
  v_assignment uuid;
  v_rows int;
begin
  select a.id into v_assignment
  from public.assignments a join public.students s on s.id = a.student_id
  where a.id = (p_result ->> 'assignmentId')::uuid
    and s.link_code = upper(regexp_replace(coalesce(p_code, ''), '\s', '', 'g'));
  if v_assignment is null then
    raise exception 'unknown assignment for this code' using errcode = 'P0002';
  end if;
  insert into public.results (assignment_id, activity_id, at, mode, correct, total, mistakes, rating)
  values (
    v_assignment,
    p_result ->> 'activityId',
    p_result ->> 'at',
    p_result ->> 'mode',
    (p_result ->> 'correct')::int,
    (p_result ->> 'total')::int,
    coalesce(p_result -> 'mistakes', '[]'::jsonb),
    p_result ->> 'rating')
  on conflict (assignment_id, activity_id, at) do nothing;
  get diagnostics v_rows = row_count;
  return case when v_rows = 1 then 'ok' else 'duplicate' end;
end
$$;

revoke execute on all functions in schema public from public;
revoke execute on all functions in schema public from anon;
grant execute on function public.is_teacher() to authenticated;
grant execute on function public.get_assignment(text) to anon, authenticated;
grant execute on function public.record_result(text, jsonb) to anon, authenticated;
