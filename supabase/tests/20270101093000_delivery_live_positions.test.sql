begin;

create extension if not exists pgtap with schema extensions;

select plan(18);

select ok(
  (select relrowsecurity from pg_class where oid = 'public.delivery_positions'::regclass),
  'delivery_positions has row-level security enabled'
);

select ok(
  not has_table_privilege('anon', 'public.delivery_positions', 'SELECT'),
  'anonymous role cannot read delivery positions directly'
);

select ok(
  not has_table_privilege('authenticated', 'public.delivery_positions', 'SELECT'),
  'authenticated role cannot read delivery positions directly'
);

select ok(
  exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = 'courier_update_mission_position'
      and p.prosecdef
      and coalesce(array_to_string(p.proconfig, ','), '') like '%search_path=""%'
  ),
  'courier position write RPC is SECURITY DEFINER with an empty search_path'
);

select ok(
  exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = 'customer_get_mission_position'
      and p.prosecdef
      and coalesce(array_to_string(p.proconfig, ','), '') like '%search_path=""%'
  ),
  'customer mission position RPC is hardened'
);

select ok(
  exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = 'customer_get_order_position'
      and p.prosecdef
      and coalesce(array_to_string(p.proconfig, ','), '') like '%search_path=""%'
  ),
  'customer order position RPC is hardened'
);

select ok(
  exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = 'courier_get_mission_position'
      and p.prosecdef
      and coalesce(array_to_string(p.proconfig, ','), '') like '%search_path=""%'
  ),
  'courier mission position RPC is hardened'
);

select ok(
  exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = 'admin_list_active_mission_positions'
      and p.prosecdef
      and coalesce(array_to_string(p.proconfig, ','), '') like '%search_path=""%'
  ),
  'admin active positions RPC is hardened'
);

select ok(
  not has_function_privilege('anon', 'public.courier_update_mission_position(uuid,numeric,numeric,numeric,numeric,numeric,timestamptz)', 'EXECUTE'),
  'anonymous role cannot write courier positions'
);

select ok(
  not has_function_privilege('anon', 'public.customer_get_mission_position(uuid)', 'EXECUTE'),
  'anonymous role cannot read mission positions'
);

select ok(
  not has_function_privilege('anon', 'public.customer_get_order_position(uuid)', 'EXECUTE'),
  'anonymous role cannot read order positions'
);

select ok(
  not has_function_privilege('anon', 'public.courier_get_mission_position(uuid)', 'EXECUTE'),
  'anonymous role cannot read courier positions'
);

select ok(
  not has_function_privilege('anon', 'public.admin_list_active_mission_positions()', 'EXECUTE'),
  'anonymous role cannot list active positions'
);

select ok(
  has_function_privilege('authenticated', 'public.courier_update_mission_position(uuid,numeric,numeric,numeric,numeric,numeric,timestamptz)', 'EXECUTE'),
  'authenticated role can invoke courier position writer'
);

select ok(
  has_function_privilege('authenticated', 'public.customer_get_mission_position(uuid)', 'EXECUTE'),
  'authenticated role can invoke customer mission position reader'
);

select ok(
  has_function_privilege('authenticated', 'public.customer_get_order_position(uuid)', 'EXECUTE'),
  'authenticated role can invoke customer order position reader'
);

select ok(
  has_function_privilege('authenticated', 'public.courier_get_mission_position(uuid)', 'EXECUTE'),
  'authenticated role can invoke courier position reader'
);

select ok(
  has_function_privilege('authenticated', 'public.admin_list_active_mission_positions()', 'EXECUTE'),
  'authenticated role can invoke admin position reader'
);

select * from finish();
rollback;
