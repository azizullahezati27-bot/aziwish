-- AZi Wish: friend requests, blocking and privacy-aware profile details.
-- Apply after the base schema and the activity-notifications migration.

create table if not exists public.azi_friend_requests (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending','accepted','rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint azi_friend_requests_not_self check (sender_id <> recipient_id),
  constraint azi_friend_requests_pair_unique unique (sender_id, recipient_id)
);

create index if not exists azi_friend_requests_recipient_status_idx
  on public.azi_friend_requests(recipient_id,status,created_at desc);
create index if not exists azi_friend_requests_sender_status_idx
  on public.azi_friend_requests(sender_id,status,created_at desc);

create table if not exists public.azi_user_blocks (
  user_id uuid not null references public.profiles(id) on delete cascade,
  blocked_user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(user_id,blocked_user_id),
  constraint azi_user_blocks_not_self check (user_id <> blocked_user_id)
);
create index if not exists azi_user_blocks_blocked_user_idx
  on public.azi_user_blocks(blocked_user_id,user_id);

alter table public.azi_friend_requests enable row level security;
alter table public.azi_user_blocks enable row level security;
revoke all on public.azi_friend_requests,public.azi_user_blocks from anon;
grant select on public.azi_friend_requests,public.azi_user_blocks to authenticated;

drop policy if exists "Users read friend requests involving them" on public.azi_friend_requests;
create policy "Users read friend requests involving them"
on public.azi_friend_requests for select to authenticated
using ((select auth.uid()) in (sender_id,recipient_id));

drop policy if exists "Users read their own block list" on public.azi_user_blocks;
create policy "Users read their own block list"
on public.azi_user_blocks for select to authenticated
using (user_id=(select auth.uid()));

create or replace function public.send_azi_friend_request(target_user uuid)
returns text
language plpgsql security definer set search_path = ''
as $$
declare current_id uuid := auth.uid(); existing_id uuid; existing_status text;
begin
  if current_id is null then raise exception 'ابتدا وارد حساب شوید'; end if;
  if target_user is null or target_user=current_id then raise exception 'کاربر مقصد معتبر نیست'; end if;
  if not exists(select 1 from public.profiles p where p.id=target_user) then raise exception 'کاربر پیدا نشد'; end if;
  if exists(select 1 from public.azi_user_blocks b where
      (b.user_id=current_id and b.blocked_user_id=target_user)
      or (b.user_id=target_user and b.blocked_user_id=current_id)) then
    raise exception 'به دلیل تنظیمات مسدودسازی، امکان درخواست دوستی وجود ندارد';
  end if;

  select r.id,r.status into existing_id,existing_status
  from public.azi_friend_requests r
  where r.sender_id=current_id and r.recipient_id=target_user
  for update;

  if existing_status='accepted' then return 'already_friends'; end if;
  if existing_status='pending' then return 'pending'; end if;

  update public.azi_friend_requests
    set status='accepted',updated_at=now()
    where sender_id=target_user and recipient_id=current_id and status='pending';
  if found then
    -- The reverse pending request is now the accepted friendship record.
    return 'accepted';
  end if;

  if existing_id is not null then
    update public.azi_friend_requests set status='pending',created_at=now(),updated_at=now()
      where id=existing_id;
  else
    insert into public.azi_friend_requests(sender_id,recipient_id,status)
      values(current_id,target_user,'pending');
  end if;
  return 'sent';
end;
$$;

create or replace function public.respond_azi_friend_request(request_id uuid,accept_request boolean)
returns text
language plpgsql security definer set search_path = ''
as $$
declare current_id uuid := auth.uid(); changed integer;
begin
  if current_id is null then raise exception 'ابتدا وارد حساب شوید'; end if;
  update public.azi_friend_requests
    set status=case when accept_request then 'accepted' else 'rejected' end,
        updated_at=now()
    where id=request_id and recipient_id=current_id and status='pending';
  get diagnostics changed = row_count;
  if changed=0 then raise exception 'درخواست پیدا نشد یا قبلاً پاسخ داده شده است'; end if;
  return case when accept_request then 'accepted' else 'rejected' end;
end;
$$;

create or replace function public.set_azi_user_block(target_user uuid,block_user boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare current_id uuid := auth.uid();
begin
  if current_id is null then raise exception 'ابتدا وارد حساب شوید'; end if;
  if target_user is null or target_user=current_id then raise exception 'کاربر مقصد معتبر نیست'; end if;
  if not exists(select 1 from public.profiles p where p.id=target_user) then raise exception 'کاربر پیدا نشد'; end if;
  if block_user then
    insert into public.azi_user_blocks(user_id,blocked_user_id)
      values(current_id,target_user) on conflict do nothing;
    delete from public.azi_friend_requests
      where (sender_id=current_id and recipient_id=target_user)
         or (sender_id=target_user and recipient_id=current_id);
  else
    delete from public.azi_user_blocks
      where user_id=current_id and blocked_user_id=target_user;
  end if;
end;
$$;

create or replace function public.search_azi_users(search_term text)
returns table(id uuid,username text,display_name text,avatar_url text,relation text)
language plpgsql stable security definer set search_path = ''
as $$
declare current_id uuid := auth.uid(); needle text := lower(trim(coalesce(search_term,'')));
begin
  if current_id is null then raise exception 'ابتدا وارد حساب شوید'; end if;
  if char_length(needle)<3 then raise exception 'حداقل سه نویسه وارد کنید'; end if;
  return query
  select p.id,p.username,p.display_name,p.avatar_url,
    case
      when exists(select 1 from public.azi_friend_requests r where r.status='accepted'
        and ((r.sender_id=current_id and r.recipient_id=p.id) or (r.sender_id=p.id and r.recipient_id=current_id))) then 'friend'
      when exists(select 1 from public.azi_friend_requests r where r.sender_id=current_id and r.recipient_id=p.id and r.status='pending') then 'sent'
      when exists(select 1 from public.azi_friend_requests r where r.sender_id=p.id and r.recipient_id=current_id and r.status='pending') then 'received'
      else 'none'
    end
  from public.profiles p
  where p.id<>current_id
    and (p.username ilike '%'||needle||'%' or p.display_name ilike '%'||needle||'%')
    and not exists(select 1 from public.azi_user_blocks b where
      (b.user_id=current_id and b.blocked_user_id=p.id)
      or (b.user_id=p.id and b.blocked_user_id=current_id))
  order by p.display_name,p.username
  limit 30;
end;
$$;

create or replace function public.get_azi_profile_details(target_user uuid)
returns table(education text,occupation text,location text,family_info text,marital_status text,about text)
language plpgsql stable security definer set search_path = ''
as $$
declare current_id uuid := auth.uid(); can_view_friends boolean;
begin
  if current_id is null then raise exception 'ابتدا وارد حساب شوید'; end if;
  if target_user is null or target_user=current_id then raise exception 'کاربر مقصد معتبر نیست'; end if;
  if exists(select 1 from public.azi_user_blocks b where
      (b.user_id=current_id and b.blocked_user_id=target_user)
      or (b.user_id=target_user and b.blocked_user_id=current_id)) then
    raise exception 'اطلاعات این کاربر در دسترس نیست';
  end if;
  select exists(select 1 from public.azi_friend_requests r where r.status='accepted'
    and ((r.sender_id=current_id and r.recipient_id=target_user) or (r.sender_id=target_user and r.recipient_id=current_id)))
    into can_view_friends;
  return query
  select
    case when d.visibility->>'education'='public' or (d.visibility->>'education'='friends' and can_view_friends) then d.education else '' end,
    case when d.visibility->>'occupation'='public' or (d.visibility->>'occupation'='friends' and can_view_friends) then d.occupation else '' end,
    case when d.visibility->>'location'='public' or (d.visibility->>'location'='friends' and can_view_friends) then d.location else '' end,
    case when d.visibility->>'family_info'='public' or (d.visibility->>'family_info'='friends' and can_view_friends) then d.family_info else '' end,
    case when d.visibility->>'marital_status'='public' or (d.visibility->>'marital_status'='friends' and can_view_friends) then d.marital_status else '' end,
    case when d.visibility->>'about'='public' or (d.visibility->>'about'='friends' and can_view_friends) then d.about else '' end
  from public.azi_profile_details d where d.user_id=target_user;
end;
$$;

revoke all on function public.send_azi_friend_request(uuid) from public,anon;
revoke all on function public.respond_azi_friend_request(uuid,boolean) from public,anon;
revoke all on function public.set_azi_user_block(uuid,boolean) from public,anon;
revoke all on function public.search_azi_users(text) from public,anon;
revoke all on function public.get_azi_profile_details(uuid) from public,anon;
grant execute on function public.send_azi_friend_request(uuid) to authenticated;
grant execute on function public.respond_azi_friend_request(uuid,boolean) to authenticated;
grant execute on function public.set_azi_user_block(uuid,boolean) to authenticated;
grant execute on function public.search_azi_users(text) to authenticated;
grant execute on function public.get_azi_profile_details(uuid) to authenticated;

-- The notification migration may have been applied before this table existed.
drop trigger if exists azi_notify_friend_request_trigger on public.azi_friend_requests;
create trigger azi_notify_friend_request_trigger
after insert or update of status on public.azi_friend_requests
for each row execute function public.azi_notify_friend_request();

-- Keep updated_at consistent for request changes.
drop trigger if exists azi_friend_requests_set_updated_at on public.azi_friend_requests;
create trigger azi_friend_requests_set_updated_at before update on public.azi_friend_requests
for each row execute function public.set_updated_at();
