-- Seller product review, public product creation, and seller-scoped order lines.

alter table public.order_items
  add column if not exists product_id uuid references public.products(id) on delete set null,
  add column if not exists seller_profile_id uuid references public.seller_profiles(id) on delete set null;

create index if not exists order_items_seller_idx
  on public.order_items(seller_profile_id, created_at desc)
  where seller_profile_id is not null;

create policy "Sellers can read their own order items"
  on public.order_items for select to authenticated
  using (seller_profile_id = public.current_seller_profile_id());

create or replace function public.seller_list_orders()
returns table (
  order_id uuid,
  order_reference text,
  order_status text,
  ordered_at timestamptz,
  item_title text,
  quantity integer,
  unit_price_mga bigint,
  line_total_mga bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    o.id as order_id,
    o.reference as order_reference,
    o.status as order_status,
    o.created_at as ordered_at,
    oi.title_snapshot as item_title,
    oi.quantity,
    oi.unit_price_mga,
    (oi.unit_price_mga * oi.quantity)::bigint as line_total_mga
  from public.order_items oi
  join public.orders o on o.id = oi.order_id
  where oi.seller_profile_id = public.current_seller_profile_id()
  order by o.created_at desc, oi.created_at asc
  limit 200;
$$;

revoke all on function public.seller_list_orders() from public, anon;
grant execute on function public.seller_list_orders() to authenticated;

create or replace function public.admin_review_product_submission(
  p_submission_id uuid,
  p_decision text,
  p_reason text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_decision text := lower(btrim(coalesce(p_decision, '')));
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_submission public.product_submissions%rowtype;
  v_product_id uuid;
  v_product_slug text;
  v_image public.product_submission_images%rowtype;
  v_image_id uuid;
  v_cover_id uuid;
  v_image_count integer;
begin
  if not public.has_admin_permission('products.write') then
    raise exception 'Admin permission required' using errcode = '42501';
  end if;
  if v_decision not in ('approved', 'rejected', 'needs_changes') then
    raise exception 'Invalid review decision' using errcode = '22023';
  end if;
  if v_decision in ('rejected', 'needs_changes') and v_reason is null then
    raise exception 'A reason is required for this decision' using errcode = '22023';
  end if;

  select * into v_submission
  from public.product_submissions
  where id = p_submission_id
  for update;

  if not found then
    raise exception 'Product submission not found' using errcode = 'P0002';
  end if;
  if v_submission.status not in ('submitted', 'quality_review') then
    raise exception 'This submission cannot be reviewed from its current status' using errcode = '22023';
  end if;
  if v_submission.seller_profile_id is null or not exists (
    select 1 from public.seller_profiles
    where id = v_submission.seller_profile_id and status = 'active'
  ) then
    raise exception 'Seller profile is not active' using errcode = '22023';
  end if;

  if v_decision = 'approved' then
    if v_submission.category_id is null
       or v_submission.price_mga is null
       or not exists (
         select 1 from public.categories
         where id = v_submission.category_id and is_active = true
       ) then
      raise exception 'An active category and a valid price are required' using errcode = '22023';
    end if;

    select count(*) into v_image_count
    from public.product_submission_images
    where submission_id = p_submission_id;
    if v_image_count = 0 then
      raise exception 'At least one photo is required' using errcode = '22023';
    end if;

    insert into public.quality_checks (
      product_submission_id, reviewer_id, result, findings, reviewed_at
    ) values (
      p_submission_id, auth.uid(), 'approved', v_reason, now()
    );

    v_product_slug := lower(regexp_replace(
      coalesce(nullif(btrim(v_submission.title), ''), 'produit'),
      '[^a-zA-Z0-9]+',
      '-',
      'g'
    ));
    v_product_slug := trim(both '-' from v_product_slug);
    if v_product_slug = '' then
      v_product_slug := 'produit';
    end if;
    v_product_slug := left(v_product_slug, 80) || '-' ||
      substr(replace(p_submission_id::text, '-', ''), 1, 8);

    insert into public.products (
      category_id, name, slug, short_description, description, product_type,
      origin, price_mga, currency, stock_quantity, status, seller_profile_id,
      published_at
    ) values (
      v_submission.category_id, v_submission.title, v_product_slug,
      v_submission.short_description, v_submission.description,
      v_submission.product_type, v_submission.origin, v_submission.price_mga,
      'MGA', v_submission.stock_quantity, 'published',
      v_submission.seller_profile_id, now()
    )
    returning id into v_product_id;

    for v_image in
      select *
      from public.product_submission_images
      where submission_id = p_submission_id
      order by is_cover desc, sort_order asc, created_at asc
    loop
      insert into public.product_images (product_id, url, alt_text, sort_order, is_cover)
      values (
        v_product_id, v_image.url, v_image.alt_text, v_image.sort_order, v_image.is_cover
      )
      returning id into v_image_id;

      if v_cover_id is null then
        v_cover_id := v_image_id;
      end if;
    end loop;

    if v_cover_id is not null then
      update public.products
        set cover_image_url = '/media/' || v_cover_id::text
        where id = v_product_id;
    end if;

    update public.product_submissions
      set status = 'published',
          product_id = v_product_id,
          updated_at = now()
      where id = p_submission_id;

    insert into public.audit_events (actor_id, entity_type, entity_id, action, metadata)
    values (
      auth.uid(),
      'product_submission',
      p_submission_id,
      'product_submission_approved',
      jsonb_build_object('product_id', v_product_id, 'seller_profile_id', v_submission.seller_profile_id)
    );

    return jsonb_build_object(
      'submission_id', p_submission_id,
      'status', 'published',
      'product_id', v_product_id,
      'product_slug', v_product_slug
    );
  end if;

  insert into public.quality_checks (
    product_submission_id, reviewer_id, result, findings, reviewed_at
  ) values (
    p_submission_id,
    auth.uid(),
    case when v_decision = 'rejected' then 'rejected' else 'needs_correction' end,
    v_reason,
    now()
  );

  update public.product_submissions
    set status = case when v_decision = 'rejected' then 'rejected' else 'needs_changes' end,
        updated_at = now()
    where id = p_submission_id;

  insert into public.audit_events (actor_id, entity_type, entity_id, action, reason, metadata)
  values (
    auth.uid(),
    'product_submission',
    p_submission_id,
    'product_submission_reviewed',
    v_reason,
    jsonb_build_object('decision', v_decision)
  );

  return jsonb_build_object(
    'submission_id', p_submission_id,
    'status', v_decision,
    'product_id', null
  );
end;
$$;

revoke all on function public.admin_review_product_submission(uuid, text, text) from public, anon;
grant execute on function public.admin_review_product_submission(uuid, text, text) to authenticated;

-- Replace the order RPC so each line records the product and seller. The
-- commercial authority remains the database product row, not browser data.
create or replace function public.create_authenticated_order(
  p_customer_name text,
  p_customer_phone text,
  p_delivery_address text,
  p_pilot_zone text,
  p_items jsonb,
  p_idempotency_key uuid
)
returns table(order_id uuid, order_reference text, total_mga bigint)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_order_id uuid;
  v_reference text;
  v_existing_total bigint;
  v_total numeric := 0;
  v_line_total numeric;
  v_item record;
  v_product public.products%rowtype;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  if p_idempotency_key is null then
    raise exception 'Idempotency key is required' using errcode = '22023';
  end if;

  if p_customer_name is null or char_length(btrim(p_customer_name)) not between 2 and 120
     or p_customer_phone is null or char_length(btrim(p_customer_phone)) not between 6 and 30
     or p_delivery_address is null or char_length(btrim(p_delivery_address)) not between 5 and 500
     or p_pilot_zone is distinct from 'Antananarivo' then
    raise exception 'Invalid customer or delivery details' using errcode = '22023';
  end if;

  if p_items is null or jsonb_typeof(p_items) is distinct from 'array' then
    raise exception 'Cart must be a JSON array' using errcode = '22023';
  end if;
  if jsonb_array_length(p_items) < 1 or jsonb_array_length(p_items) > 50 then
    raise exception 'Cart must contain between 1 and 50 lines' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_user_id::text || ':' || p_idempotency_key::text, 0));

  select o.id, o.reference, o.total_mga
    into v_order_id, v_reference, v_existing_total
  from public.orders o
  where o.user_id = v_user_id
    and o.idempotency_key = p_idempotency_key;

  if found then
    return query select v_order_id, v_reference, v_existing_total;
    return;
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_items) as x(value)
    where jsonb_typeof(x.value) is distinct from 'object'
       or coalesce(x.value->>'product_id', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
       or coalesce(x.value->>'quantity', '') !~ '^[0-9]{1,2}$'
       or case
            when coalesce(x.value->>'quantity', '') ~ '^[0-9]{1,2}$'
            then (x.value->>'quantity')::integer not between 1 and 99
            else true
          end
  ) then
    raise exception 'Invalid cart item' using errcode = '22023';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_items) as x(value)
    group by (x.value->>'product_id')::uuid
    having sum((x.value->>'quantity')::integer) > 99
  ) then
    raise exception 'Combined quantity per product cannot exceed 99' using errcode = '22023';
  end if;

  v_order_id := gen_random_uuid();
  v_reference := 'OPTA-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 16));

  insert into public.orders (
    id, user_id, idempotency_key, reference, customer_name,
    customer_phone, delivery_address, pilot_zone, total_mga,
    currency, payment_method, status
  ) values (
    v_order_id, v_user_id, p_idempotency_key, v_reference,
    btrim(p_customer_name), btrim(p_customer_phone),
    btrim(p_delivery_address), p_pilot_zone, 0,
    'MGA', 'cash_on_delivery', 'confirmed'
  );

  for v_item in
    select (x.value->>'product_id')::uuid as product_id,
           sum((x.value->>'quantity')::integer)::integer as quantity
    from jsonb_array_elements(p_items) as x(value)
    group by (x.value->>'product_id')::uuid
    order by (x.value->>'product_id')::uuid
  loop
    select p.*
      into v_product
    from public.products p
    where p.id = v_item.product_id
      and p.status = 'published'
    for update;

    if not found then
      raise exception 'A selected product is unavailable' using errcode = 'P0001';
    end if;

    if v_product.price_mga is null or v_product.price_mga < 0 then
      raise exception 'A selected product has no valid price' using errcode = 'P0001';
    end if;

    if v_product.stock_quantity < v_item.quantity then
      raise exception 'Insufficient stock for a selected product' using errcode = 'P0001';
    end if;

    v_line_total := v_product.price_mga::numeric * v_item.quantity;
    v_total := v_total + v_line_total;
    if v_total > 9007199254740991 then
      raise exception 'Order total exceeds supported limit' using errcode = '22003';
    end if;

    update public.products
      set stock_quantity = stock_quantity - v_item.quantity,
          updated_at = now()
    where id = v_product.id;

    insert into public.order_items (
      order_id, product_id, seller_profile_id, product_submission_id,
      title_snapshot, unit_price_mga, quantity, origin_snapshot
    ) values (
      v_order_id, v_product.id, v_product.seller_profile_id, null,
      v_product.name, v_product.price_mga, v_item.quantity, v_product.origin
    );
  end loop;

  update public.orders
    set total_mga = v_total::bigint,
        updated_at = now()
  where id = v_order_id;

  insert into public.audit_events (actor_id, entity_type, entity_id, action, metadata)
  values (
    v_user_id, 'order', v_order_id, 'order_created',
    jsonb_build_object('line_count', jsonb_array_length(p_items), 'total_mga', v_total::bigint)
  );

  return query select v_order_id, v_reference, v_total::bigint;
end;
$$;

revoke all on function public.create_authenticated_order(text, text, text, text, jsonb, uuid)
  from public, anon;
grant execute on function public.create_authenticated_order(text, text, text, text, jsonb, uuid)
  to authenticated;
