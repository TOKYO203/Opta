create extension if not exists pgcrypto;
create table if not exists public.categories (
 id uuid primary key default gen_random_uuid(), name text not null, slug text not null unique,
 description text, sort_order integer not null default 0, is_active boolean not null default true,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.products (
 id uuid primary key default gen_random_uuid(), category_id uuid references public.categories(id) on delete set null,
 name text not null, slug text not null unique, short_description text, description text,
 product_type text not null default 'individual' check(product_type in ('individual','kit')),
 origin text not null default 'to_confirm' check(origin in ('made_in_madagascar','transformed_in_madagascar','imported','to_confirm')),
 price_mga bigint check(price_mga is null or price_mga>=0), currency text not null default 'MGA' check(currency='MGA'),
 stock_quantity integer not null default 0 check(stock_quantity>=0),
 status text not null default 'draft' check(status in ('draft','in_review','needs_changes','approved','published','suspended','archived')),
 cover_image_url text, published_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index if not exists products_public_catalog_idx on public.products(status,category_id,published_at desc);
create index if not exists categories_active_sort_idx on public.categories(is_active,sort_order);
alter table public.categories enable row level security;
alter table public.products enable row level security;
create policy "Public can read active categories" on public.categories for select to anon,authenticated using(is_active=true);
create policy "Public can read published products" on public.products for select to anon,authenticated using(status='published');
comment on table public.products is 'OPTA-owned products and kits; internal purchasing costs are intentionally not exposed.';
