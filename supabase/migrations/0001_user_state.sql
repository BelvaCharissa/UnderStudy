-- One row per learner per key (materials, answers, questions, sessions, settings, profile).
create table if not exists public.user_state (
  user_id uuid not null references auth.users (id) on delete cascade,
  key text not null check (key in ('materials', 'answers', 'questions', 'sessions', 'settings', 'profile')),
  value jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);

alter table public.user_state enable row level security;

drop policy if exists "Learners read their own state" on public.user_state;
create policy "Learners read their own state" on public.user_state
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "Learners insert their own state" on public.user_state;
create policy "Learners insert their own state" on public.user_state
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "Learners update their own state" on public.user_state;
create policy "Learners update their own state" on public.user_state
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "Learners delete their own state" on public.user_state;
create policy "Learners delete their own state" on public.user_state
  for delete to authenticated using ((select auth.uid()) = user_id);
