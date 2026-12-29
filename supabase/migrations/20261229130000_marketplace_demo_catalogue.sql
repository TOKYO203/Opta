-- Marketplace catalogue preparation: explicit demo and featured flags.
-- Demo products are isolated from real products and can be cleaned up without
-- touching commercial records. Feature updates and demo cleanup are auditable
-- admin operations.

alter table public.products
  add column if not exists is_demo boolean not null default false,
  add column if not exists is_featured boolean not null default false;

comment on column public.products.is_demo is
  'Produit du catalogue de démonstration ; les données fictives doivent être retirées avant lancement.';
comment on column public.products.is_featured is
  'Produit mis en avant sur la page d''accueil.';

create index if not exists products_demo_idx
  on public.products (is_demo) where status = 'published';
create index if not exists products_featured_idx
  on public.products (is_featured) where status = 'published';
create index if not exists products_price_idx
  on public.products (price_mga) where status = 'published';
create index if not exists products_category_status_idx
  on public.products (category_id, status, published_at desc);

grant select (is_demo, is_featured, seller_profile_id) on public.products to anon, authenticated;

create or replace function public.admin_set_product_flags(
  p_product_id uuid,
  p_is_demo boolean,
  p_is_featured boolean
)
returns public.products
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old public.products;
  v_new public.products;
begin
  if not public.has_admin_permission('products.write') then
    raise exception 'Admin permission required' using errcode = '42501';
  end if;
  if p_product_id is null then
    raise exception 'Product identifier is required' using errcode = '22023';
  end if;
  if p_is_demo is null or p_is_featured is null then
    raise exception 'Product flags are required' using errcode = '22023';
  end if;

  select * into v_old from public.products where id = p_product_id for update;
  if not found then
    raise exception 'Product not found' using errcode = 'P0002';
  end if;

  update public.products
    set is_demo = p_is_demo,
        is_featured = p_is_featured,
        updated_at = now()
    where id = p_product_id
    returning * into v_new;

  perform public.admin_log_event(
    'product',
    p_product_id,
    'product_flags_updated',
    'Demo and featured flags updated in back-office',
    jsonb_build_object(
      'is_demo', p_is_demo,
      'is_featured', p_is_featured,
      'previous_is_demo', v_old.is_demo,
      'previous_is_featured', v_old.is_featured
    )
  );

  return v_new;
end;
$$;

create or replace function public.admin_delete_demo_products(
  p_confirmed boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_product public.products;
  v_product_id uuid;
  v_ids uuid[];
  v_count integer := 0;
  v_image_paths text[] := '{}'::text[];
begin
  if not public.has_admin_permission('products.write') then
    raise exception 'Admin permission required' using errcode = '42501';
  end if;
  if p_confirmed is not true then
    raise exception 'Deletion must be confirmed' using errcode = '22023';
  end if;

  select array_agg(id order by id) into v_ids
  from public.products
  where is_demo = true;

  if v_ids is not null then
    foreach v_product_id in array v_ids
    loop
      select * into v_product
      from public.products
      where id = v_product_id
      for update;

      if not found then
        continue;
      end if;

    v_image_paths := v_image_paths || coalesce(
      (
        select array_agg(image.url order by image.sort_order asc, image.id asc)
        from public.product_images image
        where image.product_id = v_product.id
      ),
      '{}'::text[]
    );

    perform public.admin_log_event(
      'product',
      v_product.id,
      'product_deleted',
      'Nettoyage du catalogue de démonstration',
      jsonb_build_object(
        'name', v_product.name,
        'slug', v_product.slug,
        'is_demo', true
      )
    );

    delete from public.products where id = v_product.id;
    v_count := v_count + 1;
    end loop;
  end if;

  return jsonb_build_object(
    'deleted_count', v_count,
    'image_paths', to_jsonb(v_image_paths)
  );
end;
$$;

create or replace function public.prevent_demo_product_order()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.product_id is not null and exists (
    select 1 from public.products
    where id = new.product_id and is_demo = true
  ) then
    raise exception 'Les produits de démonstration ne peuvent pas être commandés.'
      using errcode = '22023';
  end if;
  return new;
end;
$$;

create or replace function public.public_seller_display_name(
  p_seller_profile_id uuid
)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select seller.display_name
  from public.seller_profiles seller
  where seller.id = p_seller_profile_id
    and seller.status = 'active'
    and exists (
      select 1
      from public.products product
      where product.seller_profile_id = seller.id
        and product.status = 'published'
    )
  limit 1;
$$;

drop trigger if exists prevent_demo_product_order on public.order_items;
create trigger prevent_demo_product_order
before insert on public.order_items
for each row execute function public.prevent_demo_product_order();

revoke all on function public.admin_set_product_flags(uuid, boolean, boolean)
  from public, anon;
revoke all on function public.admin_delete_demo_products(boolean)
  from public, anon;
revoke all on function public.prevent_demo_product_order()
  from public, anon, authenticated;
revoke all on function public.public_seller_display_name(uuid)
  from public;

grant execute on function public.admin_set_product_flags(uuid, boolean, boolean)
  to authenticated;
grant execute on function public.admin_delete_demo_products(boolean)
  to authenticated;
grant execute on function public.public_seller_display_name(uuid)
  to anon, authenticated;
