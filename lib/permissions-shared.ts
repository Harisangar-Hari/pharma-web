/** Client-safe capability data (no next/headers imports). */
export const CAPABILITIES = [
  "dashboard.view",
  "prescriptions.review",
  "orders.view",
  "orders.manage",
  "sales.view",
  "sales.edit",
  "sales.cancel",
  "returns.view",
  "returns.create",
  "products.view",
  "products.manage",
  "inventory.view",
  "inventory.adjust",
  "purchases.view",
  "purchases.manage",
  "suppliers.manage",
  "customers.view",
  "customers.manage",
  "coupons.manage",
  "loyalty.manage",
  "shifts.view",
  "shifts.manage",
  "reports.view",
  "settings.manage",
  "locations.manage",
  "system.view",
] as const;

export type Capability = (typeof CAPABILITIES)[number];

export type StaffRole = "ADMIN" | "PHARMACIST" | "DISPENSER" | "CASHIER" | "CUSTOMER";

const PHARMACIST_CAPABILITIES: Capability[] = [
  "dashboard.view",
  "prescriptions.review",
  "orders.view",
  "sales.view",
  "returns.view",
  "returns.create",
  "products.view",
  "inventory.view",
  "shifts.view",
  "shifts.manage",
];

const ROLE_CAPABILITIES: Record<StaffRole, Capability[]> = {
  ADMIN: [...CAPABILITIES],
  PHARMACIST: PHARMACIST_CAPABILITIES,
  DISPENSER: [],
  CASHIER: [],
  CUSTOMER: [],
};

export function can(role: string, capability: Capability): boolean {
  return (
    ROLE_CAPABILITIES[role as StaffRole]?.includes(capability) ?? false
  );
}

export function capabilitiesFor(role: string): Capability[] {
  return ROLE_CAPABILITIES[role as StaffRole] ?? [];
}
