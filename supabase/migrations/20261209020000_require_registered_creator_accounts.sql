-- Require a permanent, non-anonymous account to apply for or request creator payouts.
drop policy if exists "Creators apply for monetization" on public.azi_creator_monetization;
create policy "Creators apply for monetization"
on public.azi_creator_monetization
for insert to authenticated
with check (
  (select auth.uid()) = user_id
  and status = 'pending'
  and coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false
);

create or replace function public.azi_request_creator_payout(
  requested_amount numeric,
  requested_currency text default 'USD',
  requested_method text default 'other'
)
returns table(request_id uuid, remaining_available numeric)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user uuid := auth.uid();
  v_status text;
  v_available numeric(14,2);
  v_reserved numeric(14,2);
  v_request uuid;
begin
  if v_user is null then raise exception 'ابتدا وارد حساب خود شوید'; end if;
  if coalesce(((auth.jwt()) ->> 'is_anonymous')::boolean, false) then
    raise exception 'برای درآمدزایی به حساب دائمی تأییدشده نیاز دارید';
  end if;
  if requested_amount is null or requested_amount < 10 or requested_amount <> round(requested_amount, 2) then
    raise exception 'حداقل درخواست برداشت ۱۰ واحد و حداکثر دو رقم اعشار است';
  end if;
  if requested_currency not in ('USD','AFN') then raise exception 'واحد پول پشتیبانی نمی‌شود'; end if;
  if requested_method not in ('bank_transfer','paypal','wise','mobile_money','other') then raise exception 'روش پرداخت معتبر نیست'; end if;
  select m.status into v_status from public.azi_creator_monetization m where m.user_id = v_user for update;
  if v_status is distinct from 'approved' then raise exception 'حساب درآمدزایی شما هنوز تأیید نشده است'; end if;
  select coalesce(sum(e.amount),0) into v_available from public.azi_creator_earnings e
    where e.creator_id=v_user and e.currency_code=requested_currency and e.status='available';
  select coalesce(sum(p.amount),0) into v_reserved from public.azi_creator_payout_requests p
    where p.creator_id=v_user and p.currency_code=requested_currency and p.status in ('pending','approved','paid');
  if requested_amount > v_available-v_reserved then raise exception 'موجودی قابل برداشت کافی نیست'; end if;
  insert into public.azi_creator_payout_requests(creator_id,amount,currency_code,payout_method)
    values(v_user,requested_amount,requested_currency,requested_method) returning id into v_request;
  request_id := v_request;
  remaining_available := v_available-v_reserved-requested_amount;
  return next;
end;
$function$;
revoke all on function public.azi_request_creator_payout(numeric,text,text) from public, anon;
grant execute on function public.azi_request_creator_payout(numeric,text,text) to authenticated;