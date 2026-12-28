import assert from "node:assert/strict";
import test from "node:test";
import { loadCatalogue, loadProductAssets } from "../app/lib/supabase.ts";

const env = {
  SUPABASE_URL: "https://example.supabase.co",
  SUPABASE_ANON_KEY: "publishable-test-key",
};

test("loadCatalogue reports missing configuration without calling Supabase", async (t) => {
  const fetchMock = t.mock.method(globalThis, "fetch", async () => {
    throw new Error("fetch should not be called");
  });

  const result = await loadCatalogue({});

  assert.equal(result.configured, false);
  assert.equal(result.error, null);
  assert.deepEqual(result.categories, []);
  assert.deepEqual(result.products, []);
  assert.equal(fetchMock.mock.callCount(), 0);
});

test("loadCatalogue loads public rows without requesting ungranted columns", async (t) => {
  const requestedUrls: string[] = [];
  t.mock.method(globalThis, "fetch", async (input: string | URL | Request) => {
    const url = String(input);
    requestedUrls.push(url);
    if (url.includes("/rest/v1/categories?")) {
      return new Response(
        JSON.stringify([{ id: "cat-1", name: "Kits", slug: "kits", description: null, sort_order: 1 }]),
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
            description: null,
            product_type: "kit",
            origin: "to_confirm",
            price_mga: 15000,
            compare_at_price_mga: null,
            discount_percent: 0,
            currency: "MGA",
            cover_image_url: null,
            stock_quantity: 4,
            published_at: "2026-12-28T10:00:00Z",
            status: "published",
          },
        ]),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    }
    throw new Error(`Unexpected URL: ${url}`);
  });

  const result = await loadCatalogue(env);

  assert.equal(result.configured, true);
  assert.equal(result.error, null);
  assert.equal(result.categories.length, 1);
  assert.equal(result.products.length, 1);
  assert.equal(result.products[0]?.name, "Kit scolaire");
  const productsQuery = requestedUrls.find((url) => url.includes("/rest/v1/products?"));
  assert.match(productsQuery ?? "", /discount_percent/);
  assert.match(productsQuery ?? "", /compare_at_price_mga/);
  assert.match(productsQuery ?? "", /stock_quantity/);
  assert.match(productsQuery ?? "", /published_at/);
  assert.match(productsQuery ?? "", /status=eq\.published/);
});

test("loadProductAssets uses the public image and variant grants", async (t) => {
  const requestedUrls: string[] = [];
  t.mock.method(globalThis, "fetch", async (input: string | URL | Request) => {
    const url = String(input);
    requestedUrls.push(url);
    if (url.includes("/rest/v1/product_images?")) {
      return new Response(
        JSON.stringify([
          {
            id: "img-1",
            url: "products/11111111-1111-4111-8111-111111111111.jpg",
            alt_text: "Kit",
            sort_order: 0,
            is_cover: true,
          },
        ]),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    }
    if (url.includes("/rest/v1/product_variants?")) {
      return new Response(
        JSON.stringify([{ id: "variant-1", name: "Taille M", stock_quantity: 2, sort_order: 0 }]),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    }
    throw new Error(`Unexpected URL: ${url}`);
  });

  const result = await loadProductAssets(env, "prod-1");

  assert.equal(result.images.length, 1);
  assert.equal(result.images[0]?.url, "/media/img-1");
  assert.equal(result.variants.length, 1);
  const variantsQuery = requestedUrls.find((url) => url.includes("/rest/v1/product_variants?"));
  assert.match(variantsQuery ?? "", /stock_quantity/);
  assert.doesNotMatch(variantsQuery ?? "", /sku/);
});

test("loadCatalogue returns an observable error when Supabase rejects a request", async (t) => {
  t.mock.method(console, "error", () => undefined);
  t.mock.method(globalThis, "fetch", async () => new Response("forbidden", { status: 403 }));

  const result = await loadCatalogue(env);

  assert.equal(result.configured, true);
  assert.equal(result.error, "unavailable");
  assert.deepEqual(result.categories, []);
  assert.deepEqual(result.products, []);
});
