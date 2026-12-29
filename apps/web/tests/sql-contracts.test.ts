import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";

const migrationsUrl = new URL("../../../supabase/migrations/", import.meta.url);
const allMigrations = readdirSync(migrationsUrl)
  .filter((file) => file.endsWith(".sql"))
  .sort()
  .map((file) => ({
    file,
    sql: readFileSync(new URL(file, migrationsUrl), "utf8"),
  }));
const allMigrationSql = allMigrations.map((migration) => migration.sql).join("\n");

const reviewsMigration = readFileSync(
  new URL("../../../supabase/migrations/20261227170000_add_reviews_and_wishlist.sql", import.meta.url),
  "utf8",
);

const operationsMigration = readFileSync(
  new URL(
    "../../../supabase/migrations/20261227163000_add_partner_applications_and_operations.sql",
    import.meta.url,
  ),
  "utf8",
);

const adminMigration = readFileSync(
  new URL("../../../supabase/migrations/20261228130000_admin_backoffice.sql", import.meta.url),
  "utf8",
);

const publishingMigration = readFileSync(
  new URL("../../../supabase/migrations/20261228140000_product_publishing.sql", import.meta.url),
  "utf8",
);

const homeFeedMigration = readFileSync(
  new URL("../../../supabase/migrations/20261228150000_home_feed_publication.sql", import.meta.url),
  "utf8",
);

const productDetailMigration = readFileSync(
  new URL("../../../supabase/migrations/20261228160000_public_variant_stock.sql", import.meta.url),
  "utf8",
);

const orderRpcMigration = readFileSync(
  new URL("../../../supabase/migrations/20261228100000_create_authenticated_orders.sql", import.meta.url),
  "utf8",
);

const orderHistoryMigration = readFileSync(
  new URL("../../../supabase/migrations/20261228170000_order_history_owner_access.sql", import.meta.url),
  "utf8",
);

const sellerSpaceMigration = readFileSync(
  new URL("../../../supabase/migrations/20261228180000_seller_space.sql", import.meta.url),
  "utf8",
);

const sellerPublicationMigration = readFileSync(
  new URL("../../../supabase/migrations/20261228181000_seller_publication_orders.sql", import.meta.url),
  "utf8",
);

const deliveryMigration = readFileSync(
  new URL("../../../supabase/migrations/20261228190000_delivery_operations.sql", import.meta.url),
  "utf8",
);

const securityHardeningMigration = readFileSync(
  new URL("../../../supabase/migrations/20261228200000_security_hardening.sql", import.meta.url),
  "utf8",
);

test("public review reads use column grants and never expose auth user_id", () => {
  assert.doesNotMatch(reviewsMigration, /grant\s+select\s+on\s+public\.product_reviews/i);
  assert.match(
    reviewsMigration,
    /grant\s+select\s*\(id,\s*product_id,\s*user_name,\s*rating,\s*comment,\s*created_at\)\s*on\s+public\.product_reviews\s+to\s+anon,\s*authenticated/i,
  );
  assert.doesNotMatch(
    reviewsMigration,
    /grant\s+select\s*\([^)]*user_id[^)]*\)\s*on\s+public\.product_reviews/i,
  );
  assert.doesNotMatch(reviewsMigration, /grant\s+insert\s+on\s+public\.product_reviews/i);
});

test("all operational tables have RLS enabled", () => {
  const tables = [
    "seller_applications",
    "courier_applications",
    "seller_profiles",
    "product_submissions",
    "quality_checks",
    "orders",
    "order_items",
    "refunds",
    "delivery_missions",
    "audit_events",
  ];

  for (const table of tables) {
    assert.match(
      operationsMigration,
      new RegExp(`alter table public\\.${table} enable row level security`, "i"),
      `Missing RLS for ${table}`,
    );
  }
});

test("the admin back-office creates profiles with owner and admin-only reads", () => {
  assert.match(adminMigration, /create table if not exists public\.profiles/i);
  assert.match(adminMigration, /alter table public\.profiles enable row level security/i);
  assert.match(adminMigration, /Users can read their own profile/i);
  assert.match(adminMigration, /Admins can read every profile/i);
  assert.match(adminMigration, /grant select \(id, email, display_name, role, seller_profile_id, courier_application_id, created_at, updated_at\)/i);
});

test("every admin mutation checks a permission and writes an audit event", () => {
  const mutations = [
    "admin_set_product_status",
    "admin_upsert_category",
    "admin_update_user_profile",
    "admin_update_partner_application",
  ];

  for (const name of mutations) {
    const start = adminMigration.indexOf(`create or replace function public.${name}(`);
    assert.notEqual(start, -1, `Missing admin mutation ${name}`);
    const end = adminMigration.indexOf("$$;", start);
    assert.notEqual(end, -1, `Unterminated admin mutation ${name}`);
    const body = adminMigration.slice(start, end);
    assert.match(body, /has_admin_permission\(/, `${name} must check a permission`);
    assert.match(body, /admin_log_event\(/, `${name} must write an audit event`);
  }
});

test("the admin server helper never references a service-role key", () => {
  const source = readFileSync(
    new URL("../app/lib/admin.server.ts", import.meta.url),
    "utf8",
  );
  assert.doesNotMatch(source, /service_role|SERVICE_ROLE/i);
});

test("product publishing protects photos and variants with RLS and public read policies", () => {
  assert.match(publishingMigration, /create table if not exists public\.product_images/i);
  assert.match(publishingMigration, /create table if not exists public\.product_variants/i);
  assert.match(publishingMigration, /alter table public\.product_images enable row level security/i);
  assert.match(publishingMigration, /alter table public\.product_variants enable row level security/i);
  assert.match(publishingMigration, /Public can read images of published products/i);
  assert.match(publishingMigration, /Public can read variants of published products/i);
  assert.doesNotMatch(publishingMigration, /grant\s+insert\s+on\s+public\.product_images/i);
  assert.doesNotMatch(publishingMigration, /grant\s+insert\s+on\s+public\.product_variants/i);
  assert.match(
    publishingMigration,
    /grant select \(id, product_id, name, sort_order\)\s+on public\.product_variants to anon, authenticated/i,
  );
  assert.match(
    publishingMigration,
    /grant select \(id, product_id, url, alt_text, sort_order, is_cover\)\s+on public\.product_images to anon, authenticated/i,
  );
});

test("product publishing RPCs are permission-checked, audited and status-controlled", () => {
  for (const name of ["admin_save_product", "admin_get_product", "admin_delete_product"]) {
    const start = publishingMigration.indexOf(`create or replace function public.${name}(`);
    assert.notEqual(start, -1, `Missing product RPC ${name}`);
    const end = publishingMigration.indexOf("$$;", start);
    assert.notEqual(end, -1, `Unterminated product RPC ${name}`);
    const body = publishingMigration.slice(start, end);
    assert.match(body, /has_admin_permission\(/, `${name} must check a permission`);
  }

  const saveStart = publishingMigration.indexOf("create or replace function public.admin_save_product(");
  const saveEnd = publishingMigration.indexOf("$$;", saveStart);
  const saveBody = publishingMigration.slice(saveStart, saveEnd);
  assert.match(saveBody, /v_status not in \('draft', 'in_review', 'needs_changes', 'approved', 'published', 'suspended', 'archived'\)/);
  assert.match(saveBody, /admin_log_event\(/);
  assert.match(saveBody, /compare_at_price_mga/);
  assert.match(saveBody, /p_cover_index/);
  assert.match(saveBody, /jsonb_typeof\(image\.value->'url'\)/);
  assert.match(saveBody, /existing\.product_id = p_id/);
  assert.match(saveBody, /image file is already attached to a product/);

  const deleteStart = publishingMigration.indexOf("create or replace function public.admin_delete_product(");
  const deleteEnd = publishingMigration.indexOf("$$;", deleteStart);
  const deleteBody = publishingMigration.slice(deleteStart, deleteEnd);
  assert.match(deleteBody, /p_confirmed is not true/);
  assert.match(deleteBody, /product_deleted/);
});

test("product photo storage is restricted to administrators", () => {
  assert.match(publishingMigration, /insert into storage\.buckets/i);
  assert.match(publishingMigration, /'product-images'/);
  assert.match(publishingMigration, /set public = false/i);
  assert.match(publishingMigration, /is_published_product_image/i);
  assert.match(publishingMigration, /Admins can upload product images/i);
  assert.match(publishingMigration, /Admins can update product images/i);
  assert.match(publishingMigration, /Admins can delete product images/i);
  assert.match(publishingMigration, /Public can read published product image objects/i);
  assert.match(publishingMigration, /has_admin_permission\('products\.write'\)/);
  assert.match(
    publishingMigration,
    /array\['image\/jpeg', 'image\/png', 'image\/webp', 'image\/avif'\]/i,
  );
  assert.doesNotMatch(publishingMigration, /image\/svg|image\/html|application\/javascript/i);
});

test("home feed migration exposes only the public publication metadata", () => {
  assert.match(
    homeFeedMigration,
    /grant select \(published_at, stock_quantity\)\s+on public\.products to anon, authenticated/i,
  );
  assert.match(homeFeedMigration, /products_public_feed_idx/i);
  assert.doesNotMatch(homeFeedMigration, /grant select on table public\.products/i);
});

test("product detail migration exposes only public variant availability", () => {
  assert.match(
    productDetailMigration,
    /grant select \(stock_quantity\)\s+on public\.product_variants to anon, authenticated/i,
  );
  assert.doesNotMatch(productDetailMigration, /grant select .*sku/i);
  assert.doesNotMatch(productDetailMigration, /grant select on table public\.product_variants/i);
});

test("the order RPC is server-authoritative, locked, idempotent and audited", () => {
  assert.match(orderRpcMigration, /create or replace function public\.create_authenticated_order\(/i);
  assert.match(orderRpcMigration, /security definer/i);
  assert.match(orderRpcMigration, /set search_path = ''/i);
  assert.match(orderRpcMigration, /auth\.uid\(\)/i);
  assert.match(orderRpcMigration, /pg_advisory_xact_lock\(/i);
  assert.match(orderRpcMigration, /for update/i);
  assert.match(orderRpcMigration, /p\.status = 'published'/i);
  assert.match(orderRpcMigration, /v_product\.price_mga::numeric \* v_item\.quantity/i);
  assert.match(orderRpcMigration, /v_product\.stock_quantity < v_item\.quantity/i);
  assert.match(orderRpcMigration, /update public\.products\s+set stock_quantity = stock_quantity - v_item\.quantity/i);
  assert.match(orderRpcMigration, /insert into public\.order_items/i);
  assert.match(orderRpcMigration, /insert into public\.audit_events/i);
  assert.match(orderRpcMigration, /order_created/);
  assert.doesNotMatch(orderRpcMigration, /p_(price|total|unit_price)/i);
  assert.match(orderRpcMigration, /revoke all on function public\.create_authenticated_order\([^)]*\)\s+from public, anon/i);
  assert.match(orderRpcMigration, /grant execute on function public\.create_authenticated_order\([^)]*\)\s+to authenticated/i);
});

test("order history policies expose only owner-scoped reads", () => {
  assert.match(orderHistoryMigration, /grant select on table public\.orders, public\.order_items to authenticated/i);
  assert.match(orderHistoryMigration, /Owners can read their orders/i);
  assert.match(orderHistoryMigration, /using \(user_id = \(select auth\.uid\(\)\)\)/i);
  assert.match(orderHistoryMigration, /Owners can read their order items/i);
  assert.match(orderHistoryMigration, /o\.user_id = \(select auth\.uid\(\)\)/i);
  assert.doesNotMatch(orderHistoryMigration, /for insert|for update|for delete/i);
});

test("seller ownership is protected by grants and RLS policies", () => {
  assert.match(sellerSpaceMigration, /add column if not exists applicant_user_id/i);
  assert.match(sellerSpaceMigration, /Anon can submit seller applications/i);
  assert.match(sellerSpaceMigration, /Authenticated can submit their seller application/i);
  assert.match(sellerSpaceMigration, /Users can read their seller application/i);
  assert.match(sellerSpaceMigration, /Sellers can read their own seller profile/i);
  assert.match(sellerSpaceMigration, /Sellers can read their own submissions/i);
  assert.match(sellerSpaceMigration, /Sellers can read checks for their submissions/i);
  assert.match(sellerSpaceMigration, /Sellers can read their own submission images/i);
  assert.match(sellerSpaceMigration, /Admins can read submission images/i);
  assert.match(sellerSpaceMigration, /current_seller_profile_id\(\)/i);
  assert.match(sellerPublicationMigration, /Sellers can read their own order items/i);
});

test("seller RPCs only modify the current seller's own records", () => {
  const names = [
    "seller_update_profile",
    "seller_save_submission",
    "seller_add_submission_image",
    "seller_remove_submission_image",
    "seller_submit_submission",
  ];
  for (const name of names) {
    const start = sellerSpaceMigration.indexOf(`create or replace function public.${name}(`);
    assert.notEqual(start, -1, `Missing seller RPC ${name}`);
    const end = sellerSpaceMigration.indexOf("$$;", start);
    const body = sellerSpaceMigration.slice(start, end);
    assert.match(body, /current_seller_profile_id\(\)/i, `${name} must scope to the current seller`);
    assert.match(body, /security definer/i, `${name} must be a controlled definer`);
    assert.match(body, /set search_path = ''/i, `${name} must pin an empty search_path`);
    assert.match(body, /raise exception/i, `${name} must fail closed`);
    assert.doesNotMatch(body, /update public\.profiles|insert into public\.profiles/i, `${name} must not change roles`);
  }
  assert.match(sellerSpaceMigration, /revoke all on function public\.seller_update_profile/i);
  assert.match(sellerSpaceMigration, /grant execute on function public\.seller_save_submission/i);
});

test("seller publication requires administrative approval and is tied to its seller", () => {
  const start = sellerPublicationMigration.indexOf(
    "create or replace function public.admin_review_product_submission(",
  );
  assert.notEqual(start, -1);
  const end = sellerPublicationMigration.indexOf("$$;", start);
  const body = sellerPublicationMigration.slice(start, end);
  assert.match(body, /has_admin_permission\('products\.write'\)/i);
  assert.match(body, /insert into public\.quality_checks/i);
  assert.match(body, /status = 'published'/i);
  assert.match(body, /seller_profile_id/i);
  assert.match(body, /insert into public\.products/i);
  assert.match(body, /insert into public\.product_images/i);
  assert.match(body, /product_submission_approved/i);
  assert.match(sellerPublicationMigration, /revoke all on function public\.admin_review_product_submission/i);
});

test("seller order view never exposes buyer identity or address", () => {
  const start = sellerPublicationMigration.indexOf("create or replace function public.seller_list_orders(");
  assert.notEqual(start, -1);
  const end = sellerPublicationMigration.indexOf("$$;", start);
  const body = sellerPublicationMigration.slice(start, end);
  assert.match(body, /seller_profile_id/i);
  assert.match(body, /public\.current_seller_profile_id\(\)/i);
  assert.doesNotMatch(body, /customer_name|customer_phone|delivery_address/i);
  assert.match(sellerPublicationMigration, /product_id, seller_profile_id/i);
  assert.match(sellerPublicationMigration, /v_product\.seller_profile_id/i);
});

test("courier accounts and missions are owner-scoped", () => {
  assert.match(deliveryMigration, /add column if not exists applicant_user_id/i);
  assert.match(deliveryMigration, /Anon can submit courier applications/i);
  assert.match(deliveryMigration, /Authenticated can submit their courier application/i);
  assert.match(deliveryMigration, /Users can read their courier application/i);
  assert.match(deliveryMigration, /Couriers can read their own missions/i);
  assert.match(deliveryMigration, /current_courier_application_id\(\)/i);
  assert.match(deliveryMigration, /courier_applications_link_applicant/i);
  assert.match(deliveryMigration, /p\.role = 'courier'/i);
  assert.match(deliveryMigration, /public\.profiles\.role = 'admin'/i);
  assert.match(deliveryMigration, /revoke all on function public\.courier_list_missions/i);
  assert.match(deliveryMigration, /grant execute on function public\.courier_update_profile/i);
});

test("order transitions are permission-checked, constrained and persisted", () => {
  assert.match(deliveryMigration, /'orders\.write'/i);
  const transitionStart = deliveryMigration.indexOf(
    "create or replace function public.admin_transition_order_status(",
  );
  assert.notEqual(transitionStart, -1);
  const transitionBody = deliveryMigration.slice(
    transitionStart,
    deliveryMigration.indexOf("$$;", transitionStart),
  );
  assert.match(transitionBody, /security definer/i);
  assert.match(transitionBody, /has_admin_permission\('orders\.write'\)/i);
  assert.match(transitionBody, /Invalid order status transition/i);
  assert.match(transitionBody, /A reason is required for this transition/i);
  assert.match(transitionBody, /update public\.orders/i);
  assert.match(transitionBody, /admin_log_event/i);
  assert.match(deliveryMigration, /create table if not exists public\.order_status_history/i);
  assert.match(deliveryMigration, /create trigger orders_record_status_history/i);
  assert.match(deliveryMigration, /after insert or update of status on public\.orders/i);
  assert.match(deliveryMigration, /Admins can read order status history/i);
  assert.match(deliveryMigration, /revoke all on function public\.admin_transition_order_status/i);
});

test("courier missions are assigned and advanced only by authorised owners", () => {
  const assignStart = deliveryMigration.indexOf(
    "create or replace function public.admin_assign_delivery_mission(",
  );
  assert.notEqual(assignStart, -1);
  const assignBody = deliveryMigration.slice(
    assignStart,
    deliveryMigration.indexOf("$$;", assignStart),
  );
  assert.match(assignBody, /has_admin_permission\('orders\.write'\)/i);
  assert.match(assignBody, /has_admin_permission\('couriers\.write'\)/i);
  assert.match(assignBody, /An approved courier application is required/i);
  assert.match(assignBody, /Courier account is not linked/i);
  assert.match(assignBody, /p\.role = 'courier'/i);
  assert.match(assignBody, /active mission cannot be reassigned/i);
  assert.match(assignBody, /admin_log_event/i);

  const updateStart = deliveryMigration.indexOf(
    "create or replace function public.courier_update_mission_status(",
  );
  assert.notEqual(updateStart, -1);
  const updateBody = deliveryMigration.slice(
    updateStart,
    deliveryMigration.indexOf("$$;", updateStart),
  );
  assert.match(updateBody, /current_courier_application_id\(\)/i);
  assert.match(updateBody, /Mission not found/i);
  assert.match(updateBody, /Invalid mission status transition/i);
  assert.match(updateBody, /for update/i);
  assert.match(updateBody, /set_config\('app\.order_transition_source', 'courier'/i);
  assert.match(deliveryMigration, /revoke all on function public\.admin_assign_delivery_mission/i);
  assert.match(deliveryMigration, /revoke all on function public\.courier_update_mission_status/i);
});

test("delivery operations do not invent fees or payment amounts", () => {
  assert.doesNotMatch(deliveryMigration, /delivery_fee|shipping_fee|delivery_price/i);
  assert.doesNotMatch(deliveryMigration, /cod_collected_mga\s*=/i);
  assert.doesNotMatch(deliveryMigration, /set status\s*=\s*'payment_received'/i);
});

test("every public table created by migrations has row-level security enabled", () => {
  const tables = new Set<string>();
  for (const migration of allMigrations) {
    const pattern = /create\s+table\s+(?:if\s+not\s+exists\s+)?public\.([a-z0-9_]+)/gi;
    for (const match of migration.sql.matchAll(pattern)) {
      if (match[1]) tables.add(match[1].toLowerCase());
    }
  }
  assert.ok(tables.size > 15, "the audit should find all operational tables");
  for (const table of tables) {
    assert.match(
      allMigrationSql,
      new RegExp(`alter\\s+table\\s+public\\.${table}\\s+enable\\s+row\\s+level\\s+security`, "i"),
      `Missing RLS for public.${table}`,
    );
  }
});

test("every security-definer function pins an explicit search_path", () => {
  for (const migration of allMigrations) {
    const pattern = /create\s+or\s+replace\s+function\s+public\.([a-z0-9_]+)\s*\(/gi;
    for (const match of migration.sql.matchAll(pattern)) {
      const start = match.index ?? 0;
      const end = migration.sql.indexOf("$$;", start);
      assert.notEqual(end, -1, `Unterminated function body in ${migration.file}`);
      const block = migration.sql.slice(start, end + 3);
      if (/security\s+definer/i.test(block)) {
        assert.match(
          block,
          /set\s+search_path\s*=/i,
          `${migration.file} defines security-definer ${match[1]} without search_path`,
        );
      }
    }
  }
});

test("no mutating public function is granted to anon or public", () => {
  const grantedToAnon: string[] = [];
  for (const migration of allMigrations) {
    const pattern = /grant\s+execute\s+on\s+function\s+public\.([a-z0-9_]+)\s*\([^)]*\)\s+to\s+([^;]+);/gi;
    for (const match of migration.sql.matchAll(pattern)) {
      const grantee = (match[2] ?? "").toLowerCase();
      if (grantee.includes("anon") || grantee.includes("public")) {
        grantedToAnon.push((match[1] ?? "").toLowerCase());
      }
    }
  }
  assert.deepEqual(grantedToAnon.sort(), [
    "is_published_product_image",
    "public_seller_display_name",
  ]);
});

test("security-definer trigger functions are not exposed as RPCs", () => {
  const hardening = allMigrations.find(
    (migration) => migration.file === "20261228210000_harden_trigger_function_grants.sql",
  )?.sql;
  assert.ok(hardening, "trigger-function hardening migration must exist");
  for (const name of [
    "courier_applications_link_applicant",
    "handle_auth_user_profile",
    "orders_record_status_history",
    "seller_profiles_fill_from_application",
    "seller_profiles_link_applicant",
  ]) {
    assert.match(
      hardening,
      new RegExp(
        `revoke\\s+all\\s+on\\s+function\\s+public\\.${name}\\(\\)\\s+from\\s+public,\\s*anon,\\s*authenticated`,
        "i",
      ),
    );
  }
  const demoMigration = allMigrations.find(
    (migration) => migration.file === "20261229130000_marketplace_demo_catalogue.sql",
  )?.sql;
  assert.ok(demoMigration, "marketplace demo migration must exist");
  assert.match(
    demoMigration,
    /revoke\s+all\s+on\s+function\s+public\.prevent_demo_product_order\(\)\s+from\s+public,\s*anon,\s*authenticated/i,
  );
});

test("seller image deletion protection is independent of product publication RLS", () => {
  assert.match(securityHardeningMigration, /create or replace function public\.is_any_product_image_path/i);
  assert.match(securityHardeningMigration, /security definer/i);
  assert.match(securityHardeningMigration, /set search_path = ''/i);
  assert.match(securityHardeningMigration, /not public\.is_any_product_image_path\(name\)/i);
  assert.match(
    securityHardeningMigration,
    /revoke all on function public\.is_any_product_image_path\(text\) from public, anon/i,
  );
});
