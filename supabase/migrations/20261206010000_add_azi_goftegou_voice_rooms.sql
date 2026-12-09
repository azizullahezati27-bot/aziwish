-- AZi Wish: گفتنی‌ها (group voice rooms)
create table if not exists public.azi_voice_rooms (
 id uuid primary key default gen_random_uuid(),
 title text not null check(char_length(title) between 2 and 70),
 description text not null default '' check(char_length(description)<=240),
 created_by uuid not null references auth.users(id) on delete cascade,
 is_active boolean not null default true,
 created_at timestamptz not null default now()
);
create table if not exists public.azi_voice_room_members (
 room_id uuid not null references public.azi_voice_rooms(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 joined_at timestamptz not null default now(),
 last_seen_at timestamptz not null default now(),
 left_at timestamptz,
 muted_until timestamptz,
 strike_count integer not null default 0 check(strike_count>=0),
 primary key(room_id,user_id)
);
create table if not exists public.azi_voice_room_votes (
 id bigint generated always as identity primary key,
 room_id uuid not null references public.azi_voice_rooms(id) on delete cascade,
 target_user_id uuid not null references auth.users(id) on delete cascade,
 voter_user_id uuid not null references auth.users(id) on delete cascade,
 action text not null check(action in ('mute','remove')),
 created_at timestamptz not null default now()
);
create index if not exists azi_voice_rooms_active_created_idx on public.azi_voice_rooms(is_active,created_at desc);
create index if not exists azi_voice_members_active_idx on public.azi_voice_room_members(room_id,last_seen_at) where left_at is null;
create index if not exists azi_voice_votes_window_idx on public.azi_voice_room_votes(room_id,target_user_id,action,created_at desc);
alter table public.azi_voice_rooms enable row level security;
alter table public.azi_voice_room_members enable row level security;
alter table public.azi_voice_room_votes enable row level security;
drop policy if exists "azi voice rooms visible to signed in users" on public.azi_voice_rooms;
create policy "azi voice rooms visible to signed in users" on public.azi_voice_rooms for select to authenticated using(is_active=true);
drop policy if exists "azi voice rooms created by their creator" on public.azi_voice_rooms;
create policy "azi voice rooms created by their creator" on public.azi_voice_rooms for insert to authenticated with check(created_by=(select auth.uid()));
drop policy if exists "azi voice rooms closed by creator" on public.azi_voice_rooms;
create policy "azi voice rooms closed by creator" on public.azi_voice_rooms for update to authenticated using(created_by=(select auth.uid())) with check(created_by=(select auth.uid()));
drop policy if exists "azi voice members visible to signed in users" on public.azi_voice_room_members;
create policy "azi voice members visible to signed in users" on public.azi_voice_room_members for select to authenticated using(true);
drop policy if exists "azi voice votes visible to room members" on public.azi_voice_room_votes;
create policy "azi voice votes visible to room members" on public.azi_voice_room_votes for select to authenticated using(exists(select 1 from public.azi_voice_room_members m where m.room_id=azi_voice_room_votes.room_id and m.user_id=(select auth.uid()) and m.left_at is null and m.last_seen_at>now()-interval '60 seconds'));
create schema if not exists private;
revoke all on schema private from anon, public;
grant usage on schema private to authenticated;
create or replace function private.azi_voice_join(p_room_id uuid) returns jsonb language plpgsql security definer set search_path=pg_catalog,public,private as $$
declare v_uid uuid:=auth.uid(); v_room public.azi_voice_rooms%rowtype; v_member public.azi_voice_room_members%rowtype;
begin
 if v_uid is null then raise exception 'Authentication required'; end if;
 select * into v_room from public.azi_voice_rooms where id=p_room_id and is_active=true;
 if not found then raise exception 'Room not found or closed'; end if;
 insert into public.azi_voice_room_members(room_id,user_id,joined_at,last_seen_at,left_at) values(p_room_id,v_uid,now(),now(),null)
 on conflict(room_id,user_id) do update set joined_at=case when public.azi_voice_room_members.left_at is not null then now() else public.azi_voice_room_members.joined_at end,last_seen_at=now(),left_at=null;
 select * into v_member from public.azi_voice_room_members where room_id=p_room_id and user_id=v_uid;
 return jsonb_build_object('joined',true,'muted_until',v_member.muted_until,'strike_count',v_member.strike_count);
end $$;
create or replace function private.azi_voice_heartbeat(p_room_id uuid) returns void language plpgsql security definer set search_path=pg_catalog,public,private as $$ begin update public.azi_voice_room_members set last_seen_at=now() where room_id=p_room_id and user_id=auth.uid() and left_at is null; end $$;
create or replace function private.azi_voice_leave(p_room_id uuid) returns void language plpgsql security definer set search_path=pg_catalog,public,private as $$ begin update public.azi_voice_room_members set left_at=now(),last_seen_at=now() where room_id=p_room_id and user_id=auth.uid() and left_at is null; end $$;
create or replace function private.azi_voice_cast_vote(p_room_id uuid,p_target_user_id uuid,p_action text) returns jsonb language plpgsql security definer set search_path=pg_catalog,public,private as $$
declare v_uid uuid:=auth.uid(); v_total integer; v_votes integer; v_strikes integer; v_muted_until timestamptz; v_passed boolean:=false;
begin
 if v_uid is null then raise exception 'Authentication required'; end if;
 if p_action not in ('mute','remove') then raise exception 'Invalid moderation action'; end if;
 if p_target_user_id=v_uid then raise exception 'You cannot vote against yourself'; end if;
 if not exists(select 1 from public.azi_voice_room_members where room_id=p_room_id and user_id=v_uid and left_at is null and last_seen_at>now()-interval '60 seconds') then raise exception 'Only active room members can vote'; end if;
 if not exists(select 1 from public.azi_voice_room_members where room_id=p_room_id and user_id=p_target_user_id and left_at is null and last_seen_at>now()-interval '60 seconds') then raise exception 'Target is not an active room member'; end if;
 if exists(select 1 from public.azi_voice_room_votes where room_id=p_room_id and target_user_id=p_target_user_id and voter_user_id=v_uid and action=p_action and created_at>now()-interval '30 seconds') then raise exception 'You have already voted in this round'; end if;
 insert into public.azi_voice_room_votes(room_id,target_user_id,voter_user_id,action) values(p_room_id,p_target_user_id,v_uid,p_action);
 select count(*) into v_total from public.azi_voice_room_members where room_id=p_room_id and user_id<>p_target_user_id and left_at is null and last_seen_at>now()-interval '60 seconds';
 select count(distinct voter_user_id) into v_votes from public.azi_voice_room_votes where room_id=p_room_id and target_user_id=p_target_user_id and action=p_action and created_at>now()-interval '30 seconds';
 if v_votes>floor(v_total/2.0) then
  v_passed:=true;
  if p_action='remove' then update public.azi_voice_room_members set left_at=now() where room_id=p_room_id and user_id=p_target_user_id and left_at is null;
  else update public.azi_voice_room_members set strike_count=strike_count+1,muted_until=now()+case when strike_count+1>=3 then interval '5 minutes' else interval '20 seconds' end where room_id=p_room_id and user_id=p_target_user_id returning strike_count,muted_until into v_strikes,v_muted_until;
  end if;
 end if;
 return jsonb_build_object('passed',v_passed,'votes',v_votes,'required',floor(v_total/2.0)+1,'action',p_action,'strike_count',v_strikes,'muted_until',v_muted_until);
end $$;
revoke all on function private.azi_voice_join(uuid) from anon, public;
revoke all on function private.azi_voice_heartbeat(uuid) from anon, public;
revoke all on function private.azi_voice_leave(uuid) from anon, public;
revoke all on function private.azi_voice_cast_vote(uuid,uuid,text) from anon, public;
grant execute on function private.azi_voice_join(uuid) to authenticated;
grant execute on function private.azi_voice_heartbeat(uuid) to authenticated;
grant execute on function private.azi_voice_leave(uuid) to authenticated;
grant execute on function private.azi_voice_cast_vote(uuid,uuid,text) to authenticated;
create or replace function public.azi_voice_join(p_room_id uuid) returns jsonb language sql security invoker set search_path=pg_catalog,public,private as $$select private.azi_voice_join(p_room_id)$$;
create or replace function public.azi_voice_heartbeat(p_room_id uuid) returns void language sql security invoker set search_path=pg_catalog,public,private as $$select private.azi_voice_heartbeat(p_room_id)$$;
create or replace function public.azi_voice_leave(p_room_id uuid) returns void language sql security invoker set search_path=pg_catalog,public,private as $$select private.azi_voice_leave(p_room_id)$$;
create or replace function public.azi_voice_cast_vote(p_room_id uuid,p_target_user_id uuid,p_action text) returns jsonb language sql security invoker set search_path=pg_catalog,public,private as $$select private.azi_voice_cast_vote(p_room_id,p_target_user_id,p_action)$$;
revoke all on function public.azi_voice_join(uuid) from anon, public;
revoke all on function public.azi_voice_heartbeat(uuid) from anon, public;
revoke all on function public.azi_voice_leave(uuid) from anon, public;
revoke all on function public.azi_voice_cast_vote(uuid,uuid,text) from anon, public;
grant execute on function public.azi_voice_join(uuid) to authenticated;
grant execute on function public.azi_voice_heartbeat(uuid) to authenticated;
grant execute on function public.azi_voice_leave(uuid) to authenticated;
grant execute on function public.azi_voice_cast_vote(uuid,uuid,text) to authenticated;
