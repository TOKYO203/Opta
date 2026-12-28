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
