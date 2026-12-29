import assert from "node:assert/strict";
import test from "node:test";
import { loadProductDetail } from "../app/lib/supabase.ts";
import { isProductQuantityValid, parseProductQuantity } from "../app/lib/product-quantity.ts";

const env = {
  SUPABASE_URL: "https://example.supabase.co",
  SUPABASE_ANON_KEY: "publishable-test-key",
};
const productId = "11111111-1111-4111-8111-111111111111";
const categoryId = "22222222-2222-4222-8222-222222222222";
const similarId = "33333333-3333-4333-8333-333333333333";

function productRow(overrides: Record<string, unknown> = {}) {
  return {
    id: productId,
    category_id: categoryId,
    name: "Kit scolaire",
    slug: "kit-scolaire",
    short_description: "Kit de test",
    description: "Description complète du kit.",
    product_type: "kit",
    origin: "made_in_madagascar",
    price_mga: 15000,
    compare_at_price_mga: 18000,
    discount_percent: 17,
    currency: "MGA",
    cover_image_url: "/media/11111111-1111-4111-8111-111111111112",
    stock_quantity: 8,
    published_at: "2026-12-28T10:00:00Z",
    status: "published",
    ...overrides,
  };
}

test("product detail only loads a published product and its related data", async (t) => {
  const requestedUrls: string[] = [];
  t.mock.method(globalThis, "fetch", async (input: string | URL | Request) => {
    const url = String(input);
    requestedUrls.push(url);
    if (url.includes("/rest/v1/product_images?")) {
      return new Response(
        JSON.stringify([
          {
            id: "image-1",
            url: "products/11111111-1111-4111-8111-111111111112.jpg",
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
        JSON.stringify([{ id: "variant-1", name: "Taille M", stock_quantity: 3, sort_order: 0 }]),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    }
    if (url.includes("/rest/v1/products?")) {
      const parsed = new URL(url);
      if (parsed.searchParams.get("slug")?.startsWith("eq.")) {
        return new Response(JSON.stringify([productRow()]), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      if (parsed.searchParams.get("category_id")?.startsWith("eq.")) {
        return new Response(JSON.stringify([productRow({ id: similarId, name: "Kit similaire", slug: "kit-similaire" })]), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
    }
    throw new Error(`Unexpected URL: ${url}`);
  });

  const result = await loadProductDetail(env, "kit-scolaire");

  assert.equal(result.configured, true);
  assert.equal(result.error, null);
  assert.equal(result.product?.id, productId);
  assert.equal(result.images[0]?.url, "/media/image-1");
  assert.equal(result.variants[0]?.stock_quantity, 3);
  assert.equal(result.similar.length, 1);
  assert.equal(result.similar[0]?.slug, "kit-similaire");

  const productsQuery = requestedUrls.find((url) => url.includes("slug=eq.kit-scolaire"));
  assert.match(productsQuery ?? "", /status=eq\.published/);
  assert.match(productsQuery ?? "", /slug=eq\.kit-scolaire/);
  const similarQuery = requestedUrls.find((url) => url.includes("id=neq."));
  assert.match(similarQuery ?? "", /status=eq\.published/);
  assert.match(similarQuery ?? "", new RegExp(`category_id=eq\\.${categoryId}`));
  assert.match(similarQuery ?? "", /limit=3/);
});

test("product detail never exposes an unpublished or invalid product", async (t) => {
  const requestedUrls: string[] = [];
  t.mock.method(globalThis, "fetch", async (input: string | URL | Request) => {
    const url = String(input);
    requestedUrls.push(url);
    if (url.includes("/rest/v1/products?")) {
      return new Response(JSON.stringify([productRow({ status: "draft" })]), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }
    throw new Error(`Unexpected URL: ${url}`);
  });

  const result = await loadProductDetail(env, "kit-scolaire");

  assert.equal(result.product, null);
  assert.deepEqual(result.images, []);
  assert.deepEqual(result.variants, []);
  assert.deepEqual(result.similar, []);
  assert.equal(requestedUrls.length, 1);
  assert.match(requestedUrls[0] ?? "", /status=eq\.published/);
});

test("product detail rejects an invalid slug without calling Supabase", async (t) => {
  const fetchMock = t.mock.method(globalThis, "fetch", async () => {
    throw new Error("fetch should not be called for an invalid slug");
  });
  const invalid = await loadProductDetail(env, "../../secret");
  assert.equal(invalid.product, null);
  assert.equal(fetchMock.mock.callCount(), 0);
});

test("product detail gives a generic not-found result for an absent product", async (t) => {
  const requestedUrls: string[] = [];
  t.mock.method(globalThis, "fetch", async (input: string | URL | Request) => {
    const url = String(input);
    requestedUrls.push(url);
    return new Response(JSON.stringify([]), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  });

  const result = await loadProductDetail(env, "produit-absent");

  assert.equal(result.configured, true);
  assert.equal(result.product, null);
  assert.equal(result.error, null);
  assert.equal(requestedUrls.length, 1);
});

test("product quantity validation rejects zero, decimals, overflow and missing stock", () => {
  assert.equal(parseProductQuantity("1", 5).quantity, 1);
  assert.equal(parseProductQuantity("1", 5).error, null);
  assert.equal(parseProductQuantity("5", 5).quantity, 5);
  assert.equal(parseProductQuantity("6", 5).quantity, 5);
  assert.match(parseProductQuantity("6", 5).error ?? "", /5 unités/);
  assert.equal(parseProductQuantity("0", 5).quantity, 1);
  assert.ok(parseProductQuantity("0", 5).error);
  assert.ok(parseProductQuantity("2.5", 5).error);
  assert.ok(parseProductQuantity("abc", 5).error);
  assert.ok(parseProductQuantity("1", 0).error);
  assert.equal(isProductQuantityValid(3, 5), true);
  assert.equal(isProductQuantityValid(0, 5), false);
  assert.equal(isProductQuantityValid(6, 5), false);
});
