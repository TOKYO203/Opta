export type OrderStatus = "draft" | "confirmed" | "quality_control" | "prepared" | "assigned" | "out_for_delivery" | "delivered" | "payment_received" | "refunded" | "cancelled" | "disputed";
export type OrderItem = { productSubmissionId: string | null; titleSnapshot: string; unitPriceMga: number; quantity: number; originSnapshot: string };
export type Order = { id: string; reference: string; customerName: string; customerPhone: string; deliveryAddress: string; pilotZone: string; totalMga: number; currency: string; paymentMethod: string; status: OrderStatus; createdAt: string; updatedAt: string };
export type DeliveryMission = { id: string; orderId: string; status: string; proofText: string | null; codCollectedMga: number | null; assignedAt: string | null; completedAt: string | null };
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
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  if (!config || !input.accessToken || input.accessToken.length > 4096 ||
      !uuid.test(input.idempotencyKey) ||
      !Array.isArray(input.items) || input.items.length < 1 || input.items.length > 50 ||
      input.items.some((item) => !uuid.test(item.productId) || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 99) ||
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
    if (!response.ok) {
      return { ok: false, error: response.status === 401 || response.status === 403
        ? "Votre session a expiré. Veuillez vous reconnecter."
        : "La commande n'a pas pu être validée. Vérifiez votre panier et réessayez." };
    }
    const payload: unknown = await response.json();
    const row = Array.isArray(payload) ? payload[0] : payload;
    if (!row || typeof row !== "object") return { ok: false, error: "Réponse de commande invalide." };
    const result = row as { order_id?: unknown; order_reference?: unknown; total_mga?: unknown };
    if (typeof result.order_id !== "string" || typeof result.order_reference !== "string" ||
        !Number.isSafeInteger(Number(result.total_mga)) || Number(result.total_mga) < 0) {
      return { ok: false, error: "Réponse de commande invalide." };
    }
    return { ok: true, orderId: result.order_id, reference: result.order_reference, totalMga: Number(result.total_mga) };
  } catch {
    return { ok: false, error: "Erreur réseau. La commande n'a pas été confirmée." };
  }
}
