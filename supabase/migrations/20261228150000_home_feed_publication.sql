-- Public homepage feed: publication date for chronological sorting and
-- stock availability for the "disponibilité" indicator.

grant select (published_at, stock_quantity)
  on public.products to anon, authenticated;

create index if not exists products_public_feed_idx
  on public.products(status, published_at desc, id desc);
