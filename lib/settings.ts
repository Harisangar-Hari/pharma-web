import { cache } from "react";
import { prisma } from "@/lib/prisma";

export type StoreSettings = {
  pharmacyName: string;
  address: string;
  phone: string;
  email: string;
  taxLabel: string;
  taxRate: number;
  taxInclusive: boolean;
  taxNumber: string;
  receiptFooter: string;
  returnWindowHours: number;
  lowStockThreshold: number;
  expiryAlertDays: number;
  loyaltyEnabled: boolean;
  loyaltyEarnPointsPer100: number;
  loyaltyPointValue: number;
  loyaltyMinRedeem: number;
};

export const DEFAULT_SETTINGS: StoreSettings = {
  pharmacyName: "Medi World Plus",
  address: "123 Galle Road, Colombo 03, Sri Lanka",
  phone: "+94 11 234 5678",
  email: "hello@mediworld.lk",
  taxLabel: "VAT",
  taxRate: 0,
  taxInclusive: false,
  taxNumber: "",
  receiptFooter:
    "Thank you. Keep this receipt for returns and exchanges. Medicines and supplements are final sale.",
  returnWindowHours: 48,
  lowStockThreshold: 10,
  expiryAlertDays: 90,
  loyaltyEnabled: true,
  loyaltyEarnPointsPer100: 1,
  loyaltyPointValue: 1,
  loyaltyMinRedeem: 100,
};

function coerce(key: keyof StoreSettings, raw: string): unknown {
  const fallback = DEFAULT_SETTINGS[key];
  if (typeof fallback === "number") {
    const value = Number(raw);
    return Number.isFinite(value) ? value : fallback;
  }
  if (typeof fallback === "boolean") return raw === "true";
  return raw;
}

/** Settings are stored as individual key/value rows and cached per request. */
export const getStoreSettings = cache(async (): Promise<StoreSettings> => {
  const rows = await prisma.storeSetting.findMany();
  const settings = { ...DEFAULT_SETTINGS };
  for (const row of rows) {
    if (row.key in settings) {
      const key = row.key as keyof StoreSettings;
      // JSON-encoded strings keep values unambiguous.
      try {
        (settings[key] as unknown) = coerce(key, JSON.parse(row.value));
      } catch {
        (settings[key] as unknown) = coerce(key, row.value);
      }
    }
  }
  return settings;
});

export async function saveStoreSettings(input: Partial<StoreSettings>) {
  const entries = Object.entries(input) as [keyof StoreSettings, unknown][];
  await prisma.$transaction(
    entries.map(([key, value]) =>
      prisma.storeSetting.upsert({
        where: { key },
        update: { value: JSON.stringify(value) },
        create: { key, value: JSON.stringify(value) },
      })
    )
  );
}

/** Tax on a discounted subtotal. Inclusive tax is informational only. */
export function computeTax(
  discountedSubtotal: number,
  settings: StoreSettings
): number {
  if (!settings.taxRate || settings.taxRate <= 0) return 0;
  const rate = settings.taxRate / 100;
  if (settings.taxInclusive) {
    return Math.round((discountedSubtotal - discountedSubtotal / (1 + rate)) * 100) / 100;
  }
  return Math.round(discountedSubtotal * rate * 100) / 100;
}

export function round2(value: number) {
  return Math.round(value * 100) / 100;
}
