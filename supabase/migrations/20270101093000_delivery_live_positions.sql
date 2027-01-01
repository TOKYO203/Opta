-- Last known position for an active delivery mission only.
-- Coordinates are exposed only through security-definer RPCs, never by direct
-- table grants. The position is deleted when the mission closes.

create table if not exists public.delivery_positions (
  mission_id uuid primary key references public.delivery_missions(id) on delete cascade,
  latitude numeric(9,6) not null check (latitude between -90 and 90),
  longitude numeric(9,6) not null check (longitude between -180 and 180),
  accuracy_m numeric(8,2) not null
    check (accuracy_m >= 0 and accuracy_m <= 100000),
  heading_deg numeric(5,2)
    check (heading_deg is null or (heading_deg >= 0 and heading_deg < 360)),
  speed_mps numeric(8,3)
    check (speed_mps is null or speed_mps >= 0),
  recorded_at timestamptz not null,
  updated_at timestamptz not null default now()
);

alter table public.delivery_positions enable row level security;

revoke all privileges on table public.delivery_positions
  from public, anon, authenticated;

create index if not exists delivery_positions_updated_idx
  on public.delivery_positions(updated_at desc);

create or replace function public.courier_update_mission_position(
  p_mission_id uuid,
  p_latitude numeric,
  p_longitude numeric,
  p_accuracy_m numeric,
  p_heading_deg numeric default null,
  p_speed_mps numeric default null,
  p_recorded_at timestamptz default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_courier_id uuid := public.current_courier_application_id();
  v_mission public.delivery_missions%rowtype;
  v_recorded_at timestamptz := coalesce(p_recorded_at, now());
begin
  if v_courier_id is null then
    raise exception 'Courier access required' using errcode = '42501';
  end if;

  select *
  into v_mission
  from public.delivery_missions
  where id = p_mission_id
  for update;

  if not found or v_mission.courier_application_id is distinct from v_courier_id then
    raise exception 'Mission not found' using errcode = 'P0002';
  end if;

  if v_mission.status <> 'in_transit' then
    raise exception 'Mission is not in transit' using errcode = '22023';
  end if;

  if p_latitude is null or p_latitude not between -90 and 90
     or p_longitude is null or p_longitude not between -180 and 180
     or p_accuracy_m is null or p_accuracy_m < 0 or p_accuracy_m > 100000
     or p_heading_deg is not null and (p_heading_deg < 0 or p_heading_deg >= 360)
     or p_speed_mps is not null and p_speed_mps < 0
     or v_recorded_at > now() + interval '5 minutes'
     or v_recorded_at < now() - interval '24 hours' then
    raise exception 'Invalid position payload' using errcode = '22023';
  end if;

  insert into public.delivery_positions (
    mission_id, latitude, longitude, accuracy_m, heading_deg, speed_mps,
    recorded_at, updated_at
  ) values (
    v_mission.id, p_latitude, p_longitude, p_accuracy_m, p_heading_deg,
    p_speed_mps, v_recorded_at, now()
  )
  on conflict (mission_id) do update
    set latitude = excluded.latitude,
        longitude = excluded.longitude,
        accuracy_m = excluded.accuracy_m,
        heading_deg = excluded.heading_deg,
        speed_mps = excluded.speed_mps,
        recorded_at = excluded.recorded_at,
        updated_at = excluded.updated_at
    where excluded.recorded_at >= public.delivery_positions.recorded_at;

  return jsonb_build_object(
    'mission_id', v_mission.id,
    'recorded_at', v_recorded_at
  );
end;
$$;

create or replace function public.customer_get_mission_position(
  p_mission_id uuid
)
returns table (
  mission_id uuid,
  latitude numeric,
  longitude numeric,
  accuracy_m numeric,
  heading_deg numeric,
  speed_mps numeric,
  recorded_at timestamptz,
  updated_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    p.mission_id,
    p.latitude,
    p.longitude,
    p.accuracy_m,
    p.heading_deg,
    p.speed_mps,
    p.recorded_at,
    p.updated_at
  from public.delivery_positions p
  join public.delivery_missions m on m.id = p.mission_id
  join public.orders o on o.id = m.order_id
  where p.mission_id = p_mission_id
    and auth.uid() is not null
    and o.user_id = auth.uid()
    and m.status = 'in_transit'
  limit 1;
$$;

create or replace function public.customer_get_order_position(
  p_order_id uuid
)
returns table (
  mission_id uuid,
  latitude numeric,
  longitude numeric,
  accuracy_m numeric,
  heading_deg numeric,
  speed_mps numeric,
  recorded_at timestamptz,
  updated_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    p.mission_id,
    p.latitude,
    p.longitude,
    p.accuracy_m,
    p.heading_deg,
    p.speed_mps,
    p.recorded_at,
    p.updated_at
  from public.orders o
  join public.delivery_missions m on m.order_id = o.id
  join public.delivery_positions p on p.mission_id = m.id
  where o.id = p_order_id
    and auth.uid() is not null
    and o.user_id = auth.uid()
    and m.status = 'in_transit'
  limit 1;
$$;

create or replace function public.courier_get_mission_position(
  p_mission_id uuid
)
returns table (
  mission_id uuid,
  latitude numeric,
  longitude numeric,
  accuracy_m numeric,
  heading_deg numeric,
  speed_mps numeric,
  recorded_at timestamptz,
  updated_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    p.mission_id,
    p.latitude,
    p.longitude,
    p.accuracy_m,
    p.heading_deg,
    p.speed_mps,
    p.recorded_at,
    p.updated_at
  from public.delivery_positions p
  join public.delivery_missions m on m.id = p.mission_id
  where p.mission_id = p_mission_id
    and m.courier_application_id = public.current_courier_application_id()
    and m.status = 'in_transit'
  limit 1;
$$;

create or replace function public.admin_list_active_mission_positions()
returns table (
  mission_id uuid,
  order_id uuid,
  order_reference text,
  courier_application_id uuid,
  latitude numeric,
  longitude numeric,
  accuracy_m numeric,
  recorded_at timestamptz,
  updated_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    p.mission_id,
    m.order_id,
    o.reference,
    m.courier_application_id,
    p.latitude,
    p.longitude,
    p.accuracy_m,
    p.recorded_at,
    p.updated_at
  from public.delivery_positions p
  join public.delivery_missions m on m.id = p.mission_id
  join public.orders o on o.id = m.order_id
  where m.status = 'in_transit'
    and public.has_admin_permission('orders.read')
  order by p.updated_at desc;
$$;

create or replace function public.delivery_positions_clear_closed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status in ('delivered', 'failed', 'cancelled') then
    delete from public.delivery_positions where mission_id = new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists delivery_positions_clear_closed on public.delivery_missions;
create trigger delivery_positions_clear_closed
after update of status on public.delivery_missions
for each row
when (old.status is distinct from new.status)
execute function public.delivery_positions_clear_closed();

revoke all on function public.courier_update_mission_position(uuid, numeric, numeric, numeric, numeric, numeric, timestamptz) from public, anon;
grant execute on function public.courier_update_mission_position(uuid, numeric, numeric, numeric, numeric, numeric, timestamptz) to authenticated;

revoke all on function public.customer_get_mission_position(uuid) from public, anon;
grant execute on function public.customer_get_mission_position(uuid) to authenticated;

revoke all on function public.customer_get_order_position(uuid) from public, anon;
grant execute on function public.customer_get_order_position(uuid) to authenticated;

revoke all on function public.courier_get_mission_position(uuid) from public, anon;
grant execute on function public.courier_get_mission_position(uuid) to authenticated;

revoke all on function public.admin_list_active_mission_positions() from public, anon;
grant execute on function public.admin_list_active_mission_positions() to authenticated;

do $$
begin
  if exists (
    select 1
    from pg_publication
    where pubname = 'supabase_realtime'
  ) and not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'delivery_positions'
  ) then
    alter publication supabase_realtime add table public.delivery_positions;
  end if;
end;
$$;

alter table public.delivery_positions replica identity full;
