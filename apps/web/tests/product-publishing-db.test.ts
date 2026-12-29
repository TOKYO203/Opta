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
const adminId = "11111111-1111-4111-8111-111111111111";
const customerId = "22222222-2222-4222-8222-222222222222";

async function actAs(
  db: PGlite,
  userId: string | null,
  role: "authenticated" | "anon",
) {
  await db.exec("reset role");
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [
    userId ?? "",
  ]);
  await db.exec(`set role ${role}`);
}

test("product publishing migrations enforce persistent products, RLS and RPC permissions", async () => {
  const db = new PGlite({ extensions: { pgcrypto } });

  try {
    // Supabase-provided primitives. Only the local database needs these stubs.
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
    const publishingMigration = "20261228140000_product_publishing.sql";
    assert.ok(migrations.includes(publishingMigration));
    const publishingIndex = migrations.indexOf(publishingMigration);
    for (const file of migrations.slice(0, publishingIndex)) {
      await db.exec(readFileSync(path.join(migrationsDir, file), "utf8"));
    }

    // An older product only has cover_image_url. The new migration must keep it.
    const legacyCategory = await db.query<{ id: string }>(
      "insert into public.categories (name, slug) values ('Ancien catalogue', 'ancien-catalogue') returning id",
    );
    const legacyCategoryId = legacyCategory.rows[0]?.id;
    assert.ok(legacyCategoryId);
    const legacyProduct = await db.query<{ id: string }>(
      `insert into public.products (category_id, name, slug, price_mga, status, cover_image_url)
       values ($1, 'Ancien produit', 'ancien-produit', 5000, 'draft', 'https://example.supabase.co/legacy.jpg')
       returning id`,
      [legacyCategoryId],
    );
    const legacyProductId = legacyProduct.rows[0]?.id;
    assert.ok(legacyProductId);

    await db.exec(readFileSync(path.join(migrationsDir, publishingMigration), "utf8"));
    for (const file of migrations.slice(publishingIndex + 1)) {
      await db.exec(readFileSync(path.join(migrationsDir, file), "utf8"));
    }
    const legacyImages = await db.query<{ url: string }>(
      "select url from public.product_images where product_id = $1",
      [legacyProductId],
    );
    assert.deepEqual(
      legacyImages.rows.map((row) => row.url),
      ["https://example.supabase.co/legacy.jpg"],
    );

    await db.query(
      `insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data)
       values ($1, 'admin@opta.test', '{"display_name":"Admin Test"}', '{"role":"admin"}'),
              ($2, 'client@opta.test', '{"display_name":"Client Test"}', '{}')`,
      [adminId, customerId],
    );

    const profiles = await db.query<{ role: string }>(
      "select role from public.profiles order by email",
    );
    assert.deepEqual(
      profiles.rows.map((row) => row.role),
      ["admin", "customer"],
    );

    await actAs(db, adminId, "authenticated");

    const permission = await db.query<{ allowed: boolean }>(
      "select public.has_admin_permission('products.write') as allowed",
    );
    assert.equal(permission.rows[0]?.allowed, true);

    const category = await db.query<{ id: string }>(
      "select * from public.admin_upsert_category(null, 'Fournitures', 'fournitures', 'Fournitures scolaires', 1, true)",
    );
    const categoryId = category.rows[0]?.id;
    assert.ok(categoryId);

    const photoOne = "products/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.jpg";
    const photoTwo = "products/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb.webp";
    const orphanPhoto = "products/cccccccc-cccc-4ccc-8ccc-cccccccccccc.jpg";
    const created = await db.query<{
      id: string;
      slug: string;
      price_mga: number;
      compare_at_price_mga: number | null;
      discount_percent: number;
      stock_quantity: number;
      status: string;
      cover_image_url: string | null;
    }>(
      `select * from public.admin_save_product(
        null, 'Kit scolaire CM2', '', 'Un kit complet pour la rentrée.', null,
        $1, 'kit', 'made_in_madagascar', 10000, 10, 0, 'published',
        $2::jsonb,
        '[{"name":"Taille M","sku":"CM2-M","stock_quantity":3},{"name":"Taille L","sku":"CM2-L","stock_quantity":4}]'::jsonb,
        1
      )`,
      [
        categoryId,
        JSON.stringify([{ url: photoOne }, { url: photoTwo }]),
      ],
    );
    const product = created.rows[0];
    assert.ok(product);
    assert.equal(product.slug, "kit-scolaire-cm2");
    assert.equal(Number(product.price_mga), 9000);
    assert.equal(Number(product.compare_at_price_mga), 10000);
    assert.equal(Number(product.discount_percent), 10);
    assert.equal(Number(product.stock_quantity), 7);
    assert.equal(product.status, "published");

    const detail = await db.query<{
      detail: {
        images: Array<{ id: string; url: string; is_cover: boolean; sort_order: number }>;
        variants: unknown[];
      };
    }>("select public.admin_get_product($1) as detail", [product.id]);
    assert.equal(detail.rows[0]?.detail.images.length, 2);
    assert.equal(detail.rows[0]?.detail.variants.length, 2);
    const images = detail.rows[0]?.detail.images ?? [];
    assert.equal(images[0]?.is_cover, false);
    assert.equal(images[1]?.is_cover, true);
    assert.equal(images[1]?.url, photoTwo);
    assert.equal(product.cover_image_url, `/media/${images[1]?.id}`);

    const bucket = await db.query<{ public: boolean }>(
      "select public from storage.buckets where id = 'product-images'",
    );
    assert.equal(bucket.rows[0]?.public, false);
    await db.query(
      `insert into storage.objects (bucket_id, name)
       values ('product-images', $1), ('product-images', $2), ('product-images', $3)`,
      [photoOne, photoTwo, orphanPhoto],
    );

    await actAs(db, customerId, "authenticated");
    const customerPermission = await db.query<{ allowed: boolean }>(
      "select public.has_admin_permission('products.write') as allowed",
    );
    assert.equal(customerPermission.rows[0]?.allowed, false);
    const customerProfiles = await db.query<{ count: number }>(
      "select count(*)::int as count from public.profiles",
    );
    assert.equal(customerProfiles.rows[0]?.count, 1);
    await assert.rejects(
      db.query(
        `select public.admin_save_product(null, 'Produit interdit', '', 'Description', null,
          $1, 'individual', 'to_confirm', 1000, 0, 1, 'published', '[]'::jsonb, '[]'::jsonb)`,
        [categoryId],
      ),
    );
    await assert.rejects(
      db.query(
        "insert into storage.objects (bucket_id, name) values ('product-images', 'products/test/customer.jpg')",
      ),
    );

    await actAs(db, null, "anon");
    const publicProducts = await db.query<{
      count: number;
      stock_quantity: number;
      published_at: string | null;
    }>(
      "select count(*)::int as count, min(stock_quantity) as stock_quantity, min(published_at::text)::timestamptz as published_at from public.products where status = 'published'",
    );
    const publicImages = await db.query<{ count: number }>(
      "select count(*)::int as count from public.product_images",
    );
    const publicVariants = await db.query<{ count: number }>(
      "select count(*)::int as count from public.product_variants",
    );
    const publicVariantStock = await db.query<{ minimum: number }>(
      "select min(stock_quantity)::int as minimum from public.product_variants",
    );
    const publicStorageObjects = await db.query<{ count: number }>(
      "select count(*)::int as count from storage.objects where bucket_id = 'product-images'",
    );
    assert.equal(publicProducts.rows[0]?.count, 1);
    assert.equal(Number(publicProducts.rows[0]?.stock_quantity), 7);
    assert.ok(publicProducts.rows[0]?.published_at);
    assert.equal(publicImages.rows[0]?.count, 2);
    assert.equal(publicVariants.rows[0]?.count, 2);
    assert.equal(publicVariantStock.rows[0]?.minimum, 3);
    assert.equal(publicStorageObjects.rows[0]?.count, 2);
    await assert.rejects(
      db.query(
        "insert into public.products (name, slug, status) values ('Interdit', 'interdit', 'published')",
      ),
    );

    await actAs(db, adminId, "authenticated");
    await assert.rejects(
      db.query(
        `select public.admin_save_product(
          $1, 'Kit scolaire CM2', '', 'Un kit complet pour la rentrée.', null,
          $2, 'kit', 'made_in_madagascar', 10000, 10, 0, 'published',
          $3::jsonb, '[]'::jsonb, 0
        )`,
        [product.id, categoryId, JSON.stringify([{ url: photoOne }])],
      ),
    );

    const updatedImage = images[0];
    assert.ok(updatedImage);
    const updatedImagePayload = JSON.stringify([
      { id: updatedImage.id, url: updatedImage.url },
    ]);
    const updated = await db.query<{
      status: string;
      stock_quantity: number;
      price_mga: number;
      discount_percent: number;
      cover_image_url: string | null;
    }>(
      `select * from public.admin_save_product(
        $1, 'Kit scolaire CM2 - édition', '', 'Description mise à jour.', 'Accroche courte',
        $2, 'kit', 'made_in_madagascar', 12000, 0, 12, null,
        $3::jsonb, '[]'::jsonb, 0
      )`,
      [product.id, categoryId, updatedImagePayload],
    );
    assert.equal(updated.rows[0]?.status, "published");
    assert.equal(Number(updated.rows[0]?.stock_quantity), 12);
    assert.equal(Number(updated.rows[0]?.price_mga), 12000);
    assert.equal(Number(updated.rows[0]?.discount_percent), 0);
    assert.equal(updated.rows[0]?.cover_image_url, `/media/${updatedImage.id}`);
    const preservedImage = await db.query<{ id: string; product_id: string }>(
      "select id, product_id from public.product_images where id = $1",
      [updatedImage.id],
    );
    assert.equal(preservedImage.rows[0]?.id, updatedImage.id);
    assert.equal(preservedImage.rows[0]?.product_id, product.id);

    const withVariant = await db.query<{ status: string; stock_quantity: number }>(
      `select * from public.admin_save_product(
        $1, 'Kit scolaire CM2 - édition', '', 'Description mise à jour.', null,
        $2, 'kit', 'made_in_madagascar', 12000, 0, 0, null,
        $3::jsonb, '[{"name":"Standard","stock_quantity":5}]'::jsonb, 0
      )`,
      [product.id, categoryId, updatedImagePayload],
    );
    assert.equal(withVariant.rows[0]?.status, "published");
    assert.equal(Number(withVariant.rows[0]?.stock_quantity), 5);

    await db.query(
      "select public.admin_set_product_status($1, 'approved', 'Test de dépublication')",
      [product.id],
    );
    await actAs(db, null, "anon");
    const unpublished = await db.query<{ count: number }>(
      "select count(*)::int as count from public.products where status = 'published'",
    );
    const unpublishedImages = await db.query<{ count: number }>(
      "select count(*)::int as count from public.product_images",
    );
    const unpublishedVariants = await db.query<{ count: number }>(
      "select count(*)::int as count from public.product_variants",
    );
    const unpublishedStorageObjects = await db.query<{ count: number }>(
      "select count(*)::int as count from storage.objects where bucket_id = 'product-images'",
    );
    assert.equal(unpublished.rows[0]?.count, 0);
    assert.equal(unpublishedImages.rows[0]?.count, 0);
    assert.equal(unpublishedVariants.rows[0]?.count, 0);
    assert.equal(unpublishedStorageObjects.rows[0]?.count, 0);

    await actAs(db, adminId, "authenticated");
    await assert.rejects(
      db.query("select public.admin_delete_product($1, false)", [product.id]),
    );
    await db.query("select public.admin_delete_product($1, true)", [product.id]);

    const deleted = await db.query<{ count: number }>(
      "select count(*)::int as count from public.products where id = $1",
      [product.id],
    );
    const orphanImages = await db.query<{ count: number }>(
      "select count(*)::int as count from public.product_images where product_id = $1",
      [product.id],
    );
    const orphanVariants = await db.query<{ count: number }>(
      "select count(*)::int as count from public.product_variants where product_id = $1",
      [product.id],
    );
    assert.equal(deleted.rows[0]?.count, 0);
    assert.equal(orphanImages.rows[0]?.count, 0);
    assert.equal(orphanVariants.rows[0]?.count, 0);

    // Demo isolation: flagged products can be distinguished and removed in bulk
    // without touching real products.
    await actAs(db, adminId, "authenticated");
    const realProduct = await db.query<{ id: string }>(
      `select * from public.admin_save_product(
        null, 'Produit réel test', 'produit-reel-test', 'Description réelle',
        null, $1, 'individual', 'to_confirm', 1000, 0, 3, 'published',
        '[]'::jsonb, '[]'::jsonb, null
      )`,
      [categoryId],
    );
    const demoProduct = await db.query<{ id: string }>(
      `select * from public.admin_save_product(
        null, 'Produit démo test', 'produit-demo-test', 'Description fictive',
        null, $1, 'individual', 'to_confirm', 2000, 0, 3, 'published',
        '[]'::jsonb, '[]'::jsonb, null
      )`,
      [categoryId],
    );
    const realProductId = realProduct.rows[0]?.id;
    const demoProductId = demoProduct.rows[0]?.id;
    assert.ok(realProductId);
    assert.ok(demoProductId);

    const flagged = await db.query<{ is_demo: boolean; is_featured: boolean }>(
      "select is_demo, is_featured from public.admin_set_product_flags($1, true, true)",
      [demoProductId],
    );
    assert.equal(flagged.rows[0]?.is_demo, true);
    assert.equal(flagged.rows[0]?.is_featured, true);

    await actAs(db, null, "anon");
    const publicFlags = await db.query<{ is_demo: boolean; is_featured: boolean }>(
      "select is_demo, is_featured from public.products where id = $1",
      [demoProductId],
    );
    assert.equal(publicFlags.rows[0]?.is_demo, true);
    assert.equal(publicFlags.rows[0]?.is_featured, true);

    await actAs(db, customerId, "authenticated");
    await assert.rejects(
      db.query("select public.admin_set_product_flags($1, false, false)", [realProductId]),
    );
    await assert.rejects(
      db.query("select public.admin_delete_demo_products(true)"),
    );

    await actAs(db, adminId, "authenticated");
    await assert.rejects(
      db.query("select public.admin_delete_demo_products(false)"),
    );
    const cleanup = await db.query<{
      result: { deleted_count: number; image_paths: string[] };
    }>("select public.admin_delete_demo_products(true) as result");
    assert.equal(cleanup.rows[0]?.result.deleted_count, 1);

    const remainingReal = await db.query<{ count: number }>(
      "select count(*)::int as count from public.products where id = $1",
      [realProductId],
    );
    const removedDemo = await db.query<{ count: number }>(
      "select count(*)::int as count from public.products where id = $1",
      [demoProductId],
    );
    assert.equal(remainingReal.rows[0]?.count, 1);
    assert.equal(removedDemo.rows[0]?.count, 0);
  } finally {
    await db.exec("reset role").catch(() => {});
    await db.close();
  }
});
