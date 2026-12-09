create table if not exists public.gaop_calls (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.direct_conversations(id) on delete cascade,
  caller_id uuid not null references auth.users(id) on delete cascade,
  callee_id uuid not null references auth.users(id) on delete cascade,
  call_type text not null check (call_type in ('audio','video')),
  status text not null default 'ringing' check (status in ('ringing','accepted','rejected','cancelled','ended','missed')),
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  ended_at timestamptz,
  constraint gaop_calls_not_self check (caller_id <> callee_id)
);
create index if not exists gaop_calls_callee_created_idx on public.gaop_calls(callee_id, created_at desc);
create index if not exists gaop_calls_caller_created_idx on public.gaop_calls(caller_id, created_at desc);
alter table public.gaop_calls enable row level security;
drop policy if exists gaop_calls_select_participants on public.gaop_calls;
create policy gaop_calls_select_participants on public.gaop_calls
for select to authenticated
using (
  (select auth.uid()) in (caller_id, callee_id)
  and exists (select 1 from public.direct_conversations c
    where c.id = gaop_calls.conversation_id and (select auth.uid()) in (c.user_a, c.user_b))
);
drop policy if exists gaop_calls_insert_caller on public.gaop_calls;
create policy gaop_calls_insert_caller on public.gaop_calls
for insert to authenticated
with check (
  caller_id = (select auth.uid()) and status = 'ringing'
  and exists (select 1 from public.direct_conversations c
    where c.id = gaop_calls.conversation_id
      and ((c.user_a = caller_id and c.user_b = callee_id) or (c.user_b = caller_id and c.user_a = callee_id)))
);
drop policy if exists gaop_calls_update_participants on public.gaop_calls;
create policy gaop_calls_update_participants on public.gaop_calls
for update to authenticated
using (
  (select auth.uid()) in (caller_id, callee_id)
  and exists (select 1 from public.direct_conversations c
    where c.id = gaop_calls.conversation_id and (select auth.uid()) in (c.user_a, c.user_b))
)
with check (
  (select auth.uid()) in (caller_id, callee_id)
  and exists (select 1 from public.direct_conversations c
    where c.id = gaop_calls.conversation_id
      and ((c.user_a = caller_id and c.user_b = callee_id) or (c.user_b = caller_id and c.user_a = callee_id)))
);
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='gaop_calls') then
    alter publication supabase_realtime add table public.gaop_calls;
  end if;
end $$;
