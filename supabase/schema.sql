-- AZI-wish: Supabase PostgreSQL foundation
-- Run this file in Supabase Dashboard > SQL Editor as the project owner.
-- Safe to re-run: tables, indexes, policies and triggers are created idempotently.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique,
  display_name text not null default 'عضو AZI-wish',
  bio text not null default '',
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_username_length check (char_length(username) between 3 and 30),
  constraint profiles_username_format check (username ~ '^[a-z0-9_]+$'),
  constraint profiles_bio_length check (char_length(bio) <= 180)
);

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
  constraint comments_body_length check (char_length(trim(body)) between 1 and 1000)
);

create index if not exists posts_created_at_idx on public.posts (created_at desc);
create index if not exists posts_author_id_idx on public.posts (author_id);
create index if not exists comments_post_created_idx on public.comments (post_id, created_at);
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
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''), 'عضو AZI-wish')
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
create policy "Signed-in users create their own comments" on public.comments
for insert to authenticated with check ((select auth.uid()) = author_id);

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
