import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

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
