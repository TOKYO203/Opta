import assert from "node:assert/strict";
import test from "node:test";
import {
  loadCataloguePage,
  loadHomeFeed,
  loadMarketplaceHome,
} from "../app/lib/supabase.ts";

const env = {
  SUPABASE_URL: "https://example.supabase.co",
  SUPABASE_ANON_KEY: "publishable-test-key",
};

test("loadHomeFeed reports missing Supabase configuration", async (t) => {
  const fetchMock = t.mock.method(globalThis, "fetch", async () => {
    throw new Error("fetch should not be called");
  });

  const result = await loadHomeFeed({}, {
    search: "",
    categorySlug: "",
    sort: "recent",
    page: 1,
  });

  assert.equal(result.configured, false);
  assert.equal(result.error, null);
  assert.deepEqual(result.products, []);
  assert.equal(fetchMock.mock.callCount(), 0);
});

test("loadHomeFeed reads published products with filters, sorting and count", async (t) => {
  const requestedUrls: string[] = [];
  t.mock.method(globalThis, "fetch", async (input: string | URL | Request) => {
    const url = String(input);
    requestedUrls.push(url);
    if (url.includes("/rest/v1/categories?")) {
      return new Response(
        JSON.stringify([
          { id: "cat-1", name: "Kits", slug: "kits", description: null, sort_order: 1, is_active: true },
          { id: "cat-2", name: "Archives", slug: "archives", description: null, sort_order: 2, is_active: false },
        ]),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    }
    if (url.includes("/rest/v1/products?")) {
      return new Response(
        JSON.stringify([
          {
            id: "prod-1",
            category_id: "cat-1",
            name: "Kit scolaire",
            slug: "kit-scolaire",
            short_description: "Kit de test",
            description: "Description complète",
            product_type: "kit",
            origin: "to_confirm",
            price_mga: 15000,
            compare_at_price_mga: 18000,
            discount_percent: 17,
            currency: "MGA",
            cover_image_url: "/media/image-1",
            stock_quantity: 3,
            published_at: "2026-12-28T10:00:00Z",
          },
        ]),
        {
          status: 200,
          headers: {
            "content-type": "application/json",
            "content-range": "9-17/21",
          },
        },
      );
    }
    throw new Error(`Unexpected URL: ${url}`);
  });

  const result = await loadHomeFeed(env, {
    search: "kit (2026)",
    categorySlug: "kits",
    sort: "recent",
    page: 2,
  });

  assert.equal(result.configured, true);
  assert.equal(result.error, null);
  assert.equal(result.total, 21);
  assert.equal(result.page, 2);
  assert.equal(result.totalPages, 3);
  assert.equal(result.search, "kit 2026");
  assert.equal(result.categorySlug, "kits");
  assert.equal(result.categories.length, 2);
  assert.equal(result.products[0]?.available, true);
  assert.equal("stock_quantity" in (result.products[0] ?? {}), false);

  const productsQuery = requestedUrls.find((url) => url.includes("/rest/v1/products?"));
  assert.match(productsQuery ?? "", /status=eq\.published/);
  assert.match(productsQuery ?? "", /category_id=eq\.cat-1/);
  assert.match(productsQuery ?? "", /limit=9/);
  assert.match(productsQuery ?? "", /offset=9/);
  assert.match(productsQuery ?? "", /order=published_at\.desc\.nullslast,id\.desc/);
  assert.match(productsQuery ?? "", /name\.ilike\.\*kit%202026\*/);
  assert.match(productsQuery ?? "", /short_description\.ilike\.\*kit%202026\*/);
  assert.match(productsQuery ?? "", /description\.ilike\.\*kit%202026\*/);
});

test("loadHomeFeed applies price sorting and ignores an unknown category", async (t) => {
  const requestedUrls: string[] = [];
  t.mock.method(globalThis, "fetch", async (input: string | URL | Request) => {
    const url = String(input);
    requestedUrls.push(url);
    if (url.includes("/rest/v1/categories?")) {
      return new Response(
        JSON.stringify([
          { id: "cat-1", name: "Kits", slug: "kits", description: null, sort_order: 1, is_active: true },
        ]),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    }
    if (url.includes("/rest/v1/products?")) {
      return new Response(JSON.stringify([]), {
        status: 200,
        headers: { "content-type": "application/json", "content-range": "*/0" },
      });
    }
    throw new Error(`Unexpected URL: ${url}`);
  });

  const result = await loadHomeFeed(env, {
    search: "",
    categorySlug: "inconnue",
    sort: "price-asc",
    page: 1,
  });

  assert.equal(result.configured, true);
  assert.equal(result.error, null);
  assert.equal(result.sort, "price-asc");
  assert.equal(result.categorySlug, "");
  assert.equal(result.totalPages, 0);
  const productsQuery = requestedUrls.find((url) => url.includes("/rest/v1/products?"));
  assert.match(productsQuery ?? "", /order=price_mga\.asc\.nullslast/);
  assert.doesNotMatch(productsQuery ?? "", /category_id=eq\./);
});

test("loadHomeFeed exposes an unavailable state when Supabase rejects a request", async (t) => {
  t.mock.method(console, "error", () => undefined);
  t.mock.method(globalThis, "fetch", async () => new Response("forbidden", { status: 403 }));

  const result = await loadHomeFeed(env, {
    search: "",
    categorySlug: "kits",
    sort: "price-asc",
    page: 1,
  });

  assert.equal(result.configured, true);
  assert.equal(result.error, "unavailable");
  assert.deepEqual(result.products, []);
  assert.equal(result.sort, "price-asc");
});

test("loadMarketplaceHome loads categories and product sections", async (t) => {
  const requestedUrls: string[] = [];
  t.mock.method(globalThis, "fetch", async (input: string | URL | Request) => {
    const url = String(input);
    requestedUrls.push(url);
    if (url.includes("/rest/v1/categories?")) {
      return new Response(
        JSON.stringify([
          { id: "cat-1", name: "Kits", slug: "kits", description: null, sort_order: 1, is_active: true },
        ]),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    }
    if (url.includes("/rest/v1/products?")) {
      return new Response(
        JSON.stringify([
          {
            id: "prod-1",
            category_id: "cat-1",
            name: "Kit démo",
            slug: "kit-demo",
            short_description: "Démo",
            description: "Description",
            product_type: "kit",
            origin: "to_confirm",
            price_mga: 15000,
            compare_at_price_mga: null,
            discount_percent: 0,
            currency: "MGA",
            cover_image_url: "https://opta.example/demo.jpg",
            stock_quantity: 3,
            published_at: "2026-12-28T10:00:00Z",
            status: "published",
            is_demo: true,
            is_featured: false,
            seller_profile_id: null,
          },
        ]),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    }
    throw new Error(`Unexpected URL: ${url}`);
  });

  const result = await loadMarketplaceHome(env);

  assert.equal(result.configured, true);
  assert.equal(result.error, null);
  assert.equal(result.newArrivals.length, 1);
  assert.equal(result.featured.length, 1);
  assert.equal(result.promotions.length, 1);
  assert.equal(result.catalogue.length, 1);
  assert.equal(result.hasDemoProducts, true);
  assert.equal(result.hasFeaturedProducts, true);
  assert.ok(requestedUrls.some((url) => url.includes("is_featured=eq.true")));
  assert.ok(requestedUrls.some((url) => url.includes("discount_percent=gt.0")));
  assert.ok(requestedUrls.some((url) => url.includes("order=published_at.desc.nullslast,id.desc&limit=10")));
  assert.ok(requestedUrls.some((url) => url.includes("order=name.asc,id.asc&limit=10")));
});

test("loadCataloguePage applies category, search, price, stock, sort and page filters", async (t) => {
  const requestedUrls: string[] = [];
  t.mock.method(globalThis, "fetch", async (input: string | URL | Request) => {
    const url = String(input);
    requestedUrls.push(url);
    if (url.includes("/rest/v1/categories?")) {
      return new Response(
        JSON.stringify([
          { id: "cat-1", name: "Kits", slug: "kits", description: null, sort_order: 1, is_active: true },
        ]),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    }
    if (url.includes("/rest/v1/products?")) {
      return new Response(
        JSON.stringify([
          {
            id: "prod-1",
            category_id: "cat-1",
            name: "Kit démo",
            slug: "kit-demo",
            short_description: "Démo",
            description: "Description",
            product_type: "kit",
            origin: "to_confirm",
            price_mga: 15000,
            compare_at_price_mga: null,
            discount_percent: 0,
            currency: "MGA",
            cover_image_url: null,
            stock_quantity: 3,
            published_at: "2026-12-28T10:00:00Z",
            status: "published",
            is_demo: false,
            is_featured: false,
            seller_profile_id: null,
          },
        ]),
        {
          status: 200,
          headers: { "content-type": "application/json", "content-range": "15-15/16" },
        },
      );
    }
    throw new Error(`Unexpected URL: ${url}`);
  });

  const result = await loadCataloguePage(env, {
    search: "kit",
    categorySlug: "kits",
    minPrice: 100,
    maxPrice: 5000,
    stock: "in",
    sort: "price-asc",
    page: 2,
  });

  assert.equal(result.configured, true);
  assert.equal(result.error, null);
  assert.equal(result.page, 2);
  assert.equal(result.total, 16);
  const productsQuery = requestedUrls.find((url) => url.includes("/rest/v1/products?")) ?? "";
  assert.match(productsQuery, /category_id=eq\.cat-1/);
  assert.match(productsQuery, /price_mga=gte\.100/);
  assert.match(productsQuery, /price_mga=lte\.5000/);
  assert.match(productsQuery, /stock_quantity=gt\.0/);
  assert.match(productsQuery, /price_mga\.asc\.nullslast/);
  assert.match(productsQuery, /limit=15/);
  assert.match(productsQuery, /offset=15/);
  assert.match(productsQuery, /name\.ilike\.\*kit\*/);
});
