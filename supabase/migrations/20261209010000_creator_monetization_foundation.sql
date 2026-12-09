-- AZi Wish creator monetization foundation.
-- Earnings are ledgered only after an external ad/sponsor revenue source is verified.
-- No automatic per-view money is minted by this migration.

create table if not exists public.azi_creator_monetization (
  user_id uuid primary key references auth.users(id) on delete cascade,
  country_code text not null check (country_code ~ '^[A-Z]{2}$'),
  preferred_payout_method text not null check (
    preferred_payout_method in ('bank_transfer','paypal','wise','mobile_money','other')
  ),
  status text not null default 'pending' check (status in ('pending','approved','rejected','suspended')),
  applied_at timestamptz not null default now(),
  reviewed_at timestamptz,
  review_note text
);

create table if not exists public.azi_creator_earnings (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references auth.users(id) on delete cascade,
  video_id uuid references public.azi_user_videos(id) on delete set null,
  source text not null check (source in ('ad_share','sponsorship','bonus','adjustment')),
  amount numeric(14,2) not null check (amount <> 0),
  currency_code text not null default 'USD' check (currency_code in ('USD','AFN')),
  status text not null default 'pending' check (status in ('pending','available','reversed')),
  external_reference text,
  created_at timestamptz not null default now()
);
create index if not exists azi_creator_earnings_creator_created_idx
  on public.azi_creator_earnings(creator_id, created_at desc);
create index if not exists azi_creator_earnings_creator_status_idx
  on public.azi_creator_earnings(creator_id, status);

create table if not exists public.azi_creator_payout_requests (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references auth.users(id) on delete cascade,
  amount numeric(14,2) not null check (amount >= 10),
  currency_code text not null default 'USD' check (currency_code in ('USD','AFN')),
  payout_method text not null check (
    payout_method in ('bank_transfer','paypal','wise','mobile_money','other')
  ),
  status text not null default 'pending' check (status in ('pending','approved','paid','rejected','cancelled')),
  requested_at timestamptz not null default now(),
  reviewed_at timestamptz,
  admin_reference text
);
create index if not exists azi_creator_payout_requests_creator_idx
  on public.azi_creator_payout_requests(creator_id, requested_at desc);

alter table public.azi_creator_monetization enable row level security;
alter table public.azi_creator_earnings enable row level security;
alter table public.azi_creator_payout_requests enable row level security;

drop policy if exists "Creators read their monetization application" on public.azi_creator_monetization;
create policy "Creators read their monetization application"
  on public.azi_creator_monetization for select to authenticated
  using ((select auth.uid()) = user_id);
drop policy if exists "Creators apply for monetization" on public.azi_creator_monetization;
create policy "Creators apply for monetization"
  on public.azi_creator_monetization for insert to authenticated
  with check ((select auth.uid()) = user_id and status = 'pending');

drop policy if exists "Creators read their earnings" on public.azi_creator_earnings;
create policy "Creators read their earnings"
  on public.azi_creator_earnings for select to authenticated
  using ((select auth.uid()) = creator_id);

drop policy if exists "Creators read their payout requests" on public.azi_creator_payout_requests;
create policy "Creators read their payout requests"
  on public.azi_creator_payout_requests for select to authenticated
  using ((select auth.uid()) = creator_id);

grant usage on schema public to authenticated;
grant select, insert on public.azi_creator_monetization to authenticated;
grant select on public.azi_creator_earnings, public.azi_creator_payout_requests to authenticated;
revoke insert, update, delete on public.azi_creator_earnings from anon, authenticated;
revoke insert, update, delete on public.azi_creator_payout_requests from anon, authenticated;
revoke update, delete on public.azi_creator_monetization from anon, authenticated;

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
  if v_user is null then
    raise exception 'ابتدا وارد حساب خود شوید';
  end if;
  if requested_amount is null or requested_amount < 10 or requested_amount <> round(requested_amount, 2) then
    raise exception 'حداقل درخواست برداشت ۱۰ واحد و حداکثر دو رقم اعشار است';
  end if;
  if requested_currency not in ('USD','AFN') then
    raise exception 'واحد پول پشتیبانی نمی‌شود';
  end if;
  if requested_method not in ('bank_transfer','paypal','wise','mobile_money','other') then
    raise exception 'روش پرداخت معتبر نیست';
  end if;

  select m.status into v_status
  from public.azi_creator_monetization m
  where m.user_id = v_user
  for update;

  if v_status is distinct from 'approved' then
    raise exception 'حساب درآمدزایی شما هنوز تأیید نشده است';
  end if;

  select coalesce(sum(e.amount), 0) into v_available
  from public.azi_creator_earnings e
  where e.creator_id = v_user
    and e.currency_code = requested_currency
    and e.status = 'available';

  select coalesce(sum(p.amount), 0) into v_reserved
  from public.azi_creator_payout_requests p
  where p.creator_id = v_user
    and p.currency_code = requested_currency
    and p.status in ('pending','approved','paid');

  if requested_amount > v_available - v_reserved then
    raise exception 'موجودی قابل برداشت کافی نیست';
  end if;

  insert into public.azi_creator_payout_requests(creator_id,amount,currency_code,payout_method)
  values(v_user,requested_amount,requested_currency,requested_method)
  returning id into v_request;

  request_id := v_request;
  remaining_available := v_available - v_reserved - requested_amount;
  return next;
end;
$function$;

revoke all on function public.azi_request_creator_payout(numeric,text,text) from public, anon;
grant execute on function public.azi_request_creator_payout(numeric,text,text) to authenticated;
