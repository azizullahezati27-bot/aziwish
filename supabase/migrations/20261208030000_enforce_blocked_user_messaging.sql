-- Enforce AZi Wish blocks at the database boundary for direct messaging, media and calls.
-- Requires azi_user_blocks from the friend/privacy migration.

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create or replace function private.azi_pair_is_blocked(first_user uuid, second_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.azi_user_blocks b
    where (b.user_id = first_user and b.blocked_user_id = second_user)
       or (b.user_id = second_user and b.blocked_user_id = first_user)
  );
$$;

revoke all on function private.azi_pair_is_blocked(uuid, uuid) from public, anon;
grant execute on function private.azi_pair_is_blocked(uuid, uuid) to authenticated;

-- Keep existing permissive member policies, but add restrictive checks so
-- every access path must also pass the block check.
drop policy if exists "Blocked pairs cannot read direct conversations" on public.direct_conversations;
create policy "Blocked pairs cannot read direct conversations"
on public.direct_conversations as restrictive
for select to authenticated
using (not private.azi_pair_is_blocked(user_a, user_b));

drop policy if exists "Blocked pairs cannot read direct messages" on public.direct_messages;
create policy "Blocked pairs cannot read direct messages"
on public.direct_messages as restrictive
for select to authenticated
using (
  not exists (
    select 1 from public.direct_conversations c
    where c.id = conversation_id
      and private.azi_pair_is_blocked(c.user_a, c.user_b)
  )
);

drop policy if exists "Blocked pairs cannot send direct messages" on public.direct_messages;
create policy "Blocked pairs cannot send direct messages"
on public.direct_messages as restrictive
for insert to authenticated
with check (
  not exists (
    select 1 from public.direct_conversations c
    where c.id = conversation_id
      and private.azi_pair_is_blocked(c.user_a, c.user_b)
  )
);

drop policy if exists "Blocked pairs cannot read direct media metadata" on public.direct_message_media;
create policy "Blocked pairs cannot read direct media metadata"
on public.direct_message_media as restrictive
for select to authenticated
using (
  not exists (
    select 1 from public.direct_conversations c
    where c.id = conversation_id
      and private.azi_pair_is_blocked(c.user_a, c.user_b)
  )
);

drop policy if exists "Blocked pairs cannot upload direct media metadata" on public.direct_message_media;
create policy "Blocked pairs cannot upload direct media metadata"
on public.direct_message_media as restrictive
for insert to authenticated
with check (
  not exists (
    select 1 from public.direct_conversations c
    where c.id = conversation_id
      and private.azi_pair_is_blocked(c.user_a, c.user_b)
  )
);

drop policy if exists "Blocked pairs cannot delete direct media metadata" on public.direct_message_media;
create policy "Blocked pairs cannot delete direct media metadata"
on public.direct_message_media as restrictive
for delete to authenticated
using (
  not exists (
    select 1 from public.direct_conversations c
    where c.id = conversation_id
      and private.azi_pair_is_blocked(c.user_a, c.user_b)
  )
);

-- Apply the same rule to the private Storage bucket. Other buckets are unaffected.
drop policy if exists "Blocked pairs cannot access direct message objects" on storage.objects;
create policy "Blocked pairs cannot access direct message objects"
on storage.objects as restrictive
for select to authenticated
using (
  bucket_id <> 'aziwish-private-media'
  or not exists (
    select 1 from public.direct_conversations c
    where c.id::text = (storage.foldername(name))[1]
      and private.azi_pair_is_blocked(c.user_a, c.user_b)
  )
);

drop policy if exists "Blocked pairs cannot upload direct message objects" on storage.objects;
create policy "Blocked pairs cannot upload direct message objects"
on storage.objects as restrictive
for insert to authenticated
with check (
  bucket_id <> 'aziwish-private-media'
  or not exists (
    select 1 from public.direct_conversations c
    where c.id::text = (storage.foldername(name))[1]
      and private.azi_pair_is_blocked(c.user_a, c.user_b)
  )
);

drop policy if exists "Blocked pairs cannot delete direct message objects" on storage.objects;
create policy "Blocked pairs cannot delete direct message objects"
on storage.objects as restrictive
for delete to authenticated
using (
  bucket_id <> 'aziwish-private-media'
  or not exists (
    select 1 from public.direct_conversations c
    where c.id::text = (storage.foldername(name))[1]
      and private.azi_pair_is_blocked(c.user_a, c.user_b)
  )
);

-- Stop WebRTC signaling between users who have blocked one another.
drop policy if exists "Blocked pairs cannot receive private call broadcasts" on realtime.messages;
create policy "Blocked pairs cannot receive private call broadcasts"
on realtime.messages as restrictive
for select to authenticated
using (
  case
    when extension = 'broadcast' and realtime.topic() ~ '^azi-call:[0-9a-fA-F-]{36}$'
    then not exists (
      select 1 from public.direct_conversations c
      where c.id::text = split_part(realtime.topic(), ':', 2)
        and private.azi_pair_is_blocked(c.user_a, c.user_b)
    )
    else true
  end
);

drop policy if exists "Blocked pairs cannot send private call broadcasts" on realtime.messages;
create policy "Blocked pairs cannot send private call broadcasts"
on realtime.messages as restrictive
for insert to authenticated
with check (
  case
    when extension = 'broadcast' and realtime.topic() ~ '^azi-call:[0-9a-fA-F-]{36}$'
    then not exists (
      select 1 from public.direct_conversations c
      where c.id::text = split_part(realtime.topic(), ':', 2)
        and private.azi_pair_is_blocked(c.user_a, c.user_b)
    )
    else true
  end
);

-- Do not create or reopen a conversation for a blocked pair.
create or replace function public.open_direct_conversation(target_user uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  conversation_id uuid;
  first_user uuid;
  second_user uuid;
begin
  if current_user_id is null then
    raise exception 'ابتدا وارد حساب شوید';
  end if;
  if target_user is null or target_user = current_user_id then
    raise exception 'شناسه مخاطب معتبر نیست';
  end if;
  if not exists (select 1 from public.profiles p where p.id = target_user) then
    raise exception 'کاربر پیدا نشد';
  end if;
  if private.azi_pair_is_blocked(current_user_id, target_user) then
    raise exception 'به دلیل مسدودسازی، امکان گفت‌وگو با این کاربر وجود ندارد';
  end if;

  first_user := least(current_user_id, target_user);
  second_user := greatest(current_user_id, target_user);
  insert into public.direct_conversations(user_a, user_b)
    values (first_user, second_user)
    on conflict (user_a, user_b) do nothing;
  select id into conversation_id
    from public.direct_conversations
    where user_a = first_user and user_b = second_user;
  return conversation_id;
end;
$$;

revoke all on function public.open_direct_conversation(uuid) from public, anon;
grant execute on function public.open_direct_conversation(uuid) to authenticated;
