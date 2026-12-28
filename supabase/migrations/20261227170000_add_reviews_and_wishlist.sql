-- Reviews and wishlist tables. This migration is intentionally hardened before first application.
create table if not exists public.product_reviews (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  user_name text not null check (char_length(user_name) between 1 and 100),
  rating integer not null check (rating between 1 and 5),
  comment text check (comment is null or char_length(comment) <= 3000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.user_wishlists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique(user_id, product_id)
);
create index if not exists product_reviews_product_idx on public.product_reviews(product_id, created_at desc);
create index if not exists user_wishlists_user_idx on public.user_wishlists(user_id, created_at desc);

alter table public.product_reviews enable row level security;
alter table public.user_wishlists enable row level security;
revoke all on public.product_reviews, public.user_wishlists from public, anon, authenticated;
-- Least privilege: never expose the reviewer's auth UUID through PostgREST.
grant select (id, product_id, user_name, rating, comment, created_at)
  on public.product_reviews to anon, authenticated;
grant select, insert, delete on public.user_wishlists to authenticated;

create policy "Public can read product reviews" on public.product_reviews
  for select to anon, authenticated using (true);
-- Review writes remain closed until a server-side verified-purchase/moderation endpoint exists.
create policy "Users can read own wishlist" on public.user_wishlists
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users can add to own wishlist" on public.user_wishlists
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users can remove from own wishlist" on public.user_wishlists
  for delete to authenticated using ((select auth.uid()) = user_id);
