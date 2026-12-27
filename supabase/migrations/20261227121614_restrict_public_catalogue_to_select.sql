-- RLS controls row visibility; SQL grants also need to follow least privilege.
-- Public and signed-in roles may read the public catalogue, but cannot mutate
-- catalogue tables or use table-level privileges that bypass RLS.
revoke all privileges on table public.categories, public.products
  from public, anon, authenticated;

grant select on table public.categories, public.products
  to anon, authenticated;
