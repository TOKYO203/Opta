-- Product detail pages need public availability per variant. The existing
-- product_variants RLS policy still limits rows to published products.

grant select (stock_quantity)
  on public.product_variants to anon, authenticated;
