create table if not exists public.seller_applications (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  business_name text not null,
  contact_name text not null,
  phone text not null,
  email text,
  activity text not null
    check (activity in ('commerce','artisan','grossiste','producteur')),
  product_types text not null,
  origin_description text not null,
  stock_capacity text not null,
  notes text,
  pilot_zone text not null default 'Antananarivo',
  consent_given boolean not null default false,
  consent_at timestamptz,
  status text not null default 'received'
    check (status in ('received','under_review','needs_information','approved','rejected','withdrawn')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.courier_applications (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  full_name text not null,
  phone text not null,
  email text,
  transport text not null,
  zones text not null,
  availability text not null,
  experience text,
  pilot_zone text not null default 'Antananarivo',
  consent_given boolean not null default false,
  consent_at timestamptz,
  status text not null default 'received'
    check (status in ('received','under_review','needs_information','approved','rejected','withdrawn')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.seller_profiles (
  id uuid primary key default gen_random_uuid(),
  application_id uuid unique references public.seller_applications(id) on delete restrict,
  display_name text not null,
  status text not null default 'pending'
    check (status in ('pending','active','suspended','closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.product_submissions (
  id uuid primary key default gen_random_uuid(),
  revision integer not null default 1 check (revision > 0),
  seller_profile_id uuid references public.seller_profiles(id) on delete restrict,
  title text not null,
  description text,
  origin text not null default 'to_confirm'
    check (origin in ('made_in_madagascar','transformed_in_madagascar','imported','to_confirm')),
  price_mga bigint check (price_mga is null or price_mga >= 0),
  stock_quantity integer not null default 0 check (stock_quantity >= 0),
  status text not null default 'draft'
    check (status in ('draft','submitted','quality_review','needs_changes','approved','published','rejected','suspended')),
  submitted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.quality_checks (
  id uuid primary key default gen_random_uuid(),
  product_submission_id uuid not null references public.product_submissions(id) on delete restrict,
  product_revision integer not null check (product_revision > 0),
  reviewer_id uuid,
  result text not null
    check (result in ('pending','approved','rejected','needs_correction')),
  checklist jsonb not null default '{}'::jsonb,
  findings text,
  evidence text,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  customer_name text not null,
  customer_phone text not null,
  delivery_address text not null,
  pilot_zone text not null default 'Antananarivo',
  total_mga bigint not null check (total_mga >= 0),
  currency text not null default 'MGA' check (currency = 'MGA'),
  payment_method text not null default 'cash_on_delivery'
    check (payment_method = 'cash_on_delivery'),
  status text not null default 'draft'
    check (status in ('draft','confirmed','quality_control','prepared','assigned','out_for_delivery','delivered','payment_received','refunded','cancelled','disputed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_submission_id uuid references public.product_submissions(id) on delete restrict,
  title_snapshot text not null,
  unit_price_mga bigint not null check (unit_price_mga >= 0),
  quantity integer not null check (quantity > 0),
  origin_snapshot text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.refunds (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete restrict,
  amount_mga bigint not null check (amount_mga > 0),
  reason text not null,
  status text not null default 'requested'
    check (status in ('requested','approved','processing','completed','rejected')),
  approved_by uuid,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.delivery_missions (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders(id) on delete restrict,
  courier_application_id uuid references public.courier_applications(id) on delete restrict,
  status text not null default 'unassigned'
    check (status in ('unassigned','assigned','accepted','picked_up','in_transit','delivered','failed','cancelled')),
  proof_text text,
  proof_photo_url text,
  cod_collected_mga bigint check (cod_collected_mga is null or cod_collected_mga >= 0),
  assigned_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.audit_events (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid,
  entity_type text not null,
  entity_id uuid not null,
  action text not null,
  reason text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Fail closed: every operational table is protected by RLS.
-- No anon/authenticated policies are created in this migration.
-- Public intake and all operational writes must go through reviewed server-side
-- functions after authentication, authorization and anti-abuse controls exist.
alter table public.seller_applications enable row level security;
alter table public.courier_applications enable row level security;
alter table public.seller_profiles enable row level security;
alter table public.product_submissions enable row level security;
alter table public.quality_checks enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.refunds enable row level security;
alter table public.delivery_missions enable row level security;
alter table public.audit_events enable row level security;

revoke all privileges on table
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
  from public, anon, authenticated;

-- Consent timestamps are server-generated; clients must never choose them.
create or replace function public.set_partner_consent_timestamp()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if new.consent_given then
    new.consent_at := now();
  else
    new.consent_at := null;
  end if;
  return new;
end;
$$;

create trigger set_seller_consent_timestamp
before insert or update of consent_given on public.seller_applications
for each row execute function public.set_partner_consent_timestamp();

create trigger set_courier_consent_timestamp
before insert or update of consent_given on public.courier_applications
for each row execute function public.set_partner_consent_timestamp();

-- Keep updated_at consistent on every operational table that has the column.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger seller_applications_set_updated_at
before update on public.seller_applications
for each row execute function public.set_updated_at();

create trigger courier_applications_set_updated_at
before update on public.courier_applications
for each row execute function public.set_updated_at();

create trigger seller_profiles_set_updated_at
before update on public.seller_profiles
for each row execute function public.set_updated_at();

create trigger product_submissions_set_updated_at
before update on public.product_submissions
for each row execute function public.set_updated_at();

create trigger orders_set_updated_at
before update on public.orders
for each row execute function public.set_updated_at();

create trigger refunds_set_updated_at
before update on public.refunds
for each row execute function public.set_updated_at();

create trigger delivery_missions_set_updated_at
before update on public.delivery_missions
for each row execute function public.set_updated_at();

-- Audit records are append-only even for privileged application roles.
revoke update, delete, truncate on public.audit_events from public, anon, authenticated;

create index if not exists seller_applications_status_created_idx
  on public.seller_applications(status, created_at desc);
create index if not exists courier_applications_status_created_idx
  on public.courier_applications(status, created_at desc);
create index if not exists product_submissions_status_created_idx
  on public.product_submissions(status, created_at desc);
create index if not exists quality_checks_submission_idx
  on public.quality_checks(product_submission_id, result);
create index if not exists delivery_missions_status_idx
  on public.delivery_missions(status, created_at desc);
create index if not exists audit_events_entity_idx
  on public.audit_events(entity_type, entity_id, created_at desc);

create unique index if not exists seller_applications_duplicate_idx
  on public.seller_applications(lower(business_name), lower(phone));
create unique index if not exists courier_applications_duplicate_idx
  on public.courier_applications(lower(full_name), lower(phone));

create or replace function public.require_approved_seller_application()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if new.status = 'active' and new.application_id is null then
    raise exception 'An approved seller application is required before profile activation';
  end if;

  if new.application_id is not null and not exists (
    select 1
    from public.seller_applications
    where id = new.application_id
      and status = 'approved'
  ) then
    raise exception 'Seller application must be approved before profile activation';
  end if;
  return new;
end;
$$;

create trigger validate_seller_profile_application
before insert or update on public.seller_profiles
for each row execute function public.require_approved_seller_application();

create or replace function public.require_approved_courier_application()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if new.status in ('assigned','accepted','picked_up','in_transit','delivered','failed')
    and new.courier_application_id is null then
    raise exception 'A courier application is required after mission assignment';
  end if;

  if new.courier_application_id is not null and not exists (
    select 1
    from public.courier_applications
    where id = new.courier_application_id
      and status = 'approved'
  ) then
    raise exception 'Courier application must be approved before mission assignment';
  end if;
  return new;
end;
$$;

create trigger validate_courier_mission_application
before insert or update on public.delivery_missions
for each row execute function public.require_approved_courier_application();

-- A substantive product edit increments its revision. A quality decision
-- applies only to the exact revision reviewed.
create or replace function public.bump_product_revision()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if row(new.title, new.description, new.origin, new.price_mga)
     is distinct from
     row(old.title, old.description, old.origin, old.price_mga) then
    new.revision := old.revision + 1;
  end if;
  return new;
end;
$$;

create trigger bump_product_revision_before_edit
before update on public.product_submissions
for each row execute function public.bump_product_revision();

create or replace function public.require_approved_quality_check()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
declare
  latest_result text;
  latest_revision integer;
begin
  if new.status = 'published' then
    select result, product_revision
      into latest_result, latest_revision
    from public.quality_checks
    where product_submission_id = new.id
    order by created_at desc, id desc
    limit 1;

    if latest_result is distinct from 'approved'
       or latest_revision is distinct from new.revision then
      raise exception 'Publication requires an approved quality check for the current product revision';
    end if;
  end if;
  return new;
end;
$$;

create trigger validate_product_quality_before_publication
before insert or update on public.product_submissions
for each row execute function public.require_approved_quality_check();

create or replace function public.validate_refund()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
declare
  order_status text;
  captured_amount bigint;
  existing_refunds bigint;
begin
  select status into order_status
  from public.orders
  where id = new.order_id
  for update;

  if order_status is null then
    raise exception 'Refund must reference an existing order';
  end if;

  select cod_collected_mga into captured_amount
  from public.delivery_missions
  where order_id = new.order_id
  for update;

  if order_status not in ('payment_received','refunded')
     or captured_amount is null then
    raise exception 'Refunds require a confirmed cash-on-delivery collection';
  end if;

  select coalesce(sum(amount_mga), 0)
    into existing_refunds
  from public.refunds
  where order_id = new.order_id
    and id is distinct from new.id
    and status <> 'rejected';

  if existing_refunds + new.amount_mga > captured_amount then
    raise exception 'Refund total cannot exceed the amount actually collected';
  end if;

  if new.status in ('approved','processing','completed') and new.approved_by is null then
    raise exception 'Refund approval and approver are required';
  end if;
  return new;
end;
$$;

create trigger validate_refund_before_write
before insert or update on public.refunds
for each row execute function public.validate_refund();
