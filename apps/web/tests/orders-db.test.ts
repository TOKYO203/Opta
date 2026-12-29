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
const customerId = "11111111-1111-4111-8111-111111111111";
const otherCustomerId = "22222222-2222-4222-8222-222222222222";
const categoryId = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const productA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const productB = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const draftProduct = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const lastItemProduct = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const firstKey = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";
const secondKey = "ffffffff-ffff-4fff-8fff-ffffffffffff";
const thirdKey = "11111111-1111-4111-8111-111111111112";
const fourthKey = "11111111-1111-4111-8111-111111111113";
const demoKey = "11111111-1111-4111-8111-111111111114";
const demoProduct = "99999999-9999-4999-8999-999999999999";

async function actAs(db: PGlite, userId: string | null, role: "authenticated" | "anon") {
  await db.exec("reset role");
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [userId ?? ""]);
  await db.exec(`set role ${role}`);
}

async function createOrder(
  db: PGlite,
  idempotencyKey: string,
  items: Array<{ product_id: string; quantity: number }>,
) {
  return db.query<{
    order_id: string;
    order_reference: string;
    total_mga: number | string;
  }>(
    `select *
     from public.create_authenticated_order(
       'Client Test', '+261340000000', 'Antananarivo centre', 'Antananarivo',
       $1::jsonb, $2::uuid
     )`,
    [JSON.stringify(items), idempotencyKey],
  );
}

test("orders are created transactionally, protect the last item and remain owner-only", async () => {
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

    await db.query(
      `insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data)
       values ($1, 'client@opta.test', '{"display_name":"Client Test"}', '{}'),
              ($2, 'autre@opta.test', '{"display_name":"Autre Client"}', '{}')`,
      [customerId, otherCustomerId],
    );
    await db.query(
      "insert into public.categories (id, name, slug) values ($1, 'Kits', 'kits')",
      [categoryId],
    );
    await db.query(
      `insert into public.products
         (id, category_id, name, slug, price_mga, stock_quantity, status, origin, product_type)
       values
         ($1, $4, 'Produit A', 'produit-a', 10000, 5, 'published', 'made_in_madagascar', 'individual'),
         ($2, $4, 'Produit B', 'produit-b', 2500, 2, 'published', 'to_confirm', 'kit'),
         ($3, $4, 'Brouillon interne', 'brouillon-interne', 500, 99, 'draft', 'to_confirm', 'individual')`,
      [productA, productB, draftProduct, categoryId],
    );

    await actAs(db, customerId, "authenticated");

    const first = await createOrder(db, firstKey, [
      { product_id: productA, quantity: 2 },
      { product_id: productB, quantity: 1 },
    ]);
    const order = first.rows[0];
    assert.ok(order);
    assert.equal(Number(order.total_mga), 22500);
    assert.match(order.order_reference, /^OPTA-[A-F0-9]{16}$/);

    const stock = await db.query<{ id: string; stock_quantity: number }>(
      "select id, stock_quantity from public.products where id in ($1, $2) order by id",
      [productA, productB],
    );
    assert.deepEqual(
      stock.rows.map((row) => ({ id: row.id, stock: row.stock_quantity })),
      [
        { id: productA, stock: 3 },
        { id: productB, stock: 1 },
      ],
    );

    const replay = await createOrder(db, firstKey, [
      { product_id: productA, quantity: 2 },
      { product_id: productB, quantity: 1 },
    ]);
    assert.equal(replay.rows[0]?.order_id, order.order_id);
    assert.equal(replay.rows[0]?.order_reference, order.order_reference);
    assert.equal(Number(replay.rows[0]?.total_mga), 22500);
    const stockAfterReplay = await db.query<{ id: string; stock_quantity: number }>(
      "select id, stock_quantity from public.products where id in ($1, $2) order by id",
      [productA, productB],
    );
    assert.deepEqual(
      stockAfterReplay.rows.map((row) => row.stock_quantity),
      [3, 1],
    );

    const ownOrders = await db.query<{ count: number; total: number }>(
      "select count(*)::int as count, sum(total_mga)::bigint as total from public.orders",
    );
    assert.equal(ownOrders.rows[0]?.count, 1);
    assert.equal(Number(ownOrders.rows[0]?.total), 22500);
    const ownItems = await db.query<{
      title_snapshot: string;
      unit_price_mga: number;
      quantity: number;
    }>(
      "select title_snapshot, unit_price_mga, quantity from public.order_items order by title_snapshot",
    );
    assert.deepEqual(
      ownItems.rows.map((row) => ({
        title: row.title_snapshot,
        price: Number(row.unit_price_mga),
        quantity: row.quantity,
      })),
      [
        { title: "Produit A", price: 10000, quantity: 2 },
        { title: "Produit B", price: 2500, quantity: 1 },
      ],
    );

    await actAs(db, otherCustomerId, "authenticated");
    const otherOrders = await db.query<{ count: number }>(
      "select count(*)::int as count from public.orders",
    );
    const otherItems = await db.query<{ count: number }>(
      "select count(*)::int as count from public.order_items",
    );
    assert.equal(otherOrders.rows[0]?.count, 0);
    assert.equal(otherItems.rows[0]?.count, 0);

    await actAs(db, customerId, "authenticated");
    await assert.rejects(
      () => createOrder(db, secondKey, [{ product_id: draftProduct, quantity: 1 }]),
      /A selected product is unavailable/i,
    );

    const pendingOrderCount = await db.query<{ count: number }>(
      "select count(*)::int as count from public.orders",
    );
    assert.equal(pendingOrderCount.rows[0]?.count, 1);

    await assert.rejects(
      () => createOrder(db, secondKey, [{ product_id: productB, quantity: 2 }]),
      /Insufficient stock for a selected product/i,
    );
    await assert.rejects(
      () => createOrder(db, secondKey, [{ product_id: productA, quantity: 0 }]),
      /Invalid cart item/i,
    );

    await assert.rejects(
      () => createOrder(db, secondKey, [
        { product_id: productA, quantity: 1 },
        { product_id: productB, quantity: 2 },
      ]),
      /Insufficient stock for a selected product/i,
    );
    const stockAfterFailure = await db.query<{ id: string; stock_quantity: number }>(
      "select id, stock_quantity from public.products where id in ($1, $2) order by id",
      [productA, productB],
    );
    assert.deepEqual(
      stockAfterFailure.rows.map((row) => row.stock_quantity),
      [3, 1],
      "a failed multi-line order must not partially decrement stock",
    );

    await db.exec("reset role");
    await db.query(
      `insert into public.products
         (id, category_id, name, slug, price_mga, stock_quantity, status, origin, product_type)
       values ($1, $2, 'Dernier article', 'dernier-article', 5000, 1, 'published', 'made_in_madagascar', 'individual')`,
      [lastItemProduct, categoryId],
    );
    await actAs(db, customerId, "authenticated");
    const lastItem = await createOrder(db, thirdKey, [
      { product_id: lastItemProduct, quantity: 1 },
    ]);
    assert.ok(lastItem.rows[0]?.order_id);

    await actAs(db, otherCustomerId, "authenticated");
    await assert.rejects(
      () => createOrder(db, fourthKey, [
        { product_id: lastItemProduct, quantity: 1 },
      ]),
      /Insufficient stock for a selected product/i,
    );
    await db.exec("reset role");
    await db.query(
      `insert into public.products
         (id, category_id, name, slug, price_mga, stock_quantity, status, origin, product_type, is_demo)
       values ($1, $2, 'Produit démo', 'produit-demo', 7000, 5, 'published', 'to_confirm', 'individual', true)`,
      [demoProduct, categoryId],
    );
    const lastItemState = await db.query<{ stock_quantity: number; order_lines: number }>(
      `select p.stock_quantity::int as stock_quantity,
              (select count(*)::int from public.order_items oi where oi.product_id = p.id) as order_lines
       from public.products p where p.id = $1`,
      [lastItemProduct],
    );
    assert.equal(lastItemState.rows[0]?.stock_quantity, 0);
    assert.equal(lastItemState.rows[0]?.order_lines, 1);
    const orderCount = await db.query<{ count: number }>(
      "select count(*)::int as count from public.orders",
    );
    assert.equal(orderCount.rows[0]?.count, 2);

    await actAs(db, customerId, "authenticated");
    await assert.rejects(
      () => createOrder(db, demoKey, [{ product_id: demoProduct, quantity: 1 }]),
      /démonstration/i,
    );
    await db.exec("reset role");
    const demoState = await db.query<{ stock_quantity: number; order_lines: number }>(
      `select p.stock_quantity::int as stock_quantity,
              (select count(*)::int from public.order_items oi where oi.product_id = p.id) as order_lines
       from public.products p where p.id = $1`,
      [demoProduct],
    );
    assert.equal(demoState.rows[0]?.stock_quantity, 5);
    assert.equal(demoState.rows[0]?.order_lines, 0);

    await actAs(db, customerId, "anon");
    await assert.rejects(
      () => createOrder(db, secondKey, [{ product_id: productA, quantity: 1 }]),
      /permission denied/i,
    );
  } finally {
    await db.exec("reset role").catch(() => {});
    await db.close();
  }
});
