-- Delivery operations: linked courier accounts, own missions, controlled
-- order transitions and a persisted order status history. Courier and admin
-- writes go through SECURITY DEFINER RPCs; direct table writes stay closed.

-- Link courier applications to the authenticated account that submitted them.
alter table public.courier_applications
  add column if not exists applicant_user_id uuid references auth.users(id) on delete set null;

create index if not exists courier_applications_applicant_idx
  on public.courier_applications(applicant_user_id, created_at desc)
  where applicant_user_id is not null;

grant insert (applicant_user_id) on public.courier_applications to authenticated;

drop policy if exists "Public can submit courier applications" on public.courier_applications;
create policy "Anon can submit courier applications"
  on public.courier_applications for insert to anon
  with check (
    applicant_user_id is null
    and pilot_zone = 'Antananarivo'
    and consent_given = true
    and consent_at is not null
  );
create policy "Authenticated can submit their courier application"
  on public.courier_applications for insert to authenticated
  with check (
    applicant_user_id = (select auth.uid())
    and pilot_zone = 'Antananarivo'
    and consent_given = true
    and consent_at is not null
  );
create policy "Users can read their courier application"
  on public.courier_applications for select to authenticated
  using (applicant_user_id = (select auth.uid()));

-- Approval of a linked courier application activates the courier account.
-- Administrators are never demoted.
create or replace function public.courier_applications_link_applicant()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status <> 'approved' or new.applicant_user_id is null then
    return new;
  end if;

  insert into public.profiles (id, email, role, courier_application_id)
  select u.id, u.email, 'courier', new.id
  from auth.users u
  where u.id = new.applicant_user_id
  on conflict (id) do update
    set role = case when public.profiles.role = 'admin' then 'admin' else 'courier' end,
        courier_application_id = case
          when public.profiles.role = 'admin' then public.profiles.courier_application_id
          else new.id
        end,
        updated_at = now();

  return new;
end;
$$;

drop trigger if exists courier_applications_link_applicant on public.courier_applications;
create trigger courier_applications_link_applicant
after insert or update of status, applicant_user_id on public.courier_applications
for each row execute function public.courier_applications_link_applicant();

create or replace function public.current_courier_application_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.courier_application_id
  from public.profiles p
  join public.courier_applications ca on ca.id = p.courier_application_id
  where p.id = auth.uid()
    and p.role = 'courier'
    and ca.status = 'approved';
$$;

revoke all on function public.current_courier_application_id() from public, anon;
grant execute on function public.current_courier_application_id() to authenticated;

create policy "Couriers can read their own missions"
  on public.delivery_missions for select to authenticated
  using (courier_application_id = public.current_courier_application_id());

-- Admin permission list extended with order workflow mutations.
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
        'orders.write',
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

-- Persisted history of every order status transition. A trigger records the
-- initial status and each subsequent change, including those driven by the
-- courier. The two RPCs below provide the source and reason through GUCs.
create table if not exists public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  from_status text,
  to_status text not null,
  changed_by uuid,
  source text not null default 'system'
    check (source in ('customer', 'admin', 'courier', 'system')),
  reason text,
  created_at timestamptz not null default now()
);

create index if not exists order_status_history_order_idx
  on public.order_status_history(order_id, created_at, id);

alter table public.order_status_history enable row level security;
revoke all on table public.order_status_history from public, anon, authenticated;
grant select on table public.order_status_history to authenticated;

create policy "Admins can read order status history"
  on public.order_status_history for select to authenticated
  using (public.has_admin_permission('orders.read'));

create or replace function public.orders_record_status_history()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_source text := nullif(current_setting('app.order_transition_source', true), '');
  v_reason text := nullif(btrim(coalesce(current_setting('app.order_transition_reason', true), '')), '');
begin
  if v_source is null or v_source not in ('customer', 'admin', 'courier', 'system') then
    v_source := case
      when tg_op = 'INSERT' and auth.uid() is not null then 'customer'
      else 'system'
    end;
  end if;

  if tg_op = 'INSERT' then
    insert into public.order_status_history (
      order_id, from_status, to_status, changed_by, source, reason
    ) values (
      new.id, null, new.status, auth.uid(), v_source, v_reason
    );
  elsif old.status is distinct from new.status then
    insert into public.order_status_history (
      order_id, from_status, to_status, changed_by, source, reason
    ) values (
      new.id, old.status, new.status, auth.uid(), v_source, v_reason
    );
  end if;

  return new;
end;
$$;

drop trigger if exists orders_record_status_history on public.orders;
create trigger orders_record_status_history
after insert or update of status on public.orders
for each row execute function public.orders_record_status_history();

-- Admin order workflow. The accepted values map to the eight displayed
-- statuses: draft (En attente), confirmed, prepared, assigned (Prête à
-- expédier), out_for_delivery (En livraison), delivered, cancelled, refunded.
create or replace function public.admin_transition_order_status(
  p_order_id uuid,
  p_status text,
  p_reason text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_target text := lower(btrim(coalesce(p_status, '')));
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_order public.orders%rowtype;
  v_mission public.delivery_missions%rowtype;
  v_allowed boolean := false;
begin
  if not public.has_admin_permission('orders.write') then
    raise exception 'Admin permission required' using errcode = '42501';
  end if;

  if v_target not in (
    'draft', 'confirmed', 'prepared', 'assigned',
    'out_for_delivery', 'delivered', 'cancelled', 'refunded'
  ) then
    raise exception 'Invalid order status' using errcode = '22023';
  end if;

  select * into v_order
  from public.orders
  where id = p_order_id
  for update;

  if not found then
    raise exception 'Order not found' using errcode = 'P0002';
  end if;

  v_allowed := case
    when v_order.status = 'draft' and v_target in ('confirmed', 'cancelled') then true
    when v_order.status = 'confirmed' and v_target in ('prepared', 'cancelled') then true
    when v_order.status = 'quality_control' and v_target in ('prepared', 'cancelled') then true
    when v_order.status = 'prepared' and v_target in ('assigned', 'cancelled') then true
    when v_order.status = 'assigned' and v_target in ('out_for_delivery', 'cancelled') then true
    when v_order.status = 'out_for_delivery' and v_target in ('delivered', 'cancelled') then true
    when v_order.status = 'delivered' and v_target = 'refunded' then true
    when v_order.status = 'payment_received' and v_target = 'refunded' then true
    else false
  end;

  if not v_allowed then
    raise exception 'Invalid order status transition' using errcode = '22023';
  end if;

  if v_target in ('cancelled', 'refunded') and v_reason is null then
    raise exception 'A reason is required for this transition' using errcode = '22023';
  end if;

  if v_target in ('out_for_delivery', 'delivered') then
    select * into v_mission
    from public.delivery_missions
    where order_id = p_order_id
    for update;

    if not found then
      raise exception 'A delivery mission is required' using errcode = '22023';
    end if;

    if v_target = 'out_for_delivery' then
      if v_mission.status not in ('assigned', 'accepted', 'picked_up', 'in_transit') then
        raise exception 'Delivery mission is not active' using errcode = '22023';
      end if;
      update public.delivery_missions
        set status = 'in_transit',
            completed_at = null,
            updated_at = now()
        where id = v_mission.id;
    else
      if v_mission.status not in ('in_transit', 'delivered') then
        raise exception 'Delivery mission must be in transit' using errcode = '22023';
      end if;
      update public.delivery_missions
        set status = 'delivered',
            completed_at = coalesce(completed_at, now()),
            updated_at = now()
        where id = v_mission.id;
    end if;
  elsif v_target = 'cancelled' then
    select * into v_mission
    from public.delivery_missions
    where order_id = p_order_id
    for update;

    if found and v_mission.status <> 'cancelled' then
      if v_mission.status = 'delivered' then
        raise exception 'A delivered order cannot be cancelled' using errcode = '22023';
      end if;
      update public.delivery_missions
        set status = 'cancelled',
            completed_at = coalesce(completed_at, now()),
            updated_at = now()
        where id = v_mission.id;
    end if;
  end if;

  perform set_config('app.order_transition_source', 'admin', true);
  perform set_config('app.order_transition_reason', coalesce(v_reason, ''), true);
  update public.orders
    set status = v_target,
        updated_at = now()
    where id = p_order_id;

  perform public.admin_log_event(
    'order',
    p_order_id,
    'order_status_changed',
    v_reason,
    jsonb_build_object('from', v_order.status, 'to', v_target)
  );

  return jsonb_build_object(
    'id', p_order_id,
    'from', v_order.status,
    'to', v_target
  );
end;
$$;

-- Admin courier assignment. The order must already be prepared, or be ready
-- for a retry (ready to ship / in delivery with a failed or cancelled mission).
create or replace function public.admin_assign_delivery_mission(
  p_order_id uuid,
  p_courier_application_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders%rowtype;
  v_courier public.courier_applications%rowtype;
  v_mission public.delivery_missions%rowtype;
  v_mission_found boolean := false;
  v_old_mission_status text;
  v_mission_id uuid;
  v_new_order_status text;
begin
  if not public.has_admin_permission('orders.write')
    or not public.has_admin_permission('couriers.write') then
    raise exception 'Admin permission required' using errcode = '42501';
  end if;

  if p_courier_application_id is null then
    raise exception 'Courier application is required' using errcode = '22023';
  end if;

  select * into v_courier
  from public.courier_applications
  where id = p_courier_application_id;

  if not found or v_courier.status <> 'approved' then
    raise exception 'An approved courier application is required' using errcode = '22023';
  end if;

  if v_courier.applicant_user_id is null then
    raise exception 'Courier account is not linked' using errcode = '22023';
  end if;

  if not exists (
    select 1
    from public.profiles p
    where p.id = v_courier.applicant_user_id
      and p.role = 'courier'
      and p.courier_application_id = v_courier.id
  ) then
    raise exception 'Courier account is not active' using errcode = '22023';
  end if;

  select * into v_order
  from public.orders
  where id = p_order_id
  for update;

  if not found then
    raise exception 'Order not found' using errcode = 'P0002';
  end if;

  if v_order.status not in ('prepared', 'assigned', 'out_for_delivery') then
    raise exception 'Order must be prepared before assigning a courier' using errcode = '22023';
  end if;

  select * into v_mission
  from public.delivery_missions
  where order_id = p_order_id
  for update;

  v_mission_found := found;
  v_old_mission_status := null;

  if v_mission_found then
    v_old_mission_status := v_mission.status;
    if v_mission.status = 'delivered' then
      raise exception 'Delivered mission cannot be reassigned' using errcode = '22023';
    end if;

    if v_mission.status in ('assigned', 'accepted', 'picked_up', 'in_transit') then
      if v_mission.courier_application_id is distinct from p_courier_application_id then
        raise exception 'An active mission cannot be reassigned' using errcode = '22023';
      end if;
      v_mission_id := v_mission.id;
    else
      update public.delivery_missions
        set courier_application_id = p_courier_application_id,
            status = 'assigned',
            assigned_at = now(),
            completed_at = null,
            updated_at = now()
        where id = v_mission.id;
      v_mission_id := v_mission.id;
    end if;
  else
    insert into public.delivery_missions (
      order_id, courier_application_id, status, assigned_at
    ) values (
      p_order_id, p_courier_application_id, 'assigned', now()
    )
    returning id into v_mission_id;
  end if;

  v_new_order_status := null;
  if v_order.status = 'prepared' then
    v_new_order_status := 'assigned';
  elsif v_order.status = 'out_for_delivery'
    and (v_old_mission_status is null or v_old_mission_status in ('unassigned', 'failed', 'cancelled')) then
    v_new_order_status := 'assigned';
  end if;

  if v_new_order_status is not null then
    perform set_config('app.order_transition_source', 'admin', true);
    perform set_config('app.order_transition_reason', 'Livreur attribué', true);
    update public.orders
      set status = v_new_order_status,
          updated_at = now()
      where id = p_order_id;
  end if;

  perform public.admin_log_event(
    'delivery_mission',
    v_mission_id,
    'courier_assigned',
    null,
    jsonb_build_object(
      'order_id', p_order_id,
      'courier_application_id', p_courier_application_id,
      'order_status', coalesce(v_new_order_status, v_order.status)
    )
  );

  return jsonb_build_object(
    'mission_id', v_mission_id,
    'order_id', p_order_id,
    'courier_application_id', p_courier_application_id,
    'mission_status', 'assigned',
    'order_status', coalesce(v_new_order_status, v_order.status)
  );
end;
$$;

-- Only the courier's own missions are returned, including the delivery data
-- needed to complete the mission. No other courier or order is exposed.
create or replace function public.courier_list_missions()
returns table (
  mission_id uuid,
  mission_status text,
  order_id uuid,
  order_reference text,
  order_status text,
  customer_name text,
  customer_phone text,
  delivery_address text,
  pilot_zone text,
  total_mga bigint,
  payment_method text,
  cod_collected_mga bigint,
  assigned_at timestamptz,
  completed_at timestamptz,
  mission_created_at timestamptz,
  items jsonb
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    m.id as mission_id,
    m.status as mission_status,
    o.id as order_id,
    o.reference as order_reference,
    o.status as order_status,
    o.customer_name,
    o.customer_phone,
    o.delivery_address,
    o.pilot_zone,
    o.total_mga,
    o.payment_method,
    m.cod_collected_mga,
    m.assigned_at,
    m.completed_at,
    m.created_at as mission_created_at,
    coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'title', oi.title_snapshot,
          'quantity', oi.quantity,
          'unit_price_mga', oi.unit_price_mga
        )
        order by oi.created_at, oi.id
      )
      from public.order_items oi
      where oi.order_id = o.id
    ), '[]'::jsonb) as items
  from public.delivery_missions m
  join public.orders o on o.id = m.order_id
  where m.courier_application_id = public.current_courier_application_id()
  order by
    case when m.status in ('assigned', 'accepted', 'picked_up', 'in_transit') then 0 else 1 end,
    m.created_at desc
  limit 300;
$$;

-- Courier mission workflow. Accepted, picked up and in transit follow the
-- mission lifecycle; in transit and delivered advance the order as well.
create or replace function public.courier_update_mission_status(
  p_mission_id uuid,
  p_status text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_target text := lower(btrim(coalesce(p_status, '')));
  v_courier_id uuid := public.current_courier_application_id();
  v_mission public.delivery_missions%rowtype;
  v_order public.orders%rowtype;
  v_order_target text := null;
begin
  if v_courier_id is null then
    raise exception 'Courier access required' using errcode = '42501';
  end if;

  if v_target not in ('accepted', 'picked_up', 'in_transit', 'delivered', 'failed') then
    raise exception 'Invalid mission status' using errcode = '22023';
  end if;

  select * into v_mission
  from public.delivery_missions
  where id = p_mission_id
  for update;

  if not found or v_mission.courier_application_id is distinct from v_courier_id then
    raise exception 'Mission not found' using errcode = 'P0002';
  end if;

  if not (
    (v_mission.status = 'assigned' and v_target = 'accepted')
    or (v_mission.status = 'accepted' and v_target = 'picked_up')
    or (v_mission.status = 'picked_up' and v_target = 'in_transit')
    or (v_mission.status = 'in_transit' and v_target = 'delivered')
    or (v_mission.status in ('assigned', 'accepted', 'picked_up', 'in_transit') and v_target = 'failed')
  ) then
    raise exception 'Invalid mission status transition' using errcode = '22023';
  end if;

  select * into v_order
  from public.orders
  where id = v_mission.order_id
  for update;

  if not found then
    raise exception 'Order not found' using errcode = 'P0002';
  end if;

  if v_target = 'in_transit' then
    if v_order.status = 'assigned' then
      v_order_target := 'out_for_delivery';
    elsif v_order.status <> 'out_for_delivery' then
      raise exception 'Order is not ready for delivery' using errcode = '22023';
    end if;
  elsif v_target = 'delivered' then
    if v_order.status = 'out_for_delivery' then
      v_order_target := 'delivered';
    elsif v_order.status <> 'delivered' then
      raise exception 'Order is not out for delivery' using errcode = '22023';
    end if;
  end if;

  update public.delivery_missions
    set status = v_target,
        completed_at = case
          when v_target in ('delivered', 'failed') then coalesce(completed_at, now())
          else null
        end,
        updated_at = now()
    where id = v_mission.id;

  if v_order_target is not null then
    perform set_config('app.order_transition_source', 'courier', true);
    perform set_config('app.order_transition_reason', 'Mission ' || v_target, true);
    update public.orders
      set status = v_order_target,
          updated_at = now()
      where id = v_order.id;
  end if;

  perform public.admin_log_event(
    'delivery_mission',
    v_mission.id,
    'mission_status_changed',
    null,
    jsonb_build_object(
      'from', v_mission.status,
      'to', v_target,
      'order_id', v_order.id,
      'order_status', coalesce(v_order_target, v_order.status)
    )
  );

  return jsonb_build_object(
    'id', v_mission.id,
    'status', v_target,
    'order_status', coalesce(v_order_target, v_order.status)
  );
end;
$$;

create or replace function public.courier_update_profile(
  p_full_name text,
  p_phone text,
  p_email text,
  p_transport text,
  p_zones text,
  p_availability text,
  p_experience text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_courier_id uuid := public.current_courier_application_id();
  v_full_name text := btrim(coalesce(p_full_name, ''));
  v_phone text := btrim(coalesce(p_phone, ''));
  v_email text := nullif(btrim(coalesce(p_email, '')), '');
  v_transport text := lower(btrim(coalesce(p_transport, '')));
  v_zones text := btrim(coalesce(p_zones, ''));
  v_availability text := btrim(coalesce(p_availability, ''));
  v_experience text := nullif(btrim(coalesce(p_experience, '')), '');
begin
  if v_courier_id is null then
    raise exception 'Courier access required' using errcode = '42501';
  end if;

  if char_length(v_full_name) < 2 or char_length(v_full_name) > 120
    or char_length(v_phone) < 8 or char_length(v_phone) > 40
    or (v_email is not null and (
      char_length(v_email) > 160
      or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'
    ))
    or v_transport not in ('motorcycle', 'bicycle', 'car', 'van', 'walking')
    or char_length(v_zones) < 3 or char_length(v_zones) > 500
    or char_length(v_availability) < 2 or char_length(v_availability) > 500
    or (v_experience is not null and char_length(v_experience) > 1000)
  then
    raise exception 'Invalid courier profile' using errcode = '22023';
  end if;

  update public.courier_applications
    set full_name = v_full_name,
        phone = v_phone,
        email = v_email,
        transport = v_transport,
        zones = v_zones,
        availability = v_availability,
        experience = v_experience,
        updated_at = now()
    where id = v_courier_id
      and status = 'approved';

  if not found then
    raise exception 'Courier profile not found' using errcode = 'P0002';
  end if;

  perform public.admin_log_event(
    'courier_application',
    v_courier_id,
    'courier_profile_updated',
    null,
    '{}'::jsonb
  );

  return jsonb_build_object('id', v_courier_id, 'status', 'updated');
end;
$$;

revoke all on function public.admin_transition_order_status(uuid, text, text) from public, anon;
grant execute on function public.admin_transition_order_status(uuid, text, text) to authenticated;

revoke all on function public.admin_assign_delivery_mission(uuid, uuid) from public, anon;
grant execute on function public.admin_assign_delivery_mission(uuid, uuid) to authenticated;

revoke all on function public.courier_list_missions() from public, anon;
grant execute on function public.courier_list_missions() to authenticated;

revoke all on function public.courier_update_mission_status(uuid, text) from public, anon;
grant execute on function public.courier_update_mission_status(uuid, text) to authenticated;

revoke all on function public.courier_update_profile(text, text, text, text, text, text, text) from public, anon;
grant execute on function public.courier_update_profile(text, text, text, text, text, text, text) to authenticated;
