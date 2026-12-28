-- Security hardening found during the objective 11 audit.
--
-- A seller may remove draft submission images, but may never delete a storage
-- object once it is referenced by any product image. The previous policy used
-- a direct subquery on product_images, whose row visibility depends on the
-- calling seller's RLS. A suspended/unpublished product image could therefore
-- disappear from that subquery while the storage object still existed.
-- The helper is SECURITY DEFINER so the reference check is authoritative.

create or replace function public.is_any_product_image_path(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.product_images image
    where image.url = p_name
  );
$$;

revoke all on function public.is_any_product_image_path(text) from public, anon;
grant execute on function public.is_any_product_image_path(text) to authenticated;

drop policy if exists "Sellers can delete their submission images" on storage.objects;
create policy "Sellers can delete their submission images"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'product-images'
    and split_part(name, '/', 1) = 'submissions'
    and split_part(name, '/', 2) = public.current_seller_profile_id()::text
    and not public.is_any_product_image_path(name)
  );
