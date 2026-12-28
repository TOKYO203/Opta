-- OPTA product publishing.
-- Adds discounts, multiple images, variants, storage policies and the
-- server-authoritative save/delete RPCs used by the admin editor.

alter table public.products
  add column if not exists discount_percent integer not null default 0
    check (discount_percent between 0 and 90),
  add column if not exists compare_at_price_mga bigint
    check (compare_at_price_mga is null or compare_at_price_mga >= 0);

grant select (discount_percent, compare_at_price_mga)
  on public.products to anon, authenticated;

create table if not exists public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  url text not null,
  alt_text text,
  sort_order integer not null default 0,
  is_cover boolean not null default false,
  created_at timestamptz not null default now()
);

comment on column public.product_images.url is
  'Storage object path for uploaded images, or external URL for legacy images.';

create index if not exists product_images_product_idx
  on public.product_images(product_id, sort_order);

create table if not exists public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  sku text,
  stock_quantity integer not null default 0 check (stock_quantity >= 0),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists product_variants_product_idx
  on public.product_variants(product_id, sort_order);

-- Existing products used a single cover_image_url. Preserve it as the first
-- photo so editing an older product never silently drops its image.
insert into public.product_images (product_id, url, alt_text, sort_order, is_cover)
select
  p.id,
  p.cover_image_url,
  p.name,
  0,
  true
from public.products p
where p.cover_image_url is not null
  and p.cover_image_url <> ''
  and not exists (
    select 1 from public.product_images i where i.product_id = p.id
  );

alter table public.product_images enable row level security;
alter table public.product_variants enable row level security;

revoke all on table public.product_images, public.product_variants
  from public, anon, authenticated;

grant select (id, product_id, url, alt_text, sort_order, is_cover)
  on public.product_images to anon, authenticated;
grant select (id, product_id, name, sort_order)
  on public.product_variants to anon, authenticated;

create policy "Public can read images of published products"
  on public.product_images for select to anon, authenticated
  using (
    exists (
      select 1
      from public.products p
      where p.id = product_images.product_id
        and p.status = 'published'
    )
  );

create policy "Admins can read every product image"
  on public.product_images for select to authenticated
  using (public.has_admin_permission('products.read'));

create policy "Public can read variants of published products"
  on public.product_variants for select to anon, authenticated
  using (
    exists (
      select 1
      from public.products p
      where p.id = product_variants.product_id
        and p.status = 'published'
    )
  );

create policy "Admins can read every product variant"
  on public.product_variants for select to authenticated
  using (public.has_admin_permission('products.read'));

-- Private bucket for product photos. Public access is served by the Worker
-- media routes and by a narrow Storage SELECT policy for published products.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'product-images',
  'product-images',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
on conflict (id) do update
  set public = false,
      file_size_limit = 5242880,
      allowed_mime_types = excluded.allowed_mime_types;

create or replace function public.is_published_product_image(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.product_images image
    join public.products product on product.id = image.product_id
    where image.url = p_name
      and product.status = 'published'
  );
$$;

revoke all on function public.is_published_product_image(text) from public, anon;
grant execute on function public.is_published_product_image(text) to anon, authenticated;

create policy "Admins can upload product images"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'product-images'
    and public.has_admin_permission('products.write')
  );

create policy "Admins can update product images"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'product-images'
    and public.has_admin_permission('products.write')
  )
  with check (
    bucket_id = 'product-images'
    and public.has_admin_permission('products.write')
  );

create policy "Admins can delete product images"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'product-images'
    and public.has_admin_permission('products.write')
  );

create policy "Admins can read product image objects"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'product-images'
    and public.has_admin_permission('products.read')
  );

create policy "Public can read published product image objects"
  on storage.objects for select to anon, authenticated
  using (
    bucket_id = 'product-images'
    and public.is_published_product_image(name)
  );

create or replace function public.admin_save_product(
  p_id uuid default null,
  p_name text default '',
  p_slug text default '',
  p_description text default '',
  p_short_description text default null,
  p_category_id uuid default null,
  p_product_type text default 'individual',
  p_origin text default 'to_confirm',
  p_base_price_mga bigint default null,
  p_discount_percent integer default 0,
  p_stock_quantity integer default 0,
  p_status text default null,
  p_images jsonb default '[]'::jsonb,
  p_variants jsonb default '[]'::jsonb,
  p_cover_index integer default null
)
returns public.products
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := btrim(coalesce(p_name, ''));
  v_slug text;
  v_base_slug text;
  v_suffix integer := 1;
  v_description text := nullif(btrim(coalesce(p_description, '')), '');
  v_short_description text := nullif(btrim(coalesce(p_short_description, '')), '');
  v_product_type text := btrim(coalesce(p_product_type, 'individual'));
  v_origin text := btrim(coalesce(p_origin, 'to_confirm'));
  v_discount integer := coalesce(p_discount_percent, 0);
  v_stock_input integer := coalesce(p_stock_quantity, 0);
  v_stock integer;
  v_variant_stock integer := 0;
  v_price_mga bigint;
  v_compare_mga bigint;
  v_status text;
  v_old_status text;
  v_old_published_at timestamptz;
  v_published_at timestamptz;
  v_image_count integer;
  v_cover_index integer;
  v_order integer := 0;
  v_image jsonb;
  v_image_id uuid;
  v_variant_count integer;
  v_new public.products;
begin
  if not public.has_admin_permission('products.write') then
    raise exception 'Admin permission required' using errcode = '42501';
  end if;

  if char_length(v_name) < 2 or char_length(v_name) > 200 then
    raise exception 'Product name must be between 2 and 200 characters' using errcode = '22023';
  end if;
  if v_description is null or char_length(v_description) < 3 then
    raise exception 'Product description is required' using errcode = '22023';
  end if;
  if v_product_type not in ('individual', 'kit') then
    raise exception 'Invalid product type' using errcode = '22023';
  end if;
  if v_origin not in ('made_in_madagascar', 'transformed_in_madagascar', 'imported', 'to_confirm') then
    raise exception 'Invalid product origin' using errcode = '22023';
  end if;
  if p_base_price_mga is null or p_base_price_mga < 0 then
    raise exception 'A valid base price is required' using errcode = '22023';
  end if;
  if v_discount < 0 or v_discount > 90 then
    raise exception 'Discount must be between 0 and 90 percent' using errcode = '22023';
  end if;
  if v_stock_input < 0 then
    raise exception 'Stock must be zero or positive' using errcode = '22023';
  end if;
  if p_category_id is null then
    raise exception 'Category is required' using errcode = '22023';
  end if;
  if not exists (
    select 1
    from public.categories c
    where c.id = p_category_id
      and (
        c.is_active = true
        or (
          p_id is not null
          and exists (
            select 1 from public.products p
            where p.id = p_id and p.category_id = p_category_id
          )
        )
      )
  ) then
    raise exception 'Category must exist and be active' using errcode = '22023';
  end if;

  if jsonb_typeof(coalesce(p_images, '[]'::jsonb)) is distinct from 'array' then
    raise exception 'Product images must be a JSON array' using errcode = '22023';
  end if;
  if exists (
    select 1
    from jsonb_array_elements(coalesce(p_images, '[]'::jsonb)) as image(value)
    where jsonb_typeof(image.value) is distinct from 'object'
      or jsonb_typeof(image.value->'url') is distinct from 'string'
      or char_length(image.value->>'url') > 2048
      or (
        (image.value->>'url') !~ '^https?://'
        and (image.value->>'url') !~ '^products/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp|avif)$'
      )
      or (
        image.value ? 'id'
        and jsonb_typeof(image.value->'id') <> 'null'
        and (
          jsonb_typeof(image.value->'id') is distinct from 'string'
          or (image.value->>'id') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
        )
      )
  ) then
    raise exception 'Product images must use valid external URLs or private storage paths' using errcode = '22023';
  end if;
  select count(*) into v_image_count from jsonb_array_elements(coalesce(p_images, '[]'::jsonb));
  if v_image_count > 10 then
    raise exception 'A product can have at most 10 images' using errcode = '22023';
  end if;
  v_cover_index := coalesce(p_cover_index, 0);
  if v_image_count = 0 then
    v_cover_index := 0;
  elsif v_cover_index < 0 or v_cover_index >= v_image_count then
    raise exception 'The primary product image is invalid' using errcode = '22023';
  end if;
  if exists (
    select 1
    from (
      select image.value->>'id' as image_id
      from jsonb_array_elements(coalesce(p_images, '[]'::jsonb)) as image(value)
      where image.value->>'id' is not null
      group by image.value->>'id'
      having count(*) > 1
    ) duplicates
  ) then
    raise exception 'Product image identifiers must be unique' using errcode = '22023';
  end if;
  if p_id is null and exists (
    select 1
    from jsonb_array_elements(coalesce(p_images, '[]'::jsonb)) as image(value)
    where image.value->>'id' is not null
  ) then
    raise exception 'New product images cannot reuse an existing identifier' using errcode = '22023';
  end if;
  if exists (
    select 1
    from jsonb_array_elements(coalesce(p_images, '[]'::jsonb)) as image(value)
    where image.value->>'id' is null
      and (image.value->>'url') ~ '^products/'
      and exists (
        select 1
        from public.product_images existing
        where existing.url = image.value->>'url'
      )
  ) then
    raise exception 'A product image file is already attached to a product' using errcode = '22023';
  end if;
  if p_id is not null and exists (
    select 1
    from jsonb_array_elements(coalesce(p_images, '[]'::jsonb)) as image(value)
    join public.product_images existing
      on existing.id = (image.value->>'id')::uuid
    where image.value->>'id' is not null
      and existing.product_id = p_id
      and image.value->>'url' <> existing.url
  ) then
    raise exception 'An existing product image cannot change its file' using errcode = '22023';
  end if;

  if jsonb_typeof(coalesce(p_variants, '[]'::jsonb)) is distinct from 'array' then
    raise exception 'Product variants must be a JSON array' using errcode = '22023';
  end if;
  select count(*) into v_variant_count from jsonb_array_elements(coalesce(p_variants, '[]'::jsonb));
  if v_variant_count > 30 then
    raise exception 'A product can have at most 30 variants' using errcode = '22023';
  end if;
  if exists (
    select 1
    from jsonb_array_elements(coalesce(p_variants, '[]'::jsonb)) as variant(value)
    where jsonb_typeof(variant.value) is distinct from 'object'
      or char_length(btrim(coalesce(variant.value->>'name', ''))) not between 1 and 120
      or char_length(coalesce(variant.value->>'sku', '')) > 80
      or coalesce(nullif(btrim(coalesce(variant.value->>'stock_quantity', '')), ''), '0') !~ '^[0-9]{1,6}$'
  ) then
    raise exception 'One or more product variants are invalid' using errcode = '22023';
  end if;

  if v_variant_count > 0 then
    select coalesce(sum(coalesce(nullif(btrim(variant.value->>'stock_quantity'), ''), '0')::integer), 0)
      into v_variant_stock
    from jsonb_array_elements(p_variants) as variant(value);
    v_stock := v_variant_stock;
  else
    v_stock := v_stock_input;
  end if;

  if v_discount > 0 then
    v_compare_mga := p_base_price_mga;
    v_price_mga := round((p_base_price_mga::numeric * (100 - v_discount)) / 100.0)::bigint;
  else
    v_compare_mga := null;
    v_price_mga := p_base_price_mga;
  end if;
  if v_price_mga < 0 then
    raise exception 'Computed price is invalid' using errcode = '22023';
  end if;

  v_slug := lower(btrim(coalesce(p_slug, '')));
  if v_slug = '' then
    v_slug := translate(
      lower(v_name),
      'àáâãäåçèéêëìíîïñòóôõöùúûüýÿ',
      'aaaaaaceeeeiiiinooooouuuuyy'
    );
    v_slug := regexp_replace(v_slug, '[^a-z0-9]+', '-', 'g');
    v_slug := trim(both '-' from v_slug);
  end if;
  if v_slug = '' then
    v_slug := 'produit-' || substr(gen_random_uuid()::text, 1, 8);
  end if;
  if v_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or char_length(v_slug) > 120 then
    raise exception 'Product slug is invalid' using errcode = '22023';
  end if;

  if p_id is not null then
    select status, published_at
      into v_old_status, v_old_published_at
    from public.products
    where id = p_id
    for update;
    if not found then
      raise exception 'Product not found' using errcode = 'P0002';
    end if;
  end if;

  v_base_slug := v_slug;
  while exists (
    select 1 from public.products p
    where p.slug = v_slug and (p_id is null or p.id <> p_id)
  ) loop
    v_suffix := v_suffix + 1;
    v_slug := v_base_slug || '-' || v_suffix;
  end loop;
  if char_length(v_slug) > 120 then
    raise exception 'Product slug is invalid' using errcode = '22023';
  end if;

  v_status := coalesce(nullif(btrim(coalesce(p_status, '')), ''), v_old_status, 'draft');
  if v_status not in ('draft', 'in_review', 'needs_changes', 'approved', 'published', 'suspended', 'archived') then
    raise exception 'Invalid product status' using errcode = '22023';
  end if;

  v_published_at := case
    when v_status = 'published' then coalesce(v_old_published_at, now())
    else v_old_published_at
  end;

  if p_id is null then
    insert into public.products (
      name, slug, category_id, short_description, description,
      product_type, origin, price_mga, currency, compare_at_price_mga,
      discount_percent, stock_quantity, status,
      published_at, updated_at
    )
    values (
      v_name,
      v_slug,
      p_category_id,
      coalesce(v_short_description, left(v_description, 180)),
      v_description,
      v_product_type,
      v_origin,
      v_price_mga,
      'MGA',
      v_compare_mga,
      v_discount,
      v_stock,
      v_status,
      v_published_at,
      now()
    )
    returning * into v_new;
  else
    update public.products
      set name = v_name,
          slug = v_slug,
          category_id = p_category_id,
          short_description = coalesce(v_short_description, left(v_description, 180)),
          description = v_description,
          product_type = v_product_type,
          origin = v_origin,
          price_mga = v_price_mga,
          compare_at_price_mga = v_compare_mga,
          discount_percent = v_discount,
          stock_quantity = v_stock,
          status = v_status,
          published_at = v_published_at,
          updated_at = now()
      where id = p_id
      returning * into v_new;
  end if;

  delete from public.product_variants where product_id = v_new.id;

  if p_id is not null then
    if exists (
      select 1
      from jsonb_array_elements(coalesce(p_images, '[]'::jsonb)) as image(value)
      where image.value->>'id' is not null
        and not exists (
          select 1
          from public.product_images existing
          where existing.id = (image.value->>'id')::uuid
            and existing.product_id = p_id
        )
    ) then
      raise exception 'A product image does not belong to this product' using errcode = '22023';
    end if;

    delete from public.product_images image
    where image.product_id = p_id
      and not exists (
        select 1
        from jsonb_array_elements(coalesce(p_images, '[]'::jsonb)) as kept(value)
        where kept.value->>'id' = image.id::text
      );
  end if;

  v_order := 0;
  for v_image in
    select value from jsonb_array_elements(coalesce(p_images, '[]'::jsonb))
  loop
    v_image_id := nullif(v_image->>'id', '')::uuid;
    if v_image_id is null then
      insert into public.product_images (product_id, url, alt_text, sort_order, is_cover)
      values (
        v_new.id,
        v_image->>'url',
        v_name,
        v_order,
        v_order = v_cover_index
      );
    else
      update public.product_images
        set url = v_image->>'url',
            alt_text = v_name,
            sort_order = v_order,
            is_cover = (v_order = v_cover_index)
        where id = v_image_id
          and product_id = v_new.id;
    end if;
    v_order := v_order + 1;
  end loop;

  update public.products
    set cover_image_url = (
      select case
        when image.url ~ '^https?://' then image.url
        else '/media/' || image.id::text
      end
      from public.product_images image
      where image.product_id = v_new.id
        and image.is_cover = true
      limit 1
    )
    where id = v_new.id
    returning * into v_new;

  insert into public.product_variants (product_id, name, sku, stock_quantity, sort_order)
  select
    v_new.id,
    btrim(variant.value->>'name'),
    nullif(btrim(coalesce(variant.value->>'sku', '')), ''),
    coalesce(nullif(btrim(coalesce(variant.value->>'stock_quantity', '')), ''), '0')::integer,
    (variant.ordinality - 1)::integer
  from jsonb_array_elements(coalesce(p_variants, '[]'::jsonb)) with ordinality as variant(value, ordinality);

  perform public.admin_log_event(
    'product',
    v_new.id,
    case when p_id is null then 'product_created' else 'product_updated' end,
    null,
    jsonb_build_object(
      'name', v_new.name,
      'slug', v_new.slug,
      'status', v_new.status,
      'image_count', v_image_count,
      'cover_index', v_cover_index,
      'variant_count', v_variant_count
    )
  );

  return v_new;
end;
$$;

create or replace function public.admin_get_product(p_product_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_product public.products;
  v_images jsonb;
  v_variants jsonb;
begin
  if not public.has_admin_permission('products.read') then
    raise exception 'Admin permission required' using errcode = '42501';
  end if;
  if p_product_id is null then
    raise exception 'Product identifier is required' using errcode = '22023';
  end if;

  select * into v_product from public.products where id = p_product_id;
  if not found then
    raise exception 'Product not found' using errcode = 'P0002';
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', image.id,
        'url', image.url,
        'alt_text', image.alt_text,
        'sort_order', image.sort_order,
        'is_cover', image.is_cover
      )
      order by image.sort_order, image.created_at
    ),
    '[]'::jsonb
  ) into v_images
  from public.product_images image
  where image.product_id = p_product_id;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', variant.id,
        'name', variant.name,
        'sku', variant.sku,
        'stock_quantity', variant.stock_quantity,
        'sort_order', variant.sort_order
      )
      order by variant.sort_order, variant.created_at
    ),
    '[]'::jsonb
  ) into v_variants
  from public.product_variants variant
  where variant.product_id = p_product_id;

  return jsonb_build_object(
    'product', to_jsonb(v_product),
    'images', v_images,
    'variants', v_variants
  );
end;
$$;

create or replace function public.admin_delete_product(
  p_product_id uuid,
  p_confirmed boolean default false
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_product public.products;
begin
  if not public.has_admin_permission('products.write') then
    raise exception 'Admin permission required' using errcode = '42501';
  end if;
  if p_product_id is null then
    raise exception 'Product identifier is required' using errcode = '22023';
  end if;
  if p_confirmed is not true then
    raise exception 'Deletion must be confirmed' using errcode = '22023';
  end if;

  select * into v_product from public.products where id = p_product_id for update;
  if not found then
    raise exception 'Product not found' using errcode = 'P0002';
  end if;

  perform public.admin_log_event(
    'product',
    p_product_id,
    'product_deleted',
    'Deletion confirmed in back-office',
    jsonb_build_object('name', v_product.name, 'slug', v_product.slug, 'status', v_product.status)
  );

  delete from public.products where id = p_product_id;
end;
$$;

revoke all on function public.admin_save_product(
  uuid, text, text, text, text, uuid, text, text, bigint, integer, integer, text, jsonb, jsonb, integer
) from public, anon;
revoke all on function public.admin_get_product(uuid) from public, anon;
revoke all on function public.admin_delete_product(uuid, boolean) from public, anon;

grant execute on function public.admin_save_product(
  uuid, text, text, text, text, uuid, text, text, bigint, integer, integer, text, jsonb, jsonb, integer
) to authenticated;
grant execute on function public.admin_get_product(uuid) to authenticated;
grant execute on function public.admin_delete_product(uuid, boolean) to authenticated;
