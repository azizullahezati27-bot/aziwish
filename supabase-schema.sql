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
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now(),
  parent_comment_id uuid references public.comments(id) on delete cascade,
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

-- Create a profile automatically whenever Supabase Auth creates a user.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  candidate text;
begin
  candidate := lower(coalesce(new.raw_user_meta_data ->> 'username', ''));
  candidate := regexp_replace(candidate, '[^a-z0-9_]', '', 'g');
  if char_length(candidate) < 3 then
    candidate := 'user_' || replace(left(new.id::text, 8), '-', '');
  end if;

  insert into public.profiles (id, username, display_name)
  values (
    new.id,
    candidate,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''), candidate)
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.profile_private_details enable row level security;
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

-- Replies are restricted to the owner of the post. The trigger also verifies
-- that the parent comment belongs to the same post.
create or replace function public.enforce_post_owner_comment_reply()
returns trigger
language plpgsql
security definer
set search_path = ''
as $reply$
declare
  post_owner uuid;
  parent_post uuid;
begin
  if new.parent_comment_id is null then return new; end if;
  select p.author_id into post_owner from public.posts p where p.id = new.post_id;
  select c.post_id into parent_post from public.comments c where c.id = new.parent_comment_id;
  if post_owner is null or post_owner <> (select auth.uid())
     or parent_post is null or parent_post <> new.post_id then
    raise exception 'Only the post owner may reply to a comment on this post'
      using errcode = '42501';
  end if;
  return new;
end;
$reply$;
revoke all on function public.enforce_post_owner_comment_reply() from public, anon, authenticated;
drop trigger if exists comments_enforce_post_owner_reply on public.comments;
create trigger comments_enforce_post_owner_reply
before insert on public.comments
for each row execute function public.enforce_post_owner_comment_reply();

-- Comments are public to read; signed-in authors own their comments.
drop policy if exists "Comments are visible to everyone" on public.comments;
create policy "Comments are visible to everyone" on public.comments
for select using (true);

drop policy if exists "Signed-in users create their own comments" on public.comments;
create policy "Signed-in users create their own comments" on public.comments
for insert to authenticated
with check (
  (select auth.uid()) = author_id
  and (
    parent_comment_id is null
    or exists (
      select 1 from public.posts p
      where p.id = post_id and p.author_id = (select auth.uid())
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
drop policy if exists "AZi user videos upload session update" on storage.objects for update to authenticated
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
