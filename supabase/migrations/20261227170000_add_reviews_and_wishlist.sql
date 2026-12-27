-- Reviews table for product ratings and comments
create table if not exists public.product_reviews (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  user_id uuid,
  user_name text not null,
  rating integer not null check (rating >= 1 and rating <= 5),
  comment text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Wishlist table for user wishlists
create table if not exists public.user_wishlists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  product_id uuid not null references public.products(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique(user_id, product_id)
);

-- Indexes
create index if not exists product_reviews_product_idx on public.product_reviews(product_id, created_at desc);
create index if not exists user_wishlists_user_idx on public.user_wishlists(user_id, created_at desc);

-- RLS for reviews
alter table public.product_reviews enable row level security;

create policy "Public can read product reviews"
  on public.product_reviews
  for select
  to anon, authenticated
  using (true);

create policy "Public can submit product reviews"
  on public.product_reviews
  for insert
  to anon, authenticated
  with check (true);

-- RLS for wishlists
alter table public.user_wishlists enable row level security;

create policy "Users can manage own wishlist"
  on public.user_wishlists
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Grant permissions
grant select, insert on public.product_reviews to anon, authenticated;
grant all on public.user_wishlists to anon, authenticated;
