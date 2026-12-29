import assert from "node:assert/strict";
import test from "node:test";
import {
  isProductImageStoragePath,
  isProductMediaStoragePath,
  isSubmissionImageStoragePath,
  normalizePublicImageSource,
  PRODUCT_IMAGE_ACCEPT,
  PRODUCT_IMAGE_EXTENSIONS,
  toAdminProductImageUrl,
  toPublicProductImageUrl,
} from "../app/lib/product-images.ts";
import { publicProductImageResponse } from "../app/lib/product-media.server.ts";

test("product image rules reject executable formats and unsafe storage paths", () => {
  assert.deepEqual(
    Object.keys(PRODUCT_IMAGE_EXTENSIONS).sort(),
    ["image/avif", "image/jpeg", "image/png", "image/webp"],
  );
  assert.equal(PRODUCT_IMAGE_ACCEPT.includes("svg"), false);
  assert.equal(PRODUCT_IMAGE_ACCEPT.includes("html"), false);

  assert.equal(
    isProductImageStoragePath("products/11111111-1111-4111-8111-111111111111.jpg"),
    true,
  );
  assert.equal(
    isProductImageStoragePath("products/11111111-1111-4111-8111-111111111111.webp"),
    true,
  );
  assert.equal(isProductImageStoragePath("products/../../secret.jpg"), false);
  assert.equal(isProductImageStoragePath("products/11111111-1111-4111-8111-111111111111.svg"), false);
  assert.equal(isProductImageStoragePath("products/11111111-1111-4111-8111-111111111111.php"), false);
  assert.equal(isProductImageStoragePath("https://example.supabase.co/photo.jpg"), false);
});

test("seller submission image paths require a seller-owned submission prefix", () => {
  assert.equal(
    isSubmissionImageStoragePath(
      "submissions/11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222.jpg",
    ),
    true,
  );
  assert.equal(
    isSubmissionImageStoragePath(
      "submissions/11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222.svg",
    ),
    false,
  );
  assert.equal(
    isSubmissionImageStoragePath("submissions/../../secret.jpg"),
    false,
  );
  assert.equal(
    isSubmissionImageStoragePath("products/11111111-1111-4111-8111-111111111111.jpg"),
    false,
  );
});

test("published product media can reference admin or seller-owned image paths", () => {
  const adminPath = "products/11111111-1111-4111-8111-111111111111.jpg";
  const sellerPath = "submissions/11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222.webp";
  assert.equal(isProductMediaStoragePath(adminPath), true);
  assert.equal(isProductMediaStoragePath(sellerPath), true);
  assert.equal(isProductMediaStoragePath("submissions/../../secret.jpg"), false);
  assert.equal(isProductMediaStoragePath("products/../../secret.jpg"), false);
});

test("the public media route serves published product images copied from seller submissions", async (t) => {
  const env = {
    SUPABASE_URL: "https://example.supabase.co",
    SUPABASE_ANON_KEY: "publishable-test-key",
  };
  const imageId = "11111111-1111-4111-8111-111111111111";
  const sellerPath =
    "submissions/22222222-2222-4222-8222-222222222222/33333333-3333-4333-8333-333333333333.webp";
  t.mock.method(globalThis, "fetch", async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    if (url.startsWith(`${env.SUPABASE_URL}/rest/v1/product_images?`)) {
      return new Response(JSON.stringify([{ url: sellerPath }]), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }
    if (url === `${env.SUPABASE_URL}/storage/v1/object/product-images/${sellerPath}`) {
      const authorization = new Headers(init?.headers).get("Authorization");
      assert.equal(authorization, `Bearer ${env.SUPABASE_ANON_KEY}`);
      return new Response(new Uint8Array([1, 2, 3]), {
        status: 200,
        headers: { "content-type": "image/webp" },
      });
    }
    throw new Error(`Unexpected URL: ${url}`);
  });

  const response = await publicProductImageResponse(env, imageId);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("content-type"), "image/webp");
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
});

test("product image sources resolve to private media routes or validated external URLs", () => {
  const stored = { id: "img-1", url: "products/11111111-1111-4111-8111-111111111111.jpg" };
  assert.equal(toPublicProductImageUrl(stored), "/media/img-1");
  assert.equal(toAdminProductImageUrl(stored), "/media-admin/img-1");

  const external = { id: "img-2", url: "https://example.supabase.co/photo.jpg" };
  assert.equal(toPublicProductImageUrl(external), external.url);
  assert.equal(toAdminProductImageUrl(external), external.url);
});

test("browser image references accept only public media paths or HTTP(S) URLs", () => {
  assert.equal(
    normalizePublicImageSource("/media/11111111-1111-4111-8111-111111111111"),
    "/media/11111111-1111-4111-8111-111111111111",
  );
  assert.equal(
    normalizePublicImageSource("https://example.supabase.co/photo.jpg"),
    "https://example.supabase.co/photo.jpg",
  );
  assert.equal(normalizePublicImageSource("/media-admin/11111111-1111-4111-8111-111111111111"), null);
  assert.equal(normalizePublicImageSource("javascript:alert(1)"), null);
  assert.equal(normalizePublicImageSource("/media/../../secret"), null);
});
