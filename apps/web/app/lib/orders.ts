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
