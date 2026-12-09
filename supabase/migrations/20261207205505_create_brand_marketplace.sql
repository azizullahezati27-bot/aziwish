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
