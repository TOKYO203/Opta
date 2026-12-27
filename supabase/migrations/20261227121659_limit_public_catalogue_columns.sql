-- Expose only catalogue fields needed by the public storefront.
-- Policy columns remain readable so PostgreSQL can evaluate the RLS predicates.
revoke select on table public.categories, public.products
  from anon, authenticated;

grant select (id, name, slug, description, sort_order, is_active)
  on public.categories to anon, authenticated;

grant select (
  id, category_id, name, slug, short_description, description,
  product_type, origin, price_mga, currency, status, cover_image_url
) on public.products to anon, authenticated;
