/**
 * Return policy: medicines are final sale. Everything else — personal care,
 * fairness creams, beverages, baby care, devices, first aid — can be returned
 * within the configured window (48 hours by default).
 *
 * The category flag is authoritative (so new medicine categories can be
 * switched off without code changes); prescription-only products are always
 * blocked as well.
 */
export type ReturnPolicyProduct = {
  requiresPrescription: boolean;
  category: { name: string; returnable: boolean };
};

export function returnBlockReason(
  product: ReturnPolicyProduct
): string | null {
  if (!product.category.returnable) {
    return `${product.category.name} cannot be returned`;
  }
  if (product.requiresPrescription) {
    return "Prescription medicines cannot be returned";
  }
  return null;
}

export const REFUND_METHODS = [
  { value: "CASH", label: "Cash refund" },
  { value: "CARD", label: "Card reversal" },
  { value: "ORIGINAL", label: "Original payment method" },
  { value: "STORE_CREDIT", label: "Store credit" },
] as const;

export type RefundMethod = (typeof REFUND_METHODS)[number]["value"];

export const RETURN_REASONS = [
  "Wrong item dispensed",
  "Damaged or leaking pack",
  "Expired product",
  "Customer changed mind",
  "Allergic reaction",
  "Other",
] as const;

export function returnWindowEndsAt(
  soldAt: Date,
  windowHours: number
): Date {
  return new Date(soldAt.getTime() + windowHours * 60 * 60 * 1000);
}

export function isWithinReturnWindow(
  soldAt: Date,
  windowHours: number,
  now = new Date()
): boolean {
  return now.getTime() <= returnWindowEndsAt(soldAt, windowHours).getTime();
}

export function returnWindowMessage(windowHours: number): string {
  const hours = Math.max(1, Math.round(windowHours));
  if (hours % 24 === 0) {
    const days = hours / 24;
    return `Returns are accepted within ${days} day${days === 1 ? "" : "s"} of the sale`;
  }
  return `Returns are accepted within ${hours} hour${hours === 1 ? "" : "s"} of the sale`;
}
