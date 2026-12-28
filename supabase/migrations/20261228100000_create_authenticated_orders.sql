-- Authenticated, server-authoritative COD order creation.
-- This function is intentionally not wired to the storefront until the
-- refresh-aware session lifecycle, rate limiting and end-to-end tests exist.
alter table public.orders
  add column if not exists user_id uuid references auth.users(id) on delete restrict,
  add column if not exists idempotency_key uuid;

create unique index if not exists orders_user_idempotency_key_idx
  on public.orders(user_id, idempotency_key)
  where user_id is not null and idempotency_key is not null;

create index if not exists orders_user_created_idx
  on public.orders(user_id, created_at desc)
  where user_id is not null;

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
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_order_id uuid;
  v_reference text;
  v_existing_total bigint;
  v_total bigint := 0;
  v_item record;
  v_product public.products%rowtype;
  v_line_total bigint;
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
     or p_pilot_zone is null or p_pilot_zone <> 'Antananarivo' then
    raise exception 'Invalid customer or delivery details' using errcode = '22023';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array'
     or jsonb_array_length(p_items) < 1
     or jsonb_array_length(p_items) > 50 then
    raise exception 'Cart must contain between 1 and 50 lines' using errcode = '22023';
  end if;

  -- Idempotent retry: a repeated key for the same account returns the first order.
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
    where jsonb_typeof(x.value) <> 'object'
       or coalesce(x.value->>'product_id', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
       or coalesce(x.value->>'quantity', '') !~ '^[0-9]{1,2}$'
       or case when coalesce(x.value->>'quantity', '') ~ '^[0-9]{1,2}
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
  v_reference := 'OPTA-' || upper(substr(encode(gen_random_bytes(8), 'hex'), 1, 12));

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

  -- Aggregate duplicate product IDs and lock rows in deterministic order to
  -- reduce deadlocks when concurrent customers buy overlapping products.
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

    v_line_total := v_product.price_mga * v_item.quantity;
    if v_line_total > 9007199254740991 - v_total then
      raise exception 'Order total exceeds supported limit' using errcode = '22003';
    end if;
    v_total := v_total + v_line_total;

    update public.products
      set stock_quantity = stock_quantity - v_item.quantity,
          updated_at = now()
    where id = v_product.id;

    insert into public.order_items (
      order_id, product_submission_id, title_snapshot,
      unit_price_mga, quantity, origin_snapshot
    ) values (
      v_order_id, null, v_product.name,
      v_product.price_mga, v_item.quantity, v_product.origin
    );
  end loop;

  update public.orders
    set total_mga = v_total,
        updated_at = now()
  where id = v_order_id;

  insert into public.audit_events (actor_id, entity_type, entity_id, action, metadata)
  values (v_user_id, 'order', v_order_id, 'order_created',
          jsonb_build_object('item_count', jsonb_array_length(p_items), 'total_mga', v_total));

  return query select v_order_id, v_reference, v_total;
end;
$$;

revoke all on function public.create_authenticated_order(text, text, text, text, jsonb, uuid)
  from public, anon;
grant execute on function public.create_authenticated_order(text, text, text, text, jsonb, uuid)
  to authenticated;

comment on function public.create_authenticated_order(text, text, text, text, jsonb, uuid) is
  'Authenticated COD order creation. Prices and stock are read and locked from products; browser totals are never trusted. Idempotent per user. Do not expose until rate limiting, refresh-aware auth and E2E validation are complete.';

               then (x.value->>'quantity')::integer not between 1 and 99
               else true end
  ) then
    raise exception 'Invalid cart item' using errcode = '22023';
  end if;

  v_order_id := gen_random_uuid();
  v_reference := 'OPTA-' || upper(substr(encode(gen_random_bytes(8), 'hex'), 1, 12));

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

  -- Aggregate duplicate product IDs and lock rows in deterministic order to
  -- reduce deadlocks when concurrent customers buy overlapping products.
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

    v_line_total := v_product.price_mga * v_item.quantity;
    if v_line_total > 9007199254740991 - v_total then
      raise exception 'Order total exceeds supported limit' using errcode = '22003';
    end if;
    v_total := v_total + v_line_total;

    update public.products
      set stock_quantity = stock_quantity - v_item.quantity,
          updated_at = now()
    where id = v_product.id;

    insert into public.order_items (
      order_id, product_submission_id, title_snapshot,
      unit_price_mga, quantity, origin_snapshot
    ) values (
      v_order_id, null, v_product.name,
      v_product.price_mga, v_item.quantity, v_product.origin
    );
  end loop;

  update public.orders
    set total_mga = v_total,
        updated_at = now()
  where id = v_order_id;

  return query select v_order_id, v_reference, v_total;
end;
$$;

revoke all on function public.create_authenticated_order(text, text, text, text, jsonb, uuid)
  from public, anon;
grant execute on function public.create_authenticated_order(text, text, text, text, jsonb, uuid)
  to authenticated;

comment on function public.create_authenticated_order(text, text, text, text, jsonb, uuid) is
  'Authenticated COD order creation. Prices and stock are read and locked from products; browser totals are never trusted. Idempotent per user. Do not expose until rate limiting, refresh-aware auth and E2E validation are complete.';
