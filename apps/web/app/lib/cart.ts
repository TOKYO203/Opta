import { normalizePublicImageSource } from "./product-images.ts";
import { normalizeProductSlug } from "./product-links.ts";

export type CartItem = {
  productId: string;
  name: string;
  slug: string | null;
  priceMga: number | null;
  currency: string;
  quantity: number;
  coverImageUrl: string | null;
  origin: string;
  productType: string;
};

const CART_KEY = "opta_cart";
export const MAX_CART_QUANTITY = 99;
const MAX_ITEMS = 50;
export const CART_UPDATED_EVENT = "opta:cart-updated";

function notifyCartUpdated() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(CART_UPDATED_EVENT));
}

function normalizeCartItem(value: unknown): CartItem | null {
  if (!value || typeof value !== "object") return null;
  const item = value as Partial<CartItem>;
  if (typeof item.productId !== "string" || !item.productId.trim() || item.productId.length > 128) return null;
  if (typeof item.name !== "string" || !item.name.trim() || item.name.length > 200) return null;
  if (!Number.isInteger(item.quantity) || (item.quantity as number) < 1) return null;

  const coverImageUrl = normalizePublicImageSource(item.coverImageUrl);

  const price = item.priceMga;
  const priceMga = price === null || price === undefined
    ? null
    : Number.isSafeInteger(price) && (price as number) >= 0 ? price as number : null;

  return {
    productId: item.productId.trim(),
    name: item.name.trim(),
    slug: normalizeProductSlug(item.slug),
    priceMga,
    currency: typeof item.currency === "string" && item.currency.length <= 8 ? item.currency : "MGA",
    quantity: Math.min(item.quantity as number, MAX_CART_QUANTITY),
    coverImageUrl,
    origin: typeof item.origin === "string" ? item.origin.slice(0, 120) : "",
    productType: typeof item.productType === "string" ? item.productType.slice(0, 80) : "",
  };
}

function normalizeCart(values: unknown): CartItem[] {
  if (!Array.isArray(values)) return [];
  const result: CartItem[] = [];
  for (const value of values.slice(0, MAX_ITEMS)) {
    const item = normalizeCartItem(value);
    if (!item) continue;
    const existing = result.find((entry) => entry.productId === item.productId);
    if (existing) existing.quantity = Math.min(MAX_CART_QUANTITY, existing.quantity + item.quantity);
    else result.push(item);
  }
  return result;
}

export function getCart(): CartItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(CART_KEY);
    if (!raw) return [];
    const cart = normalizeCart(JSON.parse(raw));
    saveCart(cart);
    return cart;
  } catch {
    return [];
  }
}

export function saveCart(items: CartItem[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CART_KEY, JSON.stringify(normalizeCart(items)));
  } catch {
    // Storage may be unavailable or full; cart remains non-authoritative.
  }
}

export function addToCart(item: CartItem): CartItem[] {
  const normalized = normalizeCartItem(item);
  if (!normalized) return getCart();
  const cart = getCart();
  const existing = cart.find((entry) => entry.productId === normalized.productId);
  if (existing) existing.quantity = Math.min(MAX_CART_QUANTITY, existing.quantity + normalized.quantity);
  else if (cart.length < MAX_ITEMS) cart.push(normalized);
  saveCart(cart);
  notifyCartUpdated();
  return cart;
}

export function removeFromCart(productId: string): CartItem[] {
  const cart = getCart().filter((item) => item.productId !== productId);
  saveCart(cart);
  notifyCartUpdated();
  return cart;
}

export function updateQuantity(productId: string, quantity: number): CartItem[] {
  const cart = getCart();
  const item = cart.find((entry) => entry.productId === productId);
  if (item) {
    if (!Number.isInteger(quantity) || quantity <= 0) return removeFromCart(productId);
    item.quantity = Math.min(quantity, MAX_CART_QUANTITY);
    saveCart(cart);
    notifyCartUpdated();
  }
  return cart;
}

export function clearCart(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(CART_KEY);
  } catch {
    // Ignore unavailable storage.
  }
  notifyCartUpdated();
}

export function cartTotal(items: CartItem[]): number {
  return items.reduce((sum, item) => {
    if (item.priceMga === null || !Number.isSafeInteger(item.priceMga) || !Number.isInteger(item.quantity)) return sum;
    const lineTotal = item.priceMga * item.quantity;
    return Number.isSafeInteger(lineTotal) && Number.isSafeInteger(sum + lineTotal) ? sum + lineTotal : sum;
  }, 0);
}

export function cartCount(items: CartItem[]): number {
  return items.reduce((sum, item) => sum + (Number.isInteger(item.quantity) && item.quantity > 0 ? item.quantity : 0), 0);
}
