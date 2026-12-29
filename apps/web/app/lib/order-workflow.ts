export const ADMIN_ORDER_TRANSITIONS: Record<string, string[]> = {
  draft: ["confirmed", "cancelled"],
  confirmed: ["prepared", "cancelled"],
  quality_control: ["prepared", "cancelled"],
  prepared: ["assigned", "cancelled"],
  assigned: ["out_for_delivery", "cancelled"],
  out_for_delivery: ["delivered", "cancelled"],
  delivered: ["refunded"],
  payment_received: ["refunded"],
};

export const COURIER_MISSION_TRANSITIONS: Record<string, string[]> = {
  assigned: ["accepted", "failed"],
  accepted: ["picked_up", "failed"],
  picked_up: ["in_transit", "failed"],
  in_transit: ["delivered", "failed"],
};

export function requiresOrderTransitionReason(status: string): boolean {
  return status === "cancelled" || status === "refunded";
}

export function canAssignCourier(
  orderStatus: string,
  missionStatus: string | null | undefined,
): boolean {
  if (!["prepared", "assigned", "out_for_delivery"].includes(orderStatus)) {
    return false;
  }
  if (!missionStatus) return true;
  return ["unassigned", "failed", "cancelled"].includes(missionStatus);
}
