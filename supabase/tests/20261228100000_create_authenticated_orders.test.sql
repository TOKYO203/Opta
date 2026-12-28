begin;

create extension if not exists pgtap with schema extensions;

select plan(5);

select ok(
  exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = 'create_authenticated_order'
      and p.prosecdef
  ),
  'order RPC exists and runs as SECURITY DEFINER'
);

select ok(
  exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = 'create_authenticated_order'
      and coalesce(array_to_string(p.proconfig, ','), '') like '%search_path=%'
      and coalesce(array_to_string(p.proconfig, ','), '') like '%search_path=""%'
  ),
  'order RPC pins an empty search_path'
);

select ok(
  not has_function_privilege(
    'anon',
    'public.create_authenticated_order(text,text,text,text,jsonb,uuid)',
    'EXECUTE'
  ),
  'anonymous role cannot execute the order RPC'
);

select ok(
  has_function_privilege(
    'authenticated',
    'public.create_authenticated_order(text,text,text,text,jsonb,uuid)',
    'EXECUTE'
  ),
  'authenticated role can execute the order RPC'
);

select throws_ok(
  $$select * from public.create_authenticated_order(
    'Test Customer',
    '+261340000000',
    'Antananarivo',
    'Antananarivo',
    '[{"product_id":"00000000-0000-4000-8000-000000000001","quantity":1}]'::jsonb,
    '00000000-0000-4000-8000-000000000002'::uuid
  )$$,
  '28000',
  'Authentication required',
  'unauthenticated call is rejected before order processing'
);

select * from finish();
rollback;
