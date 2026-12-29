export const PRODUCT_IMAGE_BUCKET = "product-images";
export const MAX_PRODUCT_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_PRODUCT_IMAGE_TOTAL_BYTES = 20 * 1024 * 1024;
export const MAX_PRODUCT_IMAGES = 10;

export const PRODUCT_IMAGE_EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
};

export const PRODUCT_IMAGE_ACCEPT = Object.keys(PRODUCT_IMAGE_EXTENSIONS).join(",");

const PRODUCT_IMAGE_STORAGE_PATH =
  /^products\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp|avif)$/;
const SUBMISSION_IMAGE_STORAGE_PATH =
  /^submissions\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp|avif)$/;

export function isProductImageStoragePath(value: string): boolean {
  return PRODUCT_IMAGE_STORAGE_PATH.test(value);
}

export function isSubmissionImageStoragePath(value: string): boolean {
  return SUBMISSION_IMAGE_STORAGE_PATH.test(value);
}

export function isProductMediaStoragePath(value: string): boolean {
  return isProductImageStoragePath(value) || isSubmissionImageStoragePath(value);
}

export function isExternalProductImageSource(value: string): boolean {
  return /^https?:\/\//i.test(value);
}

const PUBLIC_MEDIA_PATH =
  /^\/media\/[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function normalizePublicImageSource(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const candidate = value.trim();
  if (!candidate) return null;
  if (PUBLIC_MEDIA_PATH.test(candidate)) return candidate;
  try {
    const url = new URL(candidate);
    if (url.protocol === "https:" || url.protocol === "http:") return url.href;
  } catch {
    // Ignore malformed browser-stored image references.
  }
  return null;
}

export function toPublicProductImageUrl(image: { id: string; url: string }): string {
  return isExternalProductImageSource(image.url) ? image.url : `/media/${image.id}`;
}

export function toAdminProductImageUrl(image: { id: string; url: string }): string {
  return isExternalProductImageSource(image.url) ? image.url : `/media-admin/${image.id}`;
}
