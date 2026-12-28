-- OPTA admin back-office.
-- Adds trusted user profiles, admin-only RLS, and audited server-side RPCs.
-- No service-role key is required for these operations.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text,
  role text not null default 'customer'
    check (role in ('customer', 'seller', 'courier', 'admin')),
  seller_profile_id uuid references public.seller_profiles(id) on delete set null,
  courier_application_id uuid references public.courier_applications(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists profiles_role_idx on public.profiles(role);
create unique index if not exists profiles_seller_profile_idx
  on public.profiles(seller_profile_id) where seller_profile_id is not null;
create unique index if not exists profiles_courier_application_idx
  on public.profiles(courier_application_id) where courier_application_id is not null;

create or replace function public.profiles_touch_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists profiles_touch_updated_at on public.profiles;
create trigger profiles_touch_updated_at
before update on public.profiles
for each row execute function public.profiles_touch_updated_at();

-- Keep a lightweight profile for every Auth user. No auth secrets are copied.
create or replace function public.handle_auth_user_profile()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := 'customer';
begin
  if new.raw_app_meta_data->>'role' in ('customer', 'seller', 'courier', 'admin') then
    v_role := new.raw_app_meta_data->>'role';
  end if;

  insert into public.profiles (id, email, display_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'display_name', new.raw_user_meta_data->>'name'),
    v_role
  )
  on conflict (id) do update
    set email = excluded.email,
        display_name = coalesce(excluded.display_name, public.profiles.display_name),
        updated_at = now();

  return new;
end;
$$;

-- Bootstrap note: the first administrator must already have
-- raw_app_meta_data.role = 'admin' before this migration, or be promoted by a
-- trusted SQL operator afterwards. The public UI cannot bootstrap itself.
insert into public.profiles (id, email, display_name, role)
select
  u.id,
  u.email,
  coalesce(u.raw_user_meta_data->>'display_name', u.raw_user_meta_data->>'name'),
  case
    when u.raw_app_meta_data->>'role' in ('customer', 'seller', 'courier', 'admin')
      then u.raw_app_meta_data->>'role'
    else 'customer'
  end
from auth.users u
on conflict (id) do nothing;

drop trigger if exists opta_profile_on_auth_user_created on auth.users;
create trigger opta_profile_on_auth_user_created
after insert on auth.users
for each row execute function public.handle_auth_user_profile();

-- Trigger functions are not callable as ordinary RPCs; keep their default
-- execute privilege so Auth can fire the auth.users trigger.

-- Permission checks are server-side and use the trusted profile, never a
-- user-editable metadata field or a browser-supplied role.
create or replace function public.has_admin_permission(p_permission text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.role = 'admin'
      and p_permission in (
        'dashboard.read',
        'products.read',
        'products.write',
        'orders.read',
        'users.read',
        'users.write',
        'sellers.read',
        'sellers.write',
        'couriers.read',
        'couriers.write',
        'categories.read',
        'categories.write',
        'audit.read'
      )
  );
$$;

revoke all on function public.has_admin_permission(text) from public, anon;
grant execute on function public.has_admin_permission(text) to authenticated;

alter table public.profiles enable row level security;
revoke all on table public.profiles from public, anon, authenticated;
grant select (id, email, display_name, role, seller_profile_id, courier_application_id, created_at, updated_at)
  on public.profiles to authenticated;

create policy "Users can read their own profile"
  on public.profiles for select to authenticated
  using ((select auth.uid()) = id);

create policy "Admins can read every profile"
  on public.profiles for select to authenticated
  using (public.has_admin_permission('users.read'));

-- Admin read access to operational data. Writes remain closed and go through
-- the audited SECURITY DEFINER RPCs below.
grant select on table
  public.seller_applications,
  public.courier_applications,
  public.seller_profiles,
  public.product_submissions,
  public.quality_checks,
  public.orders,
  public.order_items,
  public.refunds,
  public.delivery_missions,
  public.audit_events
  to authenticated;

create policy "Admins can read seller applications"
  on public.seller_applications for select to authenticated
  using (public.has_admin_permission('sellers.read'));
create policy "Admins can read courier applications"
  on public.courier_applications for select to authenticated
  using (public.has_admin_permission('couriers.read'));
create policy "Admins can read seller profiles"
  on public.seller_profiles for select to authenticated
  using (public.has_admin_permission('sellers.read'));
create policy "Admins can read product submissions"
  on public.product_submissions for select to authenticated
  using (public.has_admin_permission('products.read'));
create policy "Admins can read quality checks"
  on public.quality_checks for select to authenticated
  using (public.has_admin_permission('products.read'));
create policy "Admins can read orders"
  on public.orders for select to authenticated
  using (public.has_admin_permission('orders.read'));
create policy "Admins can read order items"
  on public.order_items for select to authenticated
  using (public.has_admin_permission('orders.read'));
create policy "Admins can read refunds"
  on public.refunds for select to authenticated
  using (public.has_admin_permission('orders.read'));
create policy "Admins can read delivery missions"
  on public.delivery_missions for select to authenticated
  using (public.has_admin_permission('couriers.read'));
create policy "Admins can read audit events"
  on public.audit_events for select to authenticated
  using (public.has_admin_permission('audit.read'));

create policy "Admins can read every category"
  on public.categories for select to authenticated
  using (public.has_admin_permission('categories.read'));

create or replace function public.admin_log_event(
  p_entity_type text,
  p_entity_id uuid,
  p_action text,
  p_reason text default null,
  p_metadata jsonb default '{}'::jsonb
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.audit_events (actor_id, entity_type, entity_id, action, reason, metadata)
  values (
    auth.uid(),
    p_entity_type,
    p_entity_id,
    p_action,
    nullif(btrim(coalesce(p_reason, '')), ''),
    coalesce(p_metadata, '{}'::jsonb)
  );
$$;

revoke all on function public.admin_log_event(text, uuid, text, text, jsonb)
  from public, anon, authenticated;

create or replace function public.admin_dashboard_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_stats jsonb;
begin
  if not public.has_admin_permission('dashboard.read') then
    raise exception 'Admin permission required' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'products_total', (select count(*) from public.products),
    'products_published', (select count(*) from public.products where status = 'published'),
    'categories_total', (select count(*) from public.categories),
    'categories_active', (select count(*) from public.categories where is_active),
    'orders_total', (select count(*) from public.orders),
    'orders_open', (select count(*) from public.orders
      where status in ('confirmed', 'quality_control', 'prepared', 'assigned', 'out_for_delivery', 'disputed')),
    'orders_delivered', (select count(*) from public.orders where status = 'delivered'),
    'users_total', (select count(*) from public.profiles),
    'seller_applications_pending', (select count(*) from public.seller_applications
      where status in ('received', 'under_review', 'needs_information')),
    'courier_applications_pending', (select count(*) from public.courier_applications
      where status in ('received', 'under_review', 'needs_information')),
    'product_submissions_pending', (select count(*) from public.product_submissions
      where status in ('submitted', 'quality_review', 'needs_changes')),
    'quality_checks_pending', (select count(*) from public.quality_checks where result = 'pending'),
    'delivery_missions_open', (select count(*) from public.delivery_missions
      where status in ('unassigned', 'assigned', 'accepted', 'picked_up', 'in_transit')),
    'audit_events_total', (select count(*) from public.audit_events),
    'cod_collected_mga', coalesce((
      select sum(cod_collected_mga) from public.delivery_missions
      where cod_collected_mga is not null
    ), 0)::bigint
  ) into v_stats;

  return v_stats;
end;
$$;

create or replace function public.admin_list_products(
  p_search text default null,
  p_status text default null
)
returns setof public.products
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_search text := nullif(btrim(coalesce(p_search, '')), '');
  v_status text := nullif(btrim(coalesce(p_status, '')), '');
begin
  if not public.has_admin_permission('products.read') then
    raise exception 'Admin permission required' using errcode = '42501';
  end if;

  return query
    select p.*
    from public.products p
    where (
      v_search is null
      or p.name ilike '%' || v_search || '%'
      or p.slug ilike '%' || v_search || '%'
    )
    and (v_status is null or p.status = v_status)
    order by p.updated_at desc nulls last, p.name asc
    limit 500;
end;
$$;

create or replace function public.admin_set_product_status(
  p_product_id uuid,
  p_status text,
  p_reason text default null
)
returns public.products
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old public.products;
  v_new public.products;
  v_status text := btrim(coalesce(p_status, ''));
begin
  if not public.has_admin_permission('products.write') then
    raise exception 'Admin permission required' using errcode = '42501';
  end if;
  if p_product_id is null then
    raise exception 'Product identifier is required' using errcode = '22023';
  end if;
  if v_status not in ('draft', 'in_review', 'needs_changes', 'approved', 'published', 'suspended', 'archived') then
    raise exception 'Invalid product status' using errcode = '22023';
  end if;

  select * into v_old from public.products where id = p_product_id for update;
  if not found then
    raise exception 'Product not found' using errcode = 'P0002';
  end if;
  if v_status = 'published' and v_old.price_mga is null then
    raise exception 'A published product must have a price' using errcode = '22023';
  end if;

  update public.products
    set status = v_status,
        updated_at = now(),
        published_at = case
          when v_status = 'published' then coalesce(published_at, now())
          else published_at
        end
    where id = p_product_id
    returning * into v_new;

  perform public.admin_log_event(
    'product',
    v_new.id,
    'product_status_changed',
    p_reason,
    jsonb_build_object('from', v_old.status, 'to', v_new.status)
  );
  return v_new;
end;
$$;

create or replace function public.admin_upsert_category(
  p_id uuid default null,
  p_name text default '',
  p_slug text default '',
  p_description text default null,
  p_sort_order integer default 0,
  p_is_active boolean default true
)
returns public.categories
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := btrim(coalesce(p_name, ''));
  v_slug text := lower(btrim(coalesce(p_slug, '')));
  v_description text := nullif(btrim(coalesce(p_description, '')), '');
  v_old public.categories;
  v_new public.categories;
begin
  if not public.has_admin_permission('categories.write') then
    raise exception 'Admin permission required' using errcode = '42501';
  end if;
  if char_length(v_name) < 2 or char_length(v_name) > 120 then
    raise exception 'Category name must be between 2 and 120 characters' using errcode = '22023';
  end if;
  if v_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or char_length(v_slug) > 120 then
    raise exception 'Category slug is invalid' using errcode = '22023';
  end if;
  if char_length(coalesce(v_description, '')) > 1000 then
    raise exception 'Category description is too long' using errcode = '22023';
  end if;

  if p_id is null then
    insert into public.categories (name, slug, description, sort_order, is_active)
    values (v_name, v_slug, v_description, coalesce(p_sort_order, 0), coalesce(p_is_active, true))
    returning * into v_new;

    perform public.admin_log_event(
      'category',
      v_new.id,
      'category_created',
      null,
      jsonb_build_object('name', v_new.name, 'slug', v_new.slug)
    );
  else
    select * into v_old from public.categories where id = p_id for update;
    if not found then
      raise exception 'Category not found' using errcode = 'P0002';
    end if;

    update public.categories
      set name = v_name,
          slug = v_slug,
          description = v_description,
          sort_order = coalesce(p_sort_order, 0),
          is_active = coalesce(p_is_active, true),
          updated_at = now()
      where id = p_id
      returning * into v_new;

    perform public.admin_log_event(
      'category',
      v_new.id,
      'category_updated',
      null,
      jsonb_build_object('from', v_old.name, 'to', v_new.name)
    );
  end if;

  return v_new;
end;
$$;

create or replace function public.admin_update_user_profile(
  p_user_id uuid,
  p_role text,
  p_seller_profile_id uuid default null,
  p_courier_application_id uuid default null
)
returns public.profiles
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role text := btrim(coalesce(p_role, ''));
  v_seller_profile_id uuid := p_seller_profile_id;
  v_courier_application_id uuid := p_courier_application_id;
  v_old public.profiles;
  v_new public.profiles;
begin
  if not public.has_admin_permission('users.write') then
    raise exception 'Admin permission required' using errcode = '42501';
  end if;
  if p_user_id is null then
    raise exception 'User identifier is required' using errcode = '22023';
  end if;
  if v_role not in ('customer', 'seller', 'courier', 'admin') then
    raise exception 'Invalid user role' using errcode = '22023';
  end if;

  select * into v_old from public.profiles where id = p_user_id for update;
  if not found then
    raise exception 'User profile not found' using errcode = 'P0002';
  end if;
  if p_user_id = auth.uid() and v_role <> 'admin' then
    raise exception 'You cannot remove your own admin role' using errcode = '42501';
  end if;

  if v_role = 'seller' then
    if v_seller_profile_id is null then
      raise exception 'An active seller profile is required' using errcode = '22023';
    end if;
    if not exists (
      select 1 from public.seller_profiles
      where id = v_seller_profile_id and status = 'active'
    ) then
      raise exception 'Seller profile must be active' using errcode = '22023';
    end if;
  else
    v_seller_profile_id := null;
  end if;

  if v_role = 'courier' then
    if v_courier_application_id is null then
      raise exception 'An approved courier application is required' using errcode = '22023';
    end if;
    if not exists (
      select 1 from public.courier_applications
      where id = v_courier_application_id and status = 'approved'
    ) then
      raise exception 'Courier application must be approved' using errcode = '22023';
    end if;
  else
    v_courier_application_id := null;
  end if;

  update public.profiles
    set role = v_role,
        seller_profile_id = v_seller_profile_id,
        courier_application_id = v_courier_application_id,
        updated_at = now()
    where id = p_user_id
    returning * into v_new;

  perform public.admin_log_event(
    'user',
    v_new.id,
    'user_role_updated',
    null,
    jsonb_build_object(
      'from', v_old.role,
      'to', v_new.role,
      'seller_profile_id', v_new.seller_profile_id,
      'courier_application_id', v_new.courier_application_id
    )
  );
  return v_new;
end;
$$;

create or replace function public.admin_update_partner_application(
  p_kind text,
  p_application_id uuid,
  p_status text,
  p_reason text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_kind text := lower(btrim(coalesce(p_kind, '')));
  v_status text := lower(btrim(coalesce(p_status, '')));
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_old_status text;
  v_name text;
  v_entity_type text;
begin
  if v_kind = 'seller' then
    if not public.has_admin_permission('sellers.write') then
      raise exception 'Admin permission required' using errcode = '42501';
    end if;
  elsif v_kind = 'courier' then
    if not public.has_admin_permission('couriers.write') then
      raise exception 'Admin permission required' using errcode = '42501';
    end if;
  else
    raise exception 'Invalid application kind' using errcode = '22023';
  end if;

  if v_status not in ('received', 'under_review', 'needs_information', 'approved', 'rejected', 'withdrawn') then
    raise exception 'Invalid application status' using errcode = '22023';
  end if;
  if v_reason is null and v_status in ('rejected', 'needs_information') then
    raise exception 'A reason is required for this decision' using errcode = '22023';
  end if;

  if v_kind = 'seller' then
    select status, business_name
      into v_old_status, v_name
      from public.seller_applications
      where id = p_application_id
      for update;
    if not found then
      raise exception 'Seller application not found' using errcode = 'P0002';
    end if;
    if v_old_status in ('approved', 'rejected', 'withdrawn') and v_old_status <> v_status then
      raise exception 'A terminal application cannot be reopened' using errcode = '22023';
    end if;

    update public.seller_applications
      set status = v_status, updated_at = now()
      where id = p_application_id;

    if v_status = 'approved' then
      insert into public.seller_profiles (application_id, display_name, status)
      values (p_application_id, v_name, 'active')
      on conflict (application_id) do update
        set display_name = excluded.display_name,
            status = 'active',
            updated_at = now();
    end if;
    v_entity_type := 'seller_application';
  else
    select status, full_name
      into v_old_status, v_name
      from public.courier_applications
      where id = p_application_id
      for update;
    if not found then
      raise exception 'Courier application not found' using errcode = 'P0002';
    end if;
    if v_old_status in ('approved', 'rejected', 'withdrawn') and v_old_status <> v_status then
      raise exception 'A terminal application cannot be reopened' using errcode = '22023';
    end if;

    update public.courier_applications
      set status = v_status, updated_at = now()
      where id = p_application_id;
    v_entity_type := 'courier_application';
  end if;

  perform public.admin_log_event(
    v_entity_type,
    p_application_id,
    'partner_application_status_changed',
    v_reason,
    jsonb_build_object('from', v_old_status, 'to', v_status, 'name', v_name)
  );

  return jsonb_build_object('id', p_application_id, 'kind', v_kind, 'status', v_status);
end;
$$;

revoke all on function public.admin_dashboard_stats() from public, anon;
revoke all on function public.admin_list_products(text, text) from public, anon;
revoke all on function public.admin_set_product_status(uuid, text, text) from public, anon;
revoke all on function public.admin_upsert_category(uuid, text, text, text, integer, boolean) from public, anon;
revoke all on function public.admin_update_user_profile(uuid, text, uuid, uuid) from public, anon;
revoke all on function public.admin_update_partner_application(text, uuid, text, text) from public, anon;

grant execute on function public.admin_dashboard_stats() to authenticated;
grant execute on function public.admin_list_products(text, text) to authenticated;
grant execute on function public.admin_set_product_status(uuid, text, text) to authenticated;
grant execute on function public.admin_upsert_category(uuid, text, text, text, integer, boolean) to authenticated;
grant execute on function public.admin_update_user_profile(uuid, text, uuid, uuid) to authenticated;
grant execute on function public.admin_update_partner_application(text, uuid, text, text) to authenticated;
