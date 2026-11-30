export const ORDER_TRANSITIONS: Record<string, string[]> = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  PENDING_APPROVAL: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["PACKED", "CANCELLED"],
  PACKED: ["SHIPPED", "CANCELLED"],
  SHIPPED: ["DELIVERED"],
  // Returns are recorded on the Sales page, where stock is restored and a
  // refund is stored. A bare status flip here would lose both.
  DELIVERED: [],
  CANCELLED: [],
  RETURNED: [],
};