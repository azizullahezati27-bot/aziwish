-- AZi Wish: unified in-app activity notifications
-- Apply in Supabase SQL Editor after the related app tables exist.

create table if not exists public.azi_notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  actor_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('like','comment','friend_request','friend_accepted','share')),
  post_id uuid references public.posts(id) on delete cascade,
  comment_id uuid references public.comments(id) on delete cascade,
  request_id uuid,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  constraint azi_notifications_not_self check (recipient_id <> actor_id)
);
create index if not exists azi_notifications_recipient_created_idx
  on public.azi_notifications(recipient_id, created_at desc);
create index if not exists azi_notifications_unread_idx
  on public.azi_notifications(recipient_id) where read_at is null;
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'azi_notifications'
     ) then
    execute 'alter publication supabase_realtime add table public.azi_notifications';
  end if;
end;
$$;
alter table public.azi_notifications enable row level security;
grant select on public.azi_notifications to authenticated;
grant update (read_at) on public.azi_notifications to authenticated;
drop policy if exists "Users read own notifications" on public.azi_notifications;
create policy "Users read own notifications" on public.azi_notifications
for select to authenticated using ((select auth.uid()) = recipient_id);
drop policy if exists "Users mark own notifications read" on public.azi_notifications;
create policy "Users mark own notifications read" on public.azi_notifications
for update to authenticated using ((select auth.uid()) = recipient_id)
with check ((select auth.uid()) = recipient_id);

create or replace function public.azi_notify_post_like()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare owner_id uuid;
begin
  select author_id into owner_id from public.posts where id = new.post_id;
  if owner_id is not null and owner_id <> new.user_id then
    insert into public.azi_notifications(recipient_id,actor_id,kind,post_id)
    values(owner_id,new.user_id,'like',new.post_id);
  end if;
  return new;
end;
$$;
drop trigger if exists azi_notify_post_like_trigger on public.post_likes;
create trigger azi_notify_post_like_trigger after insert on public.post_likes
for each row execute function public.azi_notify_post_like();

create or replace function public.azi_notify_post_comment()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare owner_id uuid;
begin
  select author_id into owner_id from public.posts where id = new.post_id;
  if owner_id is not null and owner_id <> new.author_id then
    insert into public.azi_notifications(recipient_id,actor_id,kind,post_id,comment_id)
    values(owner_id,new.author_id,'comment',new.post_id,new.id);
  end if;
  return new;
end;
$$;
drop trigger if exists azi_notify_post_comment_trigger on public.comments;
create trigger azi_notify_post_comment_trigger after insert on public.comments
for each row execute function public.azi_notify_post_comment();

create or replace function public.azi_notify_friend_request()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.status = 'pending' then
    insert into public.azi_notifications(recipient_id,actor_id,kind,request_id)
    values(new.recipient_id,new.sender_id,'friend_request',new.id);
  elsif new.status = 'accepted' and old.status is distinct from new.status then
    insert into public.azi_notifications(recipient_id,actor_id,kind,request_id)
    values(new.sender_id,new.recipient_id,'friend_accepted',new.id);
  end if;
  return new;
end;
$$;
do $$
begin
  if to_regclass('public.azi_friend_requests') is not null then
    execute 'drop trigger if exists azi_notify_friend_request_trigger on public.azi_friend_requests';
    execute 'create trigger azi_notify_friend_request_trigger after insert or update of status on public.azi_friend_requests for each row execute function public.azi_notify_friend_request()';
  end if;
end;
$$;

create or replace function public.azi_record_post_share(target_post uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare owner_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select author_id into owner_id from public.posts where id = target_post;
  if owner_id is null then raise exception 'Post not found'; end if;
  if owner_id <> auth.uid() then
    insert into public.azi_notifications(recipient_id,actor_id,kind,post_id)
    values(owner_id,auth.uid(),'share',target_post);
  end if;
end;
$$;
grant execute on function public.azi_record_post_share(uuid) to authenticated;
