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

export function getWishlist(): WishlistItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(WISHLIST_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveWishlist(items: WishlistItem[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(WISHLIST_KEY, JSON.stringify(items));
  } catch {
    // ignore
  }
}

export function addToWishlist(item: WishlistItem): WishlistItem[] {
  const list = getWishlist();
  if (!list.find((w) => w.productId === item.productId)) {
    list.push(item);
    saveWishlist(list);
  }
  return list;
}

export function removeFromWishlist(productId: string): WishlistItem[] {
  const list = getWishlist().filter((w) => w.productId !== productId);
  saveWishlist(list);
  return list;
}

export function isInWishlist(productId: string): boolean {
  return getWishlist().some((w) => w.productId === productId);
}

export function wishlistCount(items: WishlistItem[]): number {
  return items.length;
}
