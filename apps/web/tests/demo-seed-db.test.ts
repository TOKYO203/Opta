import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";

const migrationsDir = fileURLToPath(
  new URL("../../../supabase/migrations", import.meta.url),
);
const seedPath = fileURLToPath(
  new URL("../../../supabase/seed/demo_catalogue.sql", import.meta.url),
);
const manifestPath = fileURLToPath(
  new URL("../../../supabase/seed/demo_catalogue.json", import.meta.url),
);

test("demo catalogue seed is explicit, isolated, idempotent and schema-compatible", async () => {
  const db = new PGlite({ extensions: { pgcrypto } });
  try {
    await db.exec(`
      create role anon nologin;
      create role authenticated nologin;

      create schema auth;
      create table auth.users (
        id uuid primary key,
        email text,
        raw_user_meta_data jsonb not null default '{}'::jsonb,
        raw_app_meta_data jsonb not null default '{}'::jsonb
      );
      create or replace function auth.uid() returns uuid
        language sql stable
        as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      grant usage on schema auth to anon, authenticated;
      grant execute on function auth.uid() to anon, authenticated;
      grant usage on schema public to anon, authenticated;

      create schema storage;
      create table storage.buckets (
        id text primary key,
        name text,
        public boolean not null default false,
        file_size_limit bigint,
        allowed_mime_types text[]
      );
      create table storage.objects (
        id uuid primary key default gen_random_uuid(),
        bucket_id text not null,
        name text not null,
        owner uuid,
        created_at timestamptz not null default now()
      );
      alter table storage.objects enable row level security;
      grant usage on schema storage to anon, authenticated;
      grant select on storage.buckets to authenticated;
      grant select on storage.objects to anon;
      grant select, insert, update, delete on storage.objects to authenticated;
    `);

    const migrations = readdirSync(migrationsDir)
      .filter((file) => file.endsWith(".sql"))
      .sort();
    for (const file of migrations) {
      await db.exec(readFileSync(path.join(migrationsDir, file), "utf8"));
    }

    const seedSql = readFileSync(seedPath, "utf8");
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));

    assert.equal(manifest.products.length, 58);
    assert.equal(manifest.categories.length, 9);
    assert.ok(manifest.products.every((product: { is_demo: boolean }) => product.is_demo === true));
    assert.ok(manifest.products.every((product: { image: { license: string } }) =>
      /^(CC0|Public domain)$/i.test(product.image.license)
    ));

    const checkCounts = async () => {
      const counts = await db.query<{
        categories: number;
        demo_products: number;
        real_products: number;
        images: number;
        featured: number;
        published: number;
        missing_cover: number;
      }>(`
        select
          (select count(*)::int from public.categories) as categories,
          (select count(*)::int from public.products where is_demo = true) as demo_products,
          (select count(*)::int from public.products where is_demo = false) as real_products,
          (select count(*)::int from public.product_images) as images,
          (select count(*)::int from public.products where is_demo = true and is_featured = true) as featured,
          (select count(*)::int from public.products where is_demo = true and status = 'published') as published,
          (select count(*)::int from public.products where is_demo = true and (cover_image_url is null or published_at is null)) as missing_cover
      `);
      const row = counts.rows[0];
      assert.deepEqual(row, {
        categories: 9,
        demo_products: 58,
        real_products: 0,
        images: 58,
        featured: 5,
        published: 58,
        missing_cover: 0,
      });
    };

    await db.exec(seedSql);
    await checkCounts();
    await db.exec(seedSql);
    await checkCounts();

    const sample = await db.query<{
      price_mga: number;
      compare_at_price_mga: number | null;
      discount_percent: number;
      stock_quantity: number;
      origin: string;
      seller_profile_id: string | null;
    }>(`
      select price_mga, compare_at_price_mga, discount_percent, stock_quantity, origin, seller_profile_id
      from public.products where slug = 'nova-x5-128-go'
    `);
    const product = sample.rows[0];
    assert.ok(product);
    assert.equal(Number(product.price_mga), 2241000);
    assert.equal(Number(product.compare_at_price_mga), 2490000);
    assert.equal(Number(product.discount_percent), 10);
    assert.equal(Number(product.stock_quantity), 24);
    assert.equal(product.origin, "to_confirm");
    assert.equal(product.seller_profile_id, null);

    const noDiscount = await db.query<{
      price_mga: number;
      compare_at_price_mga: number | null;
      discount_percent: number;
    }>(`
      select price_mga, compare_at_price_mga, discount_percent
      from public.products where slug = 'orbit-mini-64-go'
    `);
    assert.equal(Number(noDiscount.rows[0]?.price_mga), 1290000);
    assert.equal(noDiscount.rows[0]?.compare_at_price_mga, null);
    assert.equal(Number(noDiscount.rows[0]?.discount_percent), 0);

    const covers = await db.query<{ count: number }>(`
      select count(*)::int as count
      from public.products p
      where p.is_demo = true
        and not exists (
          select 1 from public.product_images i
          where i.product_id = p.id and i.is_cover = true
        )
    `);
    assert.equal(covers.rows[0]?.count, 0);

    const byCategory = await db.query<{ slug: string; count: number }>(`
      select c.slug, count(*)::int as count
      from public.categories c
      join public.products p on p.category_id = c.id and p.is_demo = true
      group by c.slug
      order by c.slug
    `);
    assert.deepEqual(
      Object.fromEntries(byCategory.rows.map((row) => [row.slug, row.count])),
      {
        accessoires: 8,
        beaute: 5,
        electronique: 5,
        electromenager: 6,
        informatique: 7,
        maison: 7,
        mode: 10,
        smartphones: 5,
        "sports-loisirs": 5,
      },
    );
  } finally {
    await db.exec("reset role").catch(() => {});
    await db.close();
  }
});
