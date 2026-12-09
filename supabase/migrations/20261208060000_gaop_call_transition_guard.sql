create or replace function public.gaop_guard_call_update()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.conversation_id is distinct from old.conversation_id
     or new.caller_id is distinct from old.caller_id
     or new.callee_id is distinct from old.callee_id
     or new.call_type is distinct from old.call_type
     or new.created_at is distinct from old.created_at then
    raise exception 'اطلاعات اصلی تماس قابل تغییر نیست.';
  end if;
  if old.status = 'ringing' then
    if auth.uid() = old.callee_id and new.status in ('accepted','rejected','missed') then
      if new.status = 'accepted' then new.accepted_at := coalesce(new.accepted_at, now());
      else new.ended_at := coalesce(new.ended_at, now()); end if;
    elsif auth.uid() = old.caller_id and new.status = 'cancelled' then
      new.ended_at := coalesce(new.ended_at, now());
    else raise exception 'تغییر وضعیت تماس مجاز نیست.';
    end if;
  elsif old.status = 'accepted' then
    if auth.uid() in (old.caller_id, old.callee_id) and new.status = 'ended' then
      new.ended_at := coalesce(new.ended_at, now());
    else raise exception 'تغییر وضعیت تماس مجاز نیست.';
    end if;
  else raise exception 'این تماس قبلاً پایان یافته است.';
  end if;
  return new;
end;
$$;
drop trigger if exists gaop_calls_guard_update on public.gaop_calls;
create trigger gaop_calls_guard_update before update on public.gaop_calls
for each row execute function public.gaop_guard_call_update();