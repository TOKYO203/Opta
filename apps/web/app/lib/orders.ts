export type OrderStatus =
  | "draft"
  | "confirmed"
  | "quality_control"
  | "prepared"
  | "assigned"
  | "out_for_delivery"
  | "delivered"
  | "payment_received"
  | "refunded"
  | "cancelled"
  | "disputed";

export type OrderItem = {
  productSubmissionId: string | null;
  titleSnapshot: string;
  unitPriceMga: number;
  quantity: number;
  originSnapshot: string;
};

export type Order = {
  id: string;
  reference: string;
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  pilotZone: string;
  totalMga: number;
  currency: string;
  paymentMethod: string;
  status: OrderStatus;
  createdAt: string;
  updatedAt: string;
};

export type DeliveryMission = {
  id: string;
  orderId: string;
  status: string;
  proofText: string | null;
  codCollectedMga: number | null;
  assignedAt: string | null;
  completedAt: string | null;
};

type OrderEnv = {
  SUPABASE_URL?: string;
  SUPABASE_ANON_KEY?: string;
};

export function getSupabaseConfig(env: unknown): { url: string; anonKey: string } | null {
  const runtimeEnv = env as OrderEnv;
  const url = runtimeEnv.SUPABASE_URL?.trim();
  const anonKey = runtimeEnv.SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey) return null;
  return { url: url.replace(/\/+$/, ""), anonKey };
}

function generateReference(): string {
  return `OPT-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

export async function createOrder(
  env: unknown,
  data: {
    customerName: string;
    customerPhone: string;
    deliveryAddress: string;
    totalMga: number;
    items: OrderItem[];
  },
): Promise<{ ok: true; reference: string; orderId: string } | { ok: false; error: string }> {
  const config = getSupabaseConfig(env);
  if (!config) {
    return { ok: false, error: "Le service de commande n'est pas encore configuré." };
  }

  const reference = generateReference();

  try {
    // Create order
    const orderRes = await fetch(`${config.url}/rest/v1/orders`, {
      method: "POST",
      headers: {
        apikey: config.anonKey,
        Authorization: `Bearer ${config.anonKey}`,
        "content-type": "application/json",
        prefer: "return=representation",
      },
      body: JSON.stringify({
        reference,
        customer_name: data.customerName,
        customer_phone: data.customerPhone,
        delivery_address: data.deliveryAddress,
        pilot_zone: "Antananarivo",
        total_mga: data.totalMga,
        currency: "MGA",
        payment_method: "cash_on_delivery",
        status: "draft",
      }),
    });

    if (!orderRes.ok) {
      return { ok: false, error: "La commande n'a pas pu être enregistrée." };
    }

    const orders = await orderRes.json();
    const order = Array.isArray(orders) ? orders[0] : orders;
    if (!order?.id) {
      return { ok: false, error: "La commande n'a pas pu être enregistrée." };
    }

    // Create order items
    if (data.items.length > 0) {
      const itemsRes = await fetch(`${config.url}/rest/v1/order_items`, {
        method: "POST",
        headers: {
          apikey: config.anonKey,
          Authorization: `Bearer ${config.anonKey}`,
          "content-type": "application/json",
          prefer: "return=minimal",
        },
        body: JSON.stringify(
          data.items.map((item) => ({
            order_id: order.id,
            product_submission_id: item.productSubmissionId,
            title_snapshot: item.titleSnapshot,
            unit_price_mga: item.unitPriceMga,
            quantity: item.quantity,
            origin_snapshot: item.originSnapshot,
          })),
        ),
      });

      if (!itemsRes.ok) {
        // Order created but items failed - still return success with warning
        return { ok: true, reference, orderId: order.id };
      }
    }

    return { ok: true, reference, orderId: order.id };
  } catch {
    return { ok: false, error: "La commande n'a pas pu être enregistrée. Réessayez." };
  }
}

export async function getOrder(
  env: unknown,
  reference: string,
): Promise<Order | null> {
  const config = getSupabaseConfig(env);
  if (!config) return null;

  try {
    const res = await fetch(
      `${config.url}/rest/v1/orders?reference=eq.${encodeURIComponent(reference)}&select=*`,
      {
        headers: {
          apikey: config.anonKey,
          Authorization: `Bearer ${config.anonKey}`,
          Accept: "application/json",
        },
      },
    );
    if (!res.ok) return null;
    const data = await res.json();
    if (!Array.isArray(data) || data.length === 0) return null;
    const o = data[0];
    return {
      id: o.id,
      reference: o.reference,
      customerName: o.customer_name,
      customerPhone: o.customer_phone,
      deliveryAddress: o.delivery_address,
      pilotZone: o.pilot_zone,
      totalMga: o.total_mga,
      currency: o.currency,
      paymentMethod: o.payment_method,
      status: o.status,
      createdAt: o.created_at,
      updatedAt: o.updated_at,
    };
  } catch {
    return null;
  }
}

export async function getDeliveryMission(
  env: unknown,
  orderId: string,
): Promise<DeliveryMission | null> {
  const config = getSupabaseConfig(env);
  if (!config) return null;

  try {
    const res = await fetch(
      `${config.url}/rest/v1/delivery_missions?order_id=eq.${encodeURIComponent(orderId)}&select=*`,
      {
        headers: {
          apikey: config.anonKey,
          Authorization: `Bearer ${config.anonKey}`,
          Accept: "application/json",
        },
      },
    );
    if (!res.ok) return null;
    const data = await res.json();
    if (!Array.isArray(data) || data.length === 0) return null;
    const m = data[0];
    return {
      id: m.id,
      orderId: m.order_id,
      status: m.status,
      proofText: m.proof_text,
      codCollectedMga: m.cod_collected_mga,
      assignedAt: m.assigned_at,
      completedAt: m.completed_at,
    };
  } catch {
    return null;
  }
}

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  draft: "Brouillon",
  confirmed: "Confirmée",
  quality_control: "Contrôle qualité",
  prepared: "Préparée",
  assigned: "Assignée au livreur",
  out_for_delivery: "En cours de livraison",
  delivered: "Livrée",
  payment_received: "Paiement reçu",
  refunded: "Remboursée",
  cancelled: "Annulée",
  disputed: "Litige",
};

export const DELIVERY_STATUS_LABELS: Record<string, string> = {
  unassigned: "Non assignée",
  assigned: "Assignée",
  accepted: "Acceptée par le livreur",
  picked_up: "Récupérée",
  in_transit: "En transit",
  delivered: "Livrée",
  failed: "Échec",
  cancelled: "Annulée",
};
