-- AZI-wish: Supabase PostgreSQL foundation
-- Run this file in Supabase Dashboard > SQL Editor as the project owner.
-- Safe to re-run: tables, indexes, policies and triggers are created idempotently.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique,
  first_name text not null default '',
  last_name text not null default '',
  display_name text not null default '',
  bio text not null default '',
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_username_length check (char_length(username) between 3 and 30),
  constraint profiles_username_format check (username ~ '^[a-z0-9_]+$'),
  constraint profiles_bio_length check (char_length(bio) <= 180)
);


-- The father's name is stored separately and can only be read by its owner.
create table if not exists public.profile_private_details (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  father_name text not null default '',
  updated_at timestamptz not null default now()
);
alter table public.profile_private_details enable row level security;
grant select, insert, update on public.profile_private_details to authenticated;

drop policy if exists "Users read their own private profile details" on public.profile_private_details;
create policy "Users read their own private profile details" on public.profile_private_details
for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "Users create their own private profile details" on public.profile_private_details;
create policy "Users create their own private profile details" on public.profile_private_details
for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "Users update their own private profile details" on public.profile_private_details;
create policy "Users update their own private profile details" on public.profile_private_details
for update to authenticated using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint posts_body_length check (char_length(trim(body)) between 1 and 2000)
);

create table if not exists public.post_likes (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  parent_comment_id uuid references public.comments(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now(),
  constraint comments_body_length check (char_length(trim(body)) between 1 and 1000)
);

create index if not exists posts_created_at_idx on public.posts (created_at desc);
create index if not exists posts_author_id_idx on public.posts (author_id);
create index if not exists comments_post_created_idx on public.comments (post_id, created_at);
create index if not exists comments_parent_comment_idx on public.comments (parent_comment_id);
create index if not exists post_likes_user_idx on public.post_likes (user_id);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at before update on public.profiles
for each row execute function public.set_updated_at();

drop trigger if exists posts_set_updated_at on public.posts;
create trigger posts_set_updated_at before update on public.posts
for each row execute function public.set_updated_at();

-- Profile details are created automatically alongside the public profile.
create table if not exists public.azi_profile_details (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  education text not null default '',
  occupation text not null default '',
  location text not null default '',
  family_info text not null default '',
  marital_status text not null default '',
  about text not null default '',
  visibility jsonb not null default '{"about":"private","location":"private","education":"private","occupation":"private","family_info":"private","marital_status":"private"}'::jsonb,
  updated_at timestamptz not null default now(),
  constraint azi_profile_details_visibility_object check (jsonb_typeof(visibility) = 'object')
);
alter table public.azi_profile_details enable row level security;
grant select, insert, update on public.azi_profile_details to authenticated;
drop policy if exists "Users manage their own private profile details" on public.azi_profile_details;
create policy "Users manage their own private profile details" on public.azi_profile_details
for all to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

-- Create a profile and its private detail row whenever Supabase Auth creates a user.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $
declare
  candidate text;
  fallback_username text;
  shown_name text;
begin
  candidate := lower(coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'username'), ''),
    split_part(coalesce(new.email, ''), '@', 1),
    ''
  ));
  candidate := regexp_replace(candidate, '[^a-z0-9_]', '', 'g');
  if char_length(candidate) < 3 then
    candidate := 'user_' || left(replace(new.id::text, '-', ''), 12);
  end if;

  candidate := left(candidate, 30);
  fallback_username := left(candidate, 17) || '_' || left(replace(new.id::text, '-', ''), 12);
  shown_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    candidate
  );

  begin
    insert into public.profiles (id, username, display_name)
    values (new.id, candidate, shown_name)
    on conflict (id) do nothing;
  exception when unique_violation then
    insert into public.profiles (id, username, display_name)
    values (new.id, fallback_username, shown_name)
    on conflict (id) do nothing;
  end;

  insert into public.azi_profile_details (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.posts enable row level security;
alter table public.post_likes enable row level security;
alter table public.comments enable row level security;

-- Profiles are public; only the owner can create or edit their profile.
drop policy if exists "Profiles are visible to everyone" on public.profiles;
create policy "Profiles are visible to everyone" on public.profiles
for select using (true);

drop policy if exists "Users create their own profile" on public.profiles;
create policy "Users create their own profile" on public.profiles
for insert to authenticated with check ((select auth.uid()) = id);

drop policy if exists "Users update their own profile" on public.profiles;
create policy "Users update their own profile" on public.profiles
for update to authenticated using ((select auth.uid()) = id)
with check ((select auth.uid()) = id);

-- Public feed; only the author can modify or remove their own posts.
drop policy if exists "Published posts are visible to everyone" on public.posts;
create policy "Published posts are visible to everyone" on public.posts
for select using (true);

drop policy if exists "Signed-in users create their own posts" on public.posts;
create policy "Signed-in users create their own posts" on public.posts
for insert to authenticated with check ((select auth.uid()) = author_id);

drop policy if exists "Authors update their own posts" on public.posts;
create policy "Authors update their own posts" on public.posts
for update to authenticated using ((select auth.uid()) = author_id)
with check ((select auth.uid()) = author_id);

drop policy if exists "Authors delete their own posts" on public.posts;
create policy "Authors delete their own posts" on public.posts
for delete to authenticated using ((select auth.uid()) = author_id);

-- Likes are public to read; a user can only add/remove their own like.
drop policy if exists "Likes are visible to everyone" on public.post_likes;
create policy "Likes are visible to everyone" on public.post_likes
for select using (true);

drop policy if exists "Users add their own likes" on public.post_likes;
create policy "Users add their own likes" on public.post_likes
for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "Users remove their own likes" on public.post_likes;
create policy "Users remove their own likes" on public.post_likes
for delete to authenticated using ((select auth.uid()) = user_id);

-- Comments are public to read; signed-in authors own their comments.
drop policy if exists "Comments are visible to everyone" on public.comments;
create policy "Comments are visible to everyone" on public.comments
for select using (true);

drop policy if exists "Signed-in users create their own comments" on public.comments;
drop policy if exists "Users comment on posts; only post owners reply" on public.comments;
create policy "Users comment on posts; only post owners reply" on public.comments
for insert to authenticated with check (
  author_id = (select auth.uid())
  and (
    parent_comment_id is null
    or exists (
      select 1 from public.comments parent
      join public.posts p on p.id = parent.post_id
      where parent.id = comments.parent_comment_id
        and parent.post_id = comments.post_id
        and parent.parent_comment_id is null
        and p.author_id = (select auth.uid())
    )
  )
);

drop policy if exists "Authors delete their own comments" on public.comments;
create policy "Authors delete their own comments" on public.comments
for delete to authenticated using ((select auth.uid()) = author_id);

-- Grant only the operations exposed by the policies.
grant usage on schema public to anon, authenticated;
grant select on public.profiles, public.posts, public.post_likes, public.comments to anon, authenticated;
grant insert, update on public.profiles to authenticated;
grant insert, update, delete on public.posts to authenticated;
grant insert, delete on public.post_likes to authenticated;
grant insert, delete on public.comments to authenticated;


-- AZi Wish private direct messaging (text-first foundation)
create table if not exists public.direct_conversations (
  id uuid primary key default gen_random_uuid(),
  user_a uuid not null references auth.users(id) on delete cascade,
  user_b uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint direct_conversations_distinct_users check (user_a <> user_b),
  constraint direct_conversations_ordered_users check (user_a < user_b),
  constraint direct_conversations_pair_unique unique (user_a,user_b)
);
create table if not exists public.direct_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.direct_conversations(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 4000),
  created_at timestamptz not null default now(),
  deleted_for_everyone_at timestamptz
);
create table if not exists public.direct_message_hides (
  message_id uuid not null references public.direct_messages(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  hidden_at timestamptz not null default now(),
  primary key(message_id,user_id)
);
create index if not exists direct_messages_conversation_created_idx
  on public.direct_messages(conversation_id,created_at desc);
create index if not exists direct_conversations_user_a_idx on public.direct_conversations(user_a);
create index if not exists direct_conversations_user_b_idx on public.direct_conversations(user_b);

alter table public.direct_conversations enable row level security;
alter table public.direct_messages enable row level security;
alter table public.direct_message_hides enable row level security;

drop policy if exists "Members read their direct conversations" on public.direct_conversations;
create policy "Members read their direct conversations" on public.direct_conversations
for select to authenticated using ((select auth.uid()) in (user_a,user_b));

drop policy if exists "Members read visible direct messages" on public.direct_messages;
create policy "Members read visible direct messages" on public.direct_messages
for select to authenticated using (
  exists(select 1 from public.direct_conversations c
    where c.id=conversation_id and (select auth.uid()) in (c.user_a,c.user_b))
  and not exists(select 1 from public.direct_message_hides h
    where h.message_id=id and h.user_id=(select auth.uid()))
);

drop policy if exists "Members send direct messages as themselves" on public.direct_messages;
create policy "Members send direct messages as themselves" on public.direct_messages
for insert to authenticated with check (
  sender_id=(select auth.uid())
  and deleted_for_everyone_at is null
  and exists(select 1 from public.direct_conversations c
    where c.id=conversation_id and (select auth.uid()) in (c.user_a,c.user_b))
);

drop policy if exists "Users read their own message hides" on public.direct_message_hides;
create policy "Users read their own message hides" on public.direct_message_hides
for select to authenticated using (user_id=(select auth.uid()));

drop policy if exists "Users hide messages for themselves" on public.direct_message_hides;
create policy "Users hide messages for themselves" on public.direct_message_hides
for insert to authenticated with check (
  user_id=(select auth.uid())
  and exists(select 1 from public.direct_messages m
    join public.direct_conversations c on c.id=m.conversation_id
    where m.id=message_id and (select auth.uid()) in (c.user_a,c.user_b))
);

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
  if current_user_id is null then raise exception 'ابتدا وارد حساب شوید'; end if;
  if target_user is null or target_user=current_user_id then raise exception 'شناسه مخاطب معتبر نیست'; end if;
  if not exists(select 1 from public.profiles p where p.id=target_user) then
    raise exception 'کاربر پیدا نشد';
  end if;
  first_user := least(current_user_id,target_user);
  second_user := greatest(current_user_id,target_user);
  insert into public.direct_conversations(user_a,user_b)
    values(first_user,second_user)
    on conflict(user_a,user_b) do nothing;
  select id into conversation_id from public.direct_conversations
    where user_a=first_user and user_b=second_user;
  return conversation_id;
end;
$$;

create or replace function public.hide_direct_message(target_message uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'ابتدا وارد حساب شوید'; end if;
  if not exists(select 1 from public.direct_messages m
    join public.direct_conversations c on c.id=m.conversation_id
    where m.id=target_message and auth.uid() in (c.user_a,c.user_b)) then
    raise exception 'پیام پیدا نشد';
  end if;
  insert into public.direct_message_hides(message_id,user_id)
    values(target_message,auth.uid()) on conflict do nothing;
end;
$$;

create or replace function public.delete_direct_message_for_everyone(target_message uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'ابتدا وارد حساب شوید'; end if;
  update public.direct_messages
    set body='این پیام برای همه حذف شد.', deleted_for_everyone_at=now()
    where id=target_message and sender_id=auth.uid() and deleted_for_everyone_at is null;
  if not found then raise exception 'فقط فرستنده می‌تواند پیام را برای همه حذف کند یا پیام قبلاً حذف شده است'; end if;
end;
$$;

revoke all on function public.open_direct_conversation(uuid) from public;
revoke all on function public.hide_direct_message(uuid) from public;
revoke all on function public.delete_direct_message_for_everyone(uuid) from public;
grant execute on function public.open_direct_conversation(uuid) to authenticated;
grant execute on function public.hide_direct_message(uuid) to authenticated;
grant execute on function public.delete_direct_message_for_everyone(uuid) to authenticated;
grant select on public.direct_conversations,public.direct_messages,public.direct_message_hides to authenticated;
grant insert on public.direct_messages,public.direct_message_hides to authenticated;

-- Enable Realtime delivery when the standard Supabase publication is present.
do $$
begin
  if exists(select 1 from pg_publication where pubname='supabase_realtime')
     and not exists(select 1 from pg_publication_tables
       where pubname='supabase_realtime' and schemaname='public' and tablename='direct_messages') then
    alter publication supabase_realtime add table public.direct_messages;
  end if;
end $$;


-- Private direct-message media foundation (applied to the live Supabase project).
create table if not exists public.direct_message_media (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.direct_conversations(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  media_kind text not null check (media_kind in ('audio','image','video')),
  object_path text not null unique,
  original_name text,
  content_type text not null,
  byte_size bigint not null check (byte_size > 0 and byte_size <= 26214400),
  play_count integer not null default 0 check (play_count >= 0),
  delete_after timestamptz,
  fallback_delete_at timestamptz,
  created_at timestamptz not null default now(),
  constraint direct_message_media_path_matches check (object_path like conversation_id::text || '/%')
);
create index if not exists direct_message_media_conversation_idx on public.direct_message_media(conversation_id,created_at desc);
create index if not exists direct_message_media_cleanup_idx on public.direct_message_media(delete_after) where delete_after is not null;
alter table public.direct_message_media add column if not exists fallback_delete_at timestamptz;
create index if not exists direct_message_media_fallback_cleanup_idx on public.direct_message_media(fallback_delete_at) where fallback_delete_at is not null;
alter table public.direct_message_media drop constraint if exists direct_message_media_expiry_rule;
alter table public.direct_message_media add constraint direct_message_media_expiry_rule check (
 (media_kind='audio' and delete_after is null and fallback_delete_at is null)
 or (media_kind in ('image','video') and delete_after is not null and fallback_delete_at is null)
);
alter table public.direct_message_media enable row level security;
drop policy if exists "Conversation members read media metadata" on public.direct_message_media;
create policy "Conversation members read media metadata" on public.direct_message_media for select to authenticated using (
 exists(select 1 from public.direct_conversations c where c.id=conversation_id and (select auth.uid()) in (c.user_a,c.user_b))
);
drop policy if exists "Conversation members upload own media metadata" on public.direct_message_media;
create policy "Conversation members upload own media metadata" on public.direct_message_media for insert to authenticated with check (
 sender_id=(select auth.uid()) and play_count=0
 and ((media_kind='audio' and delete_after is null and fallback_delete_at is null)
   or (media_kind in ('image','video') and delete_after is not null and fallback_delete_at is null))
 and exists(select 1 from public.direct_conversations c where c.id=conversation_id and (select auth.uid()) in (c.user_a,c.user_b))
);
drop policy if exists "Conversation members delete own media metadata" on public.direct_message_media;
create policy "Conversation members delete own media metadata" on public.direct_message_media
for delete to authenticated using (
 sender_id=(select auth.uid())
 and exists(select 1 from public.direct_conversations c where c.id=conversation_id and (select auth.uid()) in (c.user_a,c.user_b))
);
grant select,insert,delete on public.direct_message_media to authenticated;
create or replace function public.register_direct_media_play(target_media uuid)
returns table(plays integer, scheduled_delete_at timestamptz)
language plpgsql security definer set search_path = ''
as $$
declare media_row public.direct_message_media%rowtype;
begin
 if auth.uid() is null then raise exception 'ابتدا وارد حساب شوید'; end if;
 select m.* into media_row from public.direct_message_media m
 join public.direct_conversations c on c.id=m.conversation_id
 where m.id=target_media and auth.uid() in (c.user_a,c.user_b) for update of m;
 if not found then raise exception 'فایل پیدا نشد یا دسترسی ندارید'; end if;
 if media_row.media_kind <> 'audio' then raise exception 'شمارش پخش فقط برای صوت فعال است'; end if;
 if media_row.play_count >= 3 then raise exception 'این صوت سه بار پخش شده و دیگر قابل پخش نیست'; end if;
 if media_row.delete_after is not null and media_row.delete_after <= now() then raise exception 'مهلت پخش این صوت پایان یافته است'; end if;
 update public.direct_message_media set play_count=play_count+1,
 delete_after=case when play_count+1 >= 3 then coalesce(delete_after,now()+interval '2 minutes') else delete_after end
 where id=target_media returning play_count,delete_after into plays,scheduled_delete_at;
 return next;
end;
$$;
revoke all on function public.register_direct_media_play(uuid) from public;
grant execute on function public.register_direct_media_play(uuid) to authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('aziwish-private-media','aziwish-private-media',false,26214400,
 array['audio/webm','audio/ogg','audio/mp4','audio/mpeg','audio/aac','image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm'])
on conflict (id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists "DM members upload into their conversation folder" on storage.objects;
create policy "DM members upload into their conversation folder" on storage.objects for insert to authenticated with check (
 bucket_id='aziwish-private-media' and exists(select 1 from public.direct_conversations c where c.id::text=(storage.foldername(name))[1] and (select auth.uid()) in (c.user_a,c.user_b))
);
drop policy if exists "DM members read their conversation media" on storage.objects;
create policy "DM members read their conversation media" on storage.objects for select to authenticated using (
 bucket_id='aziwish-private-media' and exists(select 1 from public.direct_conversations c where c.id::text=(storage.foldername(name))[1] and (select auth.uid()) in (c.user_a,c.user_b))
);
drop policy if exists "DM members remove media in their conversation" on storage.objects;
drop policy if exists "DM senders remove their own conversation media" on storage.objects;
create policy "DM senders remove their own conversation media" on storage.objects for delete to authenticated using (
 bucket_id='aziwish-private-media' and exists(
  select 1 from public.direct_message_media m
  join public.direct_conversations c on c.id=m.conversation_id
  where m.object_path=name and m.sender_id=(select auth.uid())
    and c.id::text=(storage.foldername(name))[1]
    and (select auth.uid()) in (c.user_a,c.user_b)
 )
);
do $$ begin
 if exists(select 1 from pg_publication where pubname='supabase_realtime')
 and not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='direct_message_media') then
  alter publication supabase_realtime add table public.direct_message_media;
 end if;
end $$;


-- Automated cleanup for expired private media using Supabase Vault, pg_cron and pg_net.
create extension if not exists pg_cron;
create extension if not exists pg_net;
do $$
begin
 if not exists(select 1 from vault.decrypted_secrets where name='aziwish_media_cleanup_token') then
  perform vault.create_secret(encode(gen_random_bytes(32),'hex'),'aziwish_media_cleanup_token','AZi Wish private media cleanup authentication token');
 end if;
end $$;
create or replace function public.get_aziwish_media_cleanup_token()
returns text language sql security definer set search_path = ''
as $$
 select decrypted_secret from vault.decrypted_secrets where name='aziwish_media_cleanup_token' limit 1;
$$;
revoke all on function public.get_aziwish_media_cleanup_token() from public,anon,authenticated;
grant execute on function public.get_aziwish_media_cleanup_token() to service_role;
revoke all on function public.open_direct_conversation(uuid) from public,anon;
revoke all on function public.hide_direct_message(uuid) from public,anon;
revoke all on function public.delete_direct_message_for_everyone(uuid) from public,anon;
revoke all on function public.register_direct_media_play(uuid) from public,anon;
revoke all on function public.handle_new_user() from public,anon,authenticated;
revoke all on function public.rls_auto_enable() from public,anon,authenticated;
grant execute on function public.open_direct_conversation(uuid) to authenticated;
grant execute on function public.hide_direct_message(uuid) to authenticated;
grant execute on function public.delete_direct_message_for_everyone(uuid) to authenticated;
grant execute on function public.register_direct_media_play(uuid) to authenticated;
select cron.schedule(
 'aziwish-media-cleanup-every-10-seconds',
 '10 seconds',
 $job$
 select net.http_post(
  url := 'https://vwapnekvffclveogeqkm.supabase.co/functions/v1/aziwish-media-cleanup',
  headers := jsonb_build_object(
   'Content-Type','application/json',
   'apikey','sb_publishable_lrsWM95rZcWpuq1hN7a_wQ_pcQIObTV',
   'x-aziwish-cleanup-token',(select decrypted_secret from vault.decrypted_secrets where name='aziwish_media_cleanup_token')
  ),
  body := jsonb_build_object('source','pg_cron'),
  timeout_milliseconds := 10000
 ) as request_id;
 $job$
);

-- Private Realtime authorization for one-to-one WebRTC call signaling.
drop policy if exists "AZi call members can receive private broadcasts" on realtime.messages;
create policy "AZi call members can receive private broadcasts"
on realtime.messages for select to authenticated
using (
 extension='broadcast'
 and realtime.topic() ~ '^azi-call:[0-9a-fA-F-]{36}$'
 and exists (
  select 1 from public.direct_conversations c
  where c.id::text=split_part(realtime.topic(),':',2)
    and (select auth.uid()) in (c.user_a,c.user_b)
 )
);
drop policy if exists "AZi call members can send private broadcasts" on realtime.messages;
create policy "AZi call members can send private broadcasts"
on realtime.messages for insert to authenticated
with check (
 extension='broadcast'
 and realtime.topic() ~ '^azi-call:[0-9a-fA-F-]{36}$'
 and exists (
  select 1 from public.direct_conversations c
  where c.id::text=split_part(realtime.topic(),':',2)
    and (select auth.uid()) in (c.user_a,c.user_b)
 )
);

-- One-time welcome guide state. The guide text is rendered only in the client.
-- The row stores timing only, not the welcome message content.
create table if not exists public.user_welcome_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  shown_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '2 minutes'),
  removed_at timestamptz
);
alter table public.user_welcome_state enable row level security;
revoke all on public.user_welcome_state from anon;
grant select, insert, update on public.user_welcome_state to authenticated;
drop policy if exists "Users can read own welcome state" on public.user_welcome_state;
create policy "Users can read own welcome state" on public.user_welcome_state for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "Users can create own welcome state" on public.user_welcome_state;
create policy "Users can create own welcome state" on public.user_welcome_state for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "Users can update own welcome state" on public.user_welcome_state;
create policy "Users can update own welcome state" on public.user_welcome_state for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);


-- User-owned video library and optional publishing for signed-in AZi Wish members.
create table if not exists public.azi_user_videos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  object_path text not null unique,
  title text not null default '',
  description text not null default '',
  visibility text not null default 'private' check (visibility in ('private','public')),
  mime_type text not null check (mime_type in ('video/mp4','video/webm','video/quicktime')),
  file_size bigint not null check (file_size > 0 and file_size <= 52428800),
  created_at timestamptz not null default now(),
  constraint azi_user_videos_title_length check (char_length(title) <= 120),
  constraint azi_user_videos_description_length check (char_length(description) <= 1000)
);
create index if not exists azi_user_videos_user_created_idx on public.azi_user_videos(user_id, created_at desc);
create index if not exists azi_user_videos_public_created_idx on public.azi_user_videos(created_at desc) where visibility='public';
alter table public.azi_user_videos enable row level security;
revoke all on public.azi_user_videos from anon;
grant select, insert, update, delete on public.azi_user_videos to authenticated;
drop policy if exists "Users read own and published videos" on public.azi_user_videos;
create policy "Users read own and published videos" on public.azi_user_videos for select to authenticated using (user_id=(select auth.uid()) or visibility='public');
drop policy if exists "Users add own videos" on public.azi_user_videos;
create policy "Users add own videos" on public.azi_user_videos for insert to authenticated with check (user_id=(select auth.uid()));
drop policy if exists "Users update own videos" on public.azi_user_videos;
create policy "Users update own videos" on public.azi_user_videos for update to authenticated using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));
drop policy if exists "Users delete own videos" on public.azi_user_videos;
create policy "Users delete own videos" on public.azi_user_videos for delete to authenticated using (user_id=(select auth.uid()));

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('aziwish-user-videos','aziwish-user-videos',false,52428800,array['video/mp4','video/webm','video/quicktime'])
on conflict (id) do update set public=false,file_size_limit=52428800,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists "AZi user videos owner upload" on storage.objects;
create policy "AZi user videos owner upload" on storage.objects for insert to authenticated
with check (bucket_id='aziwish-user-videos' and (storage.foldername(name))[1]=(select auth.uid())::text);
drop policy if exists "AZi user videos upload session read" on storage.objects;
create policy "AZi user videos upload session read" on storage.objects for select to authenticated
using (bucket_id='aziwish-user-videos' and (storage.foldername(name))[1]=(select auth.uid())::text);
drop policy if exists "AZi user videos upload session update" on storage.objects;
create policy "AZi user videos upload session update" on storage.objects for update to authenticated
using (bucket_id='aziwish-user-videos' and (storage.foldername(name))[1]=(select auth.uid())::text)
with check (bucket_id='aziwish-user-videos' and (storage.foldername(name))[1]=(select auth.uid())::text);
drop policy if exists "AZi user videos owner or published read" on storage.objects;
create policy "AZi user videos owner or published read" on storage.objects for select to authenticated
using (bucket_id='aziwish-user-videos' and exists (
 select 1 from public.azi_user_videos v where v.object_path=name and (v.user_id=(select auth.uid()) or v.visibility='public')
));
drop policy if exists "AZi user videos owner delete" on storage.objects;
create policy "AZi user videos owner delete" on storage.objects for delete to authenticated
using (bucket_id='aziwish-user-videos' and exists (
 select 1 from public.azi_user_videos v where v.object_path=name and v.user_id=(select auth.uid())
));


-- Unique AZi Wish video viewers and downloaders.
alter table public.azi_user_videos
  add column if not exists views_count bigint not null default 0,
  add column if not exists downloads_count bigint not null default 0;
create table if not exists public.azi_user_video_events (
  video_id uuid not null references public.azi_user_videos(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  event_type text not null check (event_type in ('view','download')),
  created_at timestamptz not null default now(),
  primary key (video_id,user_id,event_type)
);
alter table public.azi_user_video_events enable row level security;
revoke all on public.azi_user_video_events from public, anon, authenticated;
create or replace function public.record_azi_user_video_event(target_video uuid, event_kind text)
returns table(views_count bigint, downloads_count bigint)
language plpgsql
security definer
set search_path = ''
as $$
declare
  viewer_id uuid := auth.uid();
  owner_id uuid;
  inserted_rows integer;
begin
  if viewer_id is null then raise exception 'برای ثبت بازدید یا دانلود ابتدا وارد حساب شوید'; end if;
  if event_kind not in ('view','download') then raise exception 'نوع رویداد معتبر نیست'; end if;
  select v.user_id into owner_id from public.azi_user_videos v
  where v.id = target_video and v.visibility = 'public';
  if owner_id is null then raise exception 'ویدئوی عمومی پیدا نشد'; end if;
  if owner_id = viewer_id then
    return query select v.views_count,v.downloads_count from public.azi_user_videos v where v.id=target_video;
    return;
  end if;
  insert into public.azi_user_video_events(video_id,user_id,event_type)
  values(target_video,viewer_id,event_kind)
  on conflict (video_id,user_id,event_type) do nothing;
  get diagnostics inserted_rows = row_count;
  if inserted_rows > 0 then
    if event_kind = 'view' then
      update public.azi_user_videos set views_count=views_count+1 where id=target_video;
    else
      update public.azi_user_videos set downloads_count=downloads_count+1 where id=target_video;
    end if;
  end if;
  return query select v.views_count,v.downloads_count from public.azi_user_videos v where v.id=target_video;
end;
$$;
revoke all on function public.record_azi_user_video_event(uuid,text) from public, anon;
grant execute on function public.record_azi_user_video_event(uuid,text) to authenticated;


-- No-commission AZi Wish brand marketplace.
create table if not exists public.brand_listings (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 3 and 120),
  description text not null default '' check (char_length(description) <= 1500),
  price numeric(12,2) not null check (price >= 0),
  currency_code text not null default 'AFN' check (currency_code in ('AFN','USD')),
  province text not null default 'بلخ' check (char_length(btrim(province)) between 2 and 80),
  address text not null default '' check (char_length(address) <= 180),
  mobile_number text not null check (
    char_length(btrim(mobile_number)) between 7 and 24
    and mobile_number ~ '^[+0-9() -]{7,24}$'
  ),
  delivery_available boolean not null default false,
  status text not null default 'published' check (status in ('published','paused')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists brand_listings_status_created_idx
  on public.brand_listings (status, created_at desc);
create index if not exists brand_listings_seller_created_idx
  on public.brand_listings (seller_id, created_at desc);
create index if not exists brand_listings_province_idx
  on public.brand_listings (province);

alter table public.brand_listings enable row level security;

drop policy if exists "Authenticated users read published brand listings" on public.brand_listings;
create policy "Authenticated users read published brand listings"
  on public.brand_listings for select to authenticated
  using (status = 'published' or seller_id = (select auth.uid()));

drop policy if exists "Sellers create their own brand listings" on public.brand_listings;
create policy "Sellers create their own brand listings"
  on public.brand_listings for insert to authenticated
  with check (seller_id = (select auth.uid()));

drop policy if exists "Sellers update their own brand listings" on public.brand_listings;
create policy "Sellers update their own brand listings"
  on public.brand_listings for update to authenticated
  using (seller_id = (select auth.uid()))
  with check (seller_id = (select auth.uid()));

drop policy if exists "Sellers delete their own brand listings" on public.brand_listings;
create policy "Sellers delete their own brand listings"
  on public.brand_listings for delete to authenticated
  using (seller_id = (select auth.uid()));

revoke all on public.brand_listings from anon;
grant select, insert, update, delete on public.brand_listings to authenticated;
