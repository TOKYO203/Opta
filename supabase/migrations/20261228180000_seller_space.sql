-- Seller ownership, profile completion, product submissions and private media.
-- Seller writes go through ownership-checked SECURITY DEFINER RPCs. Direct
-- table access is limited by grants and RLS; sellers cannot change roles.

-- Link a seller application to the authenticated user who submitted it.
alter table public.seller_applications
  add column if not exists applicant_user_id uuid references auth.users(id) on delete set null;

create index if not exists seller_applications_applicant_idx
  on public.seller_applications(applicant_user_id, created_at desc)
  where applicant_user_id is not null;

grant insert (applicant_user_id) on public.seller_applications to authenticated;

drop policy if exists "Public can submit seller applications" on public.seller_applications;
create policy "Anon can submit seller applications"
  on public.seller_applications for insert to anon
  with check (
    applicant_user_id is null
    and pilot_zone = 'Antananarivo'
    and consent_given = true
    and consent_at is not null
  );
create policy "Authenticated can submit their seller application"
  on public.seller_applications for insert to authenticated
  with check (
    applicant_user_id = (select auth.uid())
    and pilot_zone = 'Antananarivo'
    and consent_given = true
    and consent_at is not null
  );
create policy "Users can read their seller application"
  on public.seller_applications for select to authenticated
  using (applicant_user_id = (select auth.uid()));

-- A seller profile stays linked to the approved application and holds the
-- business information the seller can complete after approval.
alter table public.seller_profiles
  add column if not exists contact_name text,
  add column if not exists phone text,
  add column if not exists email text,
  add column if not exists activity text
    check (activity is null or activity in ('commerce', 'artisan', 'grossiste', 'producteur')),
  add column if not exists product_types text,
  add column if not exists origin_description text,
  add column if not exists stock_capacity text,
  add column if not exists notes text,
  add column if not exists pilot_zone text not null default 'Antananarivo';

create or replace function public.seller_profiles_fill_from_application()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_application public.seller_applications%rowtype;
begin
  if new.application_id is null then
    return new;
  end if;

  select * into v_application
  from public.seller_applications
  where id = new.application_id;

  if found then
    new.contact_name := coalesce(new.contact_name, v_application.contact_name);
    new.phone := coalesce(new.phone, v_application.phone);
    new.email := coalesce(new.email, v_application.email);
    new.activity := coalesce(new.activity, v_application.activity);
    new.product_types := coalesce(new.product_types, v_application.product_types);
    new.origin_description := coalesce(new.origin_description, v_application.origin_description);
    new.stock_capacity := coalesce(new.stock_capacity, v_application.stock_capacity);
    new.notes := coalesce(new.notes, v_application.notes);
    new.pilot_zone := coalesce(new.pilot_zone, v_application.pilot_zone);
  end if;
  return new;
end;
$$;

drop trigger if exists seller_profiles_fill_from_application on public.seller_profiles;
create trigger seller_profiles_fill_from_application
before insert or update on public.seller_profiles
for each row execute function public.seller_profiles_fill_from_application();

create or replace function public.seller_profiles_link_applicant()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
begin
  if new.status <> 'active' or new.application_id is null then
    return new;
  end if;

  select applicant_user_id into v_user_id
  from public.seller_applications
  where id = new.application_id;

  if v_user_id is null then
    return new;
  end if;

  insert into public.profiles (id, email, role, seller_profile_id)
  select u.id, u.email, 'seller', new.id
  from auth.users u
  where u.id = v_user_id
  on conflict (id) do update
    set role = case when public.profiles.role = 'admin' then 'admin' else 'seller' end,
        seller_profile_id = case
          when public.profiles.role = 'admin' then public.profiles.seller_profile_id
          else new.id
        end,
        updated_at = now();

  return new;
end;
$$;

drop trigger if exists seller_profiles_link_applicant on public.seller_profiles;
create trigger seller_profiles_link_applicant
after insert or update of status, application_id on public.seller_profiles
for each row execute function public.seller_profiles_link_applicant();

create or replace function public.current_seller_profile_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.seller_profile_id
  from public.profiles p
  join public.seller_profiles sp on sp.id = p.seller_profile_id
  where p.id = auth.uid()
    and p.role = 'seller'
    and sp.status = 'active';
$$;

revoke all on function public.current_seller_profile_id() from public, anon;
grant execute on function public.current_seller_profile_id() to authenticated;

create policy "Sellers can read their own seller profile"
  on public.seller_profiles for select to authenticated
  using (id = public.current_seller_profile_id());

-- Seller publication staging. Public products are only created by the
-- administrative review RPC below; sellers cannot set publication status.
alter table public.products
  add column if not exists seller_profile_id uuid
    references public.seller_profiles(id) on delete set null;

create index if not exists products_seller_profile_idx
  on public.products(seller_profile_id, status, created_at desc)
  where seller_profile_id is not null;

alter table public.product_submissions
  add column if not exists category_id uuid references public.categories(id) on delete restrict,
  add column if not exists short_description text,
  add column if not exists product_type text not null default 'individual'
    check (product_type in ('individual', 'kit')),
  add column if not exists product_id uuid references public.products(id) on delete set null;

create unique index if not exists product_submissions_product_idx
  on public.product_submissions(product_id)
  where product_id is not null;
create index if not exists product_submissions_seller_idx
  on public.product_submissions(seller_profile_id, created_at desc);

create table if not exists public.product_submission_images (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.product_submissions(id) on delete cascade,
  url text not null,
  alt_text text,
  sort_order integer not null default 0,
  is_cover boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists product_submission_images_submission_idx
  on public.product_submission_images(submission_id, sort_order);

alter table public.product_submission_images enable row level security;
revoke all on table public.product_submission_images from public, anon, authenticated;
grant select (id, submission_id, url, alt_text, sort_order, is_cover)
  on public.product_submission_images to authenticated;

create policy "Sellers can read their own submissions"
  on public.product_submissions for select to authenticated
  using (seller_profile_id = public.current_seller_profile_id());

create policy "Sellers can read checks for their submissions"
  on public.quality_checks for select to authenticated
  using (
    exists (
      select 1
      from public.product_submissions s
      where s.id = quality_checks.product_submission_id
        and s.seller_profile_id = public.current_seller_profile_id()
    )
  );

create policy "Sellers can read their own submission images"
  on public.product_submission_images for select to authenticated
  using (
    exists (
      select 1
      from public.product_submissions s
      where s.id = product_submission_images.submission_id
        and s.seller_profile_id = public.current_seller_profile_id()
    )
  );

create policy "Admins can read submission images"
  on public.product_submission_images for select to authenticated
  using (public.has_admin_permission('products.read'));

create policy "Sellers can read their own submission image objects"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'product-images'
    and split_part(name, '/', 1) = 'submissions'
    and split_part(name, '/', 2) = public.current_seller_profile_id()::text
  );

create policy "Sellers can upload their submission images"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'product-images'
    and split_part(name, '/', 1) = 'submissions'
    and split_part(name, '/', 2) = public.current_seller_profile_id()::text
  );

create policy "Sellers can delete their submission images"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'product-images'
    and split_part(name, '/', 1) = 'submissions'
    and split_part(name, '/', 2) = public.current_seller_profile_id()::text
    and not exists (
      select 1
      from public.product_images image
      where image.url = storage.objects.name
    )
  );

create or replace function public.seller_update_profile(
  p_display_name text,
  p_contact_name text,
  p_phone text,
  p_email text,
  p_activity text,
  p_product_types text,
  p_origin_description text,
  p_stock_capacity text,
  p_notes text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_seller_id uuid := public.current_seller_profile_id();
  v_display_name text := btrim(coalesce(p_display_name, ''));
  v_contact_name text := btrim(coalesce(p_contact_name, ''));
  v_phone text := btrim(coalesce(p_phone, ''));
  v_email text := nullif(btrim(coalesce(p_email, '')), '');
  v_activity text := lower(btrim(coalesce(p_activity, '')));
  v_product_types text := btrim(coalesce(p_product_types, ''));
  v_origin_description text := btrim(coalesce(p_origin_description, ''));
  v_stock_capacity text := btrim(coalesce(p_stock_capacity, ''));
  v_notes text := nullif(btrim(coalesce(p_notes, '')), '');
begin
  if v_seller_id is null then
    raise exception 'Seller access required' using errcode = '42501';
  end if;

  if char_length(v_display_name) not between 2 and 120
     or char_length(v_contact_name) not between 2 and 120
     or char_length(v_phone) not between 6 and 40
     or (v_email is not null and (char_length(v_email) > 160 or v_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'))
     or v_activity not in ('commerce', 'artisan', 'grossiste', 'producteur')
     or char_length(v_product_types) not between 3 and 240
     or char_length(v_origin_description) not between 3 and 1000
     or char_length(v_stock_capacity) not between 2 and 500
     or coalesce(char_length(v_notes), 0) > 1500 then
    raise exception 'Invalid seller profile details' using errcode = '22023';
  end if;

  update public.seller_profiles
    set display_name = v_display_name,
        contact_name = v_contact_name,
        phone = v_phone,
        email = v_email,
        activity = v_activity,
        product_types = v_product_types,
        origin_description = v_origin_description,
        stock_capacity = v_stock_capacity,
        notes = v_notes,
        updated_at = now()
    where id = v_seller_id;

  insert into public.audit_events (actor_id, entity_type, entity_id, action, metadata)
  values (auth.uid(), 'seller_profile', v_seller_id, 'seller_profile_updated', '{}'::jsonb);
end;
$$;

create or replace function public.seller_save_submission(
  p_id uuid,
  p_title text,
  p_short_description text,
  p_description text,
  p_category_id uuid,
  p_product_type text,
  p_origin text,
  p_price_mga bigint,
  p_stock_quantity integer
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_seller_id uuid := public.current_seller_profile_id();
  v_title text := btrim(coalesce(p_title, ''));
  v_short text := nullif(btrim(coalesce(p_short_description, '')), '');
  v_description text := btrim(coalesce(p_description, ''));
  v_product_type text := lower(btrim(coalesce(p_product_type, '')));
  v_origin text := lower(btrim(coalesce(p_origin, '')));
  v_submission public.product_submissions%rowtype;
begin
  if v_seller_id is null then
    raise exception 'Seller access required' using errcode = '42501';
  end if;
  if char_length(v_title) not between 2 and 160
     or (v_short is not null and char_length(v_short) > 300)
     or char_length(v_description) not between 3 and 5000
     or p_category_id is null
     or v_product_type not in ('individual', 'kit')
     or v_origin not in ('made_in_madagascar', 'transformed_in_madagascar', 'imported', 'to_confirm')
     or p_price_mga is null or p_price_mga < 0 or p_price_mga > 1000000000000
     or p_stock_quantity is null or p_stock_quantity < 0 or p_stock_quantity > 1000000
     or not exists (
       select 1 from public.categories c where c.id = p_category_id and c.is_active = true
     ) then
    raise exception 'Invalid product submission' using errcode = '22023';
  end if;

  if p_id is null then
    insert into public.product_submissions (
      seller_profile_id, title, short_description, description, category_id,
      product_type, origin, price_mga, stock_quantity, status
    ) values (
      v_seller_id, v_title, v_short, v_description, p_category_id,
      v_product_type, v_origin, p_price_mga, p_stock_quantity, 'draft'
    )
    returning * into v_submission;
  else
    select * into v_submission
    from public.product_submissions
    where id = p_id
    for update;

    if not found or v_submission.seller_profile_id is distinct from v_seller_id then
      raise exception 'Submission not found' using errcode = 'P0002';
    end if;
    if v_submission.status not in ('draft', 'needs_changes') then
      raise exception 'Only drafts or submissions needing changes can be edited' using errcode = '22023';
    end if;

    update public.product_submissions
      set title = v_title,
          short_description = v_short,
          description = v_description,
          category_id = p_category_id,
          product_type = v_product_type,
          origin = v_origin,
          price_mga = p_price_mga,
          stock_quantity = p_stock_quantity,
          updated_at = now()
      where id = v_submission.id
      returning * into v_submission;
  end if;

  return v_submission.id;
end;
$$;

create or replace function public.seller_add_submission_image(
  p_submission_id uuid,
  p_url text,
  p_alt_text text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_seller_id uuid := public.current_seller_profile_id();
  v_submission public.product_submissions%rowtype;
  v_image_id uuid;
  v_sort_order integer;
  v_is_cover boolean;
begin
  if v_seller_id is null then
    raise exception 'Seller access required' using errcode = '42501';
  end if;

  select * into v_submission
  from public.product_submissions
  where id = p_submission_id
  for update;

  if not found or v_submission.seller_profile_id is distinct from v_seller_id then
    raise exception 'Submission not found' using errcode = 'P0002';
  end if;
  if v_submission.status not in ('draft', 'needs_changes') then
    raise exception 'Photos can only be changed on drafts or submissions needing changes' using errcode = '22023';
  end if;
  if p_url is null
     or p_url !~ ('^submissions/' || v_seller_id::text || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp|avif)$')
     or (p_alt_text is not null and char_length(p_alt_text) > 200) then
    raise exception 'Invalid submission image' using errcode = '22023';
  end if;
  if (select count(*) from public.product_submission_images where submission_id = p_submission_id) >= 10 then
    raise exception 'Too many submission images' using errcode = '22023';
  end if;

  select coalesce(max(sort_order), -1) + 1 into v_sort_order
  from public.product_submission_images
  where submission_id = p_submission_id;
  v_is_cover := v_sort_order = 0;

  insert into public.product_submission_images (submission_id, url, alt_text, sort_order, is_cover)
  values (p_submission_id, p_url, nullif(btrim(coalesce(p_alt_text, '')), ''), v_sort_order, v_is_cover)
  returning id into v_image_id;

  return v_image_id;
end;
$$;

create or replace function public.seller_remove_submission_image(p_image_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_seller_id uuid := public.current_seller_profile_id();
  v_image public.product_submission_images%rowtype;
  v_submission_status text;
begin
  if v_seller_id is null then
    raise exception 'Seller access required' using errcode = '42501';
  end if;

  select i.* into v_image
  from public.product_submission_images i
  join public.product_submissions s on s.id = i.submission_id
  where i.id = p_image_id
    and s.seller_profile_id = v_seller_id
  for update of i, s;

  if not found then
    raise exception 'Submission image not found' using errcode = 'P0002';
  end if;

  select s.status into v_submission_status
  from public.product_submissions s
  where s.id = v_image.submission_id;

  if v_submission_status not in ('draft', 'needs_changes') then
    raise exception 'Photos can only be changed on drafts or submissions needing changes' using errcode = '22023';
  end if;

  delete from public.product_submission_images where id = p_image_id;

  if v_image.is_cover then
    update public.product_submission_images
      set is_cover = true
      where id = (
        select id from public.product_submission_images
        where submission_id = v_image.submission_id
        order by sort_order asc, created_at asc
        limit 1
      );
  end if;

  return v_image.url;
end;
$$;

create or replace function public.seller_submit_submission(p_submission_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_seller_id uuid := public.current_seller_profile_id();
  v_submission public.product_submissions%rowtype;
begin
  if v_seller_id is null then
    raise exception 'Seller access required' using errcode = '42501';
  end if;

  select * into v_submission
  from public.product_submissions
  where id = p_submission_id
  for update;

  if not found or v_submission.seller_profile_id is distinct from v_seller_id then
    raise exception 'Submission not found' using errcode = 'P0002';
  end if;
  if v_submission.status not in ('draft', 'needs_changes') then
    raise exception 'This submission cannot be submitted from its current status' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.product_submission_images where submission_id = p_submission_id
  ) then
    raise exception 'At least one photo is required' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.categories where id = v_submission.category_id and is_active = true
  ) then
    raise exception 'An active category is required' using errcode = '22023';
  end if;

  update public.product_submissions
    set status = 'submitted',
        submitted_at = now(),
        updated_at = now()
    where id = p_submission_id;

  insert into public.audit_events (actor_id, entity_type, entity_id, action, metadata)
  values (auth.uid(), 'product_submission', p_submission_id, 'seller_product_submitted', '{}'::jsonb);
end;
$$;

revoke all on function public.seller_update_profile(text, text, text, text, text, text, text, text, text) from public, anon;
revoke all on function public.seller_save_submission(uuid, text, text, text, uuid, text, text, bigint, integer) from public, anon;
revoke all on function public.seller_add_submission_image(uuid, text, text) from public, anon;
revoke all on function public.seller_remove_submission_image(uuid) from public, anon;
revoke all on function public.seller_submit_submission(uuid) from public, anon;

grant execute on function public.seller_update_profile(text, text, text, text, text, text, text, text, text) to authenticated;
grant execute on function public.seller_save_submission(uuid, text, text, text, uuid, text, text, bigint, integer) to authenticated;
grant execute on function public.seller_add_submission_image(uuid, text, text) to authenticated;
grant execute on function public.seller_remove_submission_image(uuid) to authenticated;
grant execute on function public.seller_submit_submission(uuid) to authenticated;
