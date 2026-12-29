export type OrderStatus = "draft" | "confirmed" | "quality_control" | "prepared" | "assigned" | "out_for_delivery" | "delivered" | "payment_received" | "refunded" | "cancelled" | "disputed";
export type OrderItem = { productSubmissionId: string | null; titleSnapshot: string; unitPriceMga: number; quantity: number; originSnapshot: string };
export type Order = { id: string; reference: string; customerName: string; customerPhone: string; deliveryAddress: string; pilotZone: string; totalMga: number; currency: string; paymentMethod: string; status: OrderStatus; createdAt: string; updatedAt: string };
export type DeliveryMission = { id: string; orderId: string; status: string; proofText: string | null; codCollectedMga: number | null; assignedAt: string | null; completedAt: string | null };
export type OrderHistoryItem = {
  id: string;
  titleSnapshot: string;
  unitPriceMga: number;
  quantity: number;
  originSnapshot: string;
  createdAt: string;
};
export type OrderHistoryOrder = Order & { items: OrderHistoryItem[] };
export type OwnerOrdersResult =
  | { ok: true; orders: OrderHistoryOrder[] }
  | { ok: false; error: "unavailable" };

export const CHECKOUT_DISABLED_REASON =
  "La commande en ligne est temporairement désactivée. Votre panier reste conservé sur cet appareil.";

const ORDER_REFERENCE_PATTERN = /^OPTA-[A-F0-9]{16}$/;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isCheckoutEnabled(env: unknown): boolean {
  const value = env as { OPTA_CHECKOUT_ENABLED?: unknown };
  return value.OPTA_CHECKOUT_ENABLED === "true" && Boolean(getSupabaseConfig(env));
}

export function getSupabaseConfig(env: unknown): { url: string; anonKey: string } | null {
  const value = env as { SUPABASE_URL?: string; SUPABASE_ANON_KEY?: string };
  if (!value.SUPABASE_URL || !value.SUPABASE_ANON_KEY) return null;
  try { const u = new URL(value.SUPABASE_URL); return u.protocol === "https:" ? { url: u.origin, anonKey: value.SUPABASE_ANON_KEY } : null; } catch { return null; }
}

/**
 * Checkout is deliberately fail-closed until the atomic, server-authoritative
 * order RPC and abuse controls are deployed. Never accept prices or totals from
 * localStorage/browser state as an order authority.
 */
export async function createOrder(
  _env: unknown,
  _data: { customerName: string; customerPhone: string; deliveryAddress: string; totalMga: number; items: OrderItem[] },
): Promise<{ ok: true; reference: string; orderId: string } | { ok: false; error: string }> {
  return { ok: false, error: "La prise de commande en ligne est temporairement indisponible pendant la sécurisation du service. Aucun paiement n'a été effectué." };
}

export async function getOrder(_env: unknown, _reference: string): Promise<Order | null> {
  // A public order reference is not an authorization credential. Tracking remains disabled until OTP/owner-token access exists.
  return null;
}
export async function getDeliveryMission(_env: unknown, _orderId: string): Promise<DeliveryMission | null> { return null; }

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  draft: "Brouillon", confirmed: "Confirmée", quality_control: "Contrôle qualité", prepared: "Préparée",
  assigned: "Assignée au livreur", out_for_delivery: "En cours de livraison", delivered: "Livrée",
  payment_received: "Paiement reçu", refunded: "Remboursée", cancelled: "Annulée", disputed: "Litige",
};
export const DELIVERY_STATUS_LABELS: Record<string, string> = {
  unassigned: "Non assignée", assigned: "Assignée", accepted: "Acceptée par le livreur",
  picked_up: "Récupérée", in_transit: "En transit", delivered: "Livrée", failed: "Échec", cancelled: "Annulée",
};

export type AuthenticatedOrderInput = {
  accessToken: string;
  idempotencyKey: string;
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  pilotZone: "Antananarivo";
  items: Array<{ productId: string; quantity: number }>;
};

/**
 * Calls the authenticated database RPC. The browser's price, title and total
 * are intentionally absent: the database locks products and calculates them.
 * Keep the storefront disabled until session refresh, rate limiting and E2E
 * tests are in place.
 */
export async function createAuthenticatedOrder(
  env: unknown,
  input: AuthenticatedOrderInput,
): Promise<{ ok: true; orderId: string; reference: string; totalMga: number } | { ok: false; error: string }> {
  const config = getSupabaseConfig(env);
  if (!config || !input.accessToken || input.accessToken.length > 4096 ||
      !UUID_PATTERN.test(input.idempotencyKey) ||
      !Array.isArray(input.items) || input.items.length < 1 || input.items.length > 50 ||
      input.items.some((item) => !UUID_PATTERN.test(item.productId) || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 99) ||
      typeof input.customerName !== "string" || input.customerName.trim().length < 2 || input.customerName.length > 120 ||
      typeof input.customerPhone !== "string" || input.customerPhone.trim().length < 6 || input.customerPhone.length > 30 ||
      typeof input.deliveryAddress !== "string" || input.deliveryAddress.trim().length < 5 || input.deliveryAddress.length > 500 ||
      input.pilotZone !== "Antananarivo") {
    return { ok: false, error: "Données de commande invalides." };
  }

  try {
    const response = await fetch(`${config.url}/rest/v1/rpc/create_authenticated_order`, {
      method: "POST",
      headers: {
        apikey: config.anonKey,
        Authorization: `Bearer ${input.accessToken}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        p_customer_name: input.customerName.trim(),
        p_customer_phone: input.customerPhone.trim(),
        p_delivery_address: input.deliveryAddress.trim(),
        p_pilot_zone: input.pilotZone,
        p_items: input.items.map(({ productId, quantity }) => ({ product_id: productId, quantity })),
        p_idempotency_key: input.idempotencyKey,
      }),
    });
    const payload: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      return { ok: false, error: mapOrderRpcError(response.status, payload) };
    }
    const row = Array.isArray(payload) ? payload[0] : payload;
    if (!row || typeof row !== "object") return { ok: false, error: "Réponse de commande invalide." };
    const result = row as { order_id?: unknown; order_reference?: unknown; total_mga?: unknown };
    if (typeof result.order_id !== "string" || !UUID_PATTERN.test(result.order_id) ||
        typeof result.order_reference !== "string" || !ORDER_REFERENCE_PATTERN.test(result.order_reference) ||
        !Number.isSafeInteger(Number(result.total_mga)) || Number(result.total_mga) < 0) {
      return { ok: false, error: "Réponse de commande invalide." };
    }
    return { ok: true, orderId: result.order_id, reference: result.order_reference, totalMga: Number(result.total_mga) };
  } catch {
    return { ok: false, error: "Erreur réseau. La commande n'a pas été confirmée." };
  }
}

function mapOrderRpcError(status: number, payload: unknown): string {
  if (status === 401 || status === 403) {
    return "Votre session a expiré. Veuillez vous reconnecter.";
  }
  const message =
    payload && typeof payload === "object" && "message" in payload && typeof (payload as { message?: unknown }).message === "string"
      ? (payload as { message: string }).message
      : "";
  if (/Insufficient stock/i.test(message)) {
    return "Un article de votre panier n'est plus disponible en quantité suffisante. Ajustez les quantités.";
  }
  if (/selected product is unavailable/i.test(message)) {
    return "Un article de votre panier n'est plus disponible à la vente.";
  }
  if (/no valid price/i.test(message)) {
    return "Un article de votre panier n'a pas de prix valide.";
  }
  if (/Combined quantity/i.test(message)) {
    return "La quantité maximale par article est de 99.";
  }
  if (/Invalid cart item|Cart must/i.test(message)) {
    return "Le panier contient des données invalides.";
  }
  if (status === 404) {
    return "Le service de commande n'est pas encore activé sur cet environnement.";
  }
  return "La commande n'a pas pu être validée. Vérifiez votre panier et réessayez.";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isOrderStatus(value: unknown): value is OrderStatus {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(ORDER_STATUS_LABELS, value);
}

function parseOrderHistoryItem(value: unknown): OrderHistoryItem | null {
  if (!isRecord(value)) return null;
  if (
    typeof value.id !== "string" ||
    typeof value.title_snapshot !== "string" ||
    typeof value.origin_snapshot !== "string" ||
    typeof value.created_at !== "string" ||
    !Number.isSafeInteger(Number(value.unit_price_mga)) ||
    Number(value.unit_price_mga) < 0 ||
    !Number.isInteger(Number(value.quantity)) ||
    Number(value.quantity) < 1
  ) {
    return null;
  }
  return {
    id: value.id,
    titleSnapshot: value.title_snapshot,
    unitPriceMga: Number(value.unit_price_mga),
    quantity: Number(value.quantity),
    originSnapshot: value.origin_snapshot,
    createdAt: value.created_at,
  };
}

function parseOrderHistoryOrder(value: unknown): OrderHistoryOrder | null {
  if (!isRecord(value)) return null;
  if (
    typeof value.id !== "string" ||
    !UUID_PATTERN.test(value.id) ||
    typeof value.reference !== "string" ||
    typeof value.customer_name !== "string" ||
    typeof value.customer_phone !== "string" ||
    typeof value.delivery_address !== "string" ||
    typeof value.pilot_zone !== "string" ||
    typeof value.currency !== "string" ||
    typeof value.payment_method !== "string" ||
    typeof value.created_at !== "string" ||
    typeof value.updated_at !== "string" ||
    !isOrderStatus(value.status) ||
    !Number.isSafeInteger(Number(value.total_mga)) ||
    Number(value.total_mga) < 0 ||
    !Array.isArray(value.order_items)
  ) {
    return null;
  }
  const items = value.order_items
    .map(parseOrderHistoryItem)
    .filter((item): item is OrderHistoryItem => item !== null)
    .sort((left, right) => left.createdAt.localeCompare(right.createdAt));
  if (items.length !== value.order_items.length) return null;
  return {
    id: value.id,
    reference: value.reference,
    customerName: value.customer_name,
    customerPhone: value.customer_phone,
    deliveryAddress: value.delivery_address,
    pilotZone: value.pilot_zone,
    totalMga: Number(value.total_mga),
    currency: value.currency,
    paymentMethod: value.payment_method,
    status: value.status,
    createdAt: value.created_at,
    updatedAt: value.updated_at,
    items,
  };
}

export async function loadOwnerOrders(
  env: unknown,
  accessToken: string,
  userId: string,
  reference?: string,
): Promise<OwnerOrdersResult> {
  const config = getSupabaseConfig(env);
  if (!config || !accessToken || accessToken.length > 4096 || !UUID_PATTERN.test(userId)) {
    return { ok: false, error: "unavailable" };
  }
  if (reference !== undefined && !ORDER_REFERENCE_PATTERN.test(reference)) {
    return { ok: true, orders: [] };
  }

  try {
    const query = new URLSearchParams({
      select:
        "id,reference,customer_name,customer_phone,delivery_address,pilot_zone,total_mga,currency,payment_method,status,created_at,updated_at,order_items(id,title_snapshot,unit_price_mga,quantity,origin_snapshot,created_at)",
      user_id: `eq.${userId}`,
      order: "created_at.desc",
      limit: reference ? "1" : "50",
    });
    if (reference) query.set("reference", `eq.${reference}`);

    const response = await fetch(`${config.url}/rest/v1/orders?${query.toString()}`, {
      headers: {
        apikey: config.anonKey,
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
    });
    if (!response.ok) return { ok: false, error: "unavailable" };
    const payload: unknown = await response.json();
    if (!Array.isArray(payload)) return { ok: false, error: "unavailable" };
    const orders = payload
      .map(parseOrderHistoryOrder)
      .filter((order): order is OrderHistoryOrder => order !== null);
    return { ok: true, orders };
  } catch (error) {
    console.error("Order history load failed", error);
    return { ok: false, error: "unavailable" };
  }
}
