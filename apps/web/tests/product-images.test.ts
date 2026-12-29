import assert from "node:assert/strict";
import test from "node:test";
import {
  isProductImageStoragePath,
  normalizePublicImageSource,
  PRODUCT_IMAGE_ACCEPT,
  PRODUCT_IMAGE_EXTENSIONS,
  toAdminProductImageUrl,
  toPublicProductImageUrl,
} from "../app/lib/product-images.ts";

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
