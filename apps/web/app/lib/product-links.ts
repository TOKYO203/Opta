const PRODUCT_SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export function normalizeProductSlug(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const slug = value.trim().toLowerCase();
  return slug.length > 0 && slug.length <= 120 && PRODUCT_SLUG_PATTERN.test(slug)
    ? slug
    : null;
}
