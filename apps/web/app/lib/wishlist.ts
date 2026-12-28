export type WishlistItem = {
  productId: string;
  name: string;
  priceMga: number | null;
  currency: string;
  coverImageUrl: string | null;
  origin: string;
  productType: string;
};

const WISHLIST_KEY = "opta_wishlist";
const MAX_WISHLIST_ITEMS = 100;

function normalizeItem(value: unknown): WishlistItem | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const item = value as Partial<WishlistItem>;
  if (typeof item.productId !== "string" || !item.productId.trim() || item.productId.length > 128) return null;
  if (typeof item.name !== "string" || !item.name.trim() || item.name.length > 200) return null;

  const price = item.priceMga;
  const priceMga = price === null || price === undefined
    ? null
    : Number.isSafeInteger(price) && (price as number) >= 0 ? price as number : null;

  let coverImageUrl: string | null = null;
  if (typeof item.coverImageUrl === "string") {
    try {
      const url = new URL(item.coverImageUrl);
      if (url.protocol === "https:" || url.protocol === "http:") coverImageUrl = url.href;
    } catch { /* Ignore malformed URLs from browser storage. */ }
  }

  return {
    productId: item.productId.trim(),
    name: item.name.trim(),
    priceMga,
    currency: typeof item.currency === "string" && item.currency.length <= 8 ? item.currency : "MGA",
    coverImageUrl,
    origin: typeof item.origin === "string" ? item.origin.slice(0, 120) : "",
    productType: typeof item.productType === "string" ? item.productType.slice(0, 80) : "",
  };
}

function normalizeWishlist(values: unknown): WishlistItem[] {
  if (!Array.isArray(values)) return [];
  const seen = new Set<string>();
  const result: WishlistItem[] = [];
  for (const value of values.slice(0, MAX_WISHLIST_ITEMS)) {
    const item = normalizeItem(value);
    if (!item || seen.has(item.productId)) continue;
    seen.add(item.productId);
    result.push(item);
  }
  return result;
}

export function getWishlist(): WishlistItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(WISHLIST_KEY);
    if (!raw) return [];
    const items = normalizeWishlist(JSON.parse(raw));
    saveWishlist(items);
    return items;
  } catch { return []; }
}

export function saveWishlist(items: WishlistItem[]): void {
  if (typeof window === "undefined") return;
  try { window.localStorage.setItem(WISHLIST_KEY, JSON.stringify(normalizeWishlist(items))); }
  catch { /* Browser storage can be disabled or full. */ }
}

export function addToWishlist(item: WishlistItem): WishlistItem[] {
  const normalized = normalizeItem(item);
  if (!normalized) return getWishlist();
  const list = getWishlist();
  if (!list.some((entry) => entry.productId === normalized.productId) && list.length < MAX_WISHLIST_ITEMS) {
    list.push(normalized);
    saveWishlist(list);
  }
  return list;
}

export function removeFromWishlist(productId: string): WishlistItem[] {
  const list = getWishlist().filter((item) => item.productId !== productId);
  saveWishlist(list);
  return list;
}

export function isInWishlist(productId: string): boolean {
  return getWishlist().some((item) => item.productId === productId);
}

export function wishlistCount(items: WishlistItem[]): number {
  return items.length;
}
