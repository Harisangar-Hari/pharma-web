import { z } from "zod";

export const supplierSchema = z.object({
  name: z.string().trim().min(2, "Supplier name is required").max(120),
  phone: z.string().trim().max(30).optional(),
  email: z.string().trim().email("Invalid email").max(120).optional().or(z.literal("")),
  address: z.string().trim().max(300).optional(),
});

export type SupplierInput = z.infer<typeof supplierSchema>;

export const purchaseItemSchema = z.object({
  productId: z.string().min(1),
  quantity: z.number().int().min(1).max(1_000_000),
  unitCost: z.number().min(0).max(10_000_000),
  batchNumber: z.string().trim().max(60).optional(),
  expiryDate: z.string().trim().optional(),
});

export const purchaseSchema = z
  .object({
    supplierId: z.string().min(1, "Choose a supplier"),
    locationId: z.string().min(1, "Choose a location"),
    invoiceNo: z.string().trim().max(60).optional(),
    receive: z.boolean().default(true),
    items: z.array(purchaseItemSchema).min(1, "Add at least one line"),
  })
  .superRefine((data, ctx) => {
    if (!data.receive) return;
    data.items.forEach((item, index) => {
      if (!item.batchNumber?.trim()) {
        ctx.addIssue({
          code: "custom",
          path: ["items", index, "batchNumber"],
          message: "Batch number is required for received stock",
        });
      }
      if (!item.expiryDate?.trim()) {
        ctx.addIssue({
          code: "custom",
          path: ["items", index, "expiryDate"],
          message: "Expiry date is required for received stock",
        });
      } else if (Number.isNaN(new Date(item.expiryDate).getTime())) {
        ctx.addIssue({
          code: "custom",
          path: ["items", index, "expiryDate"],
          message: "Expiry date is not valid",
        });
      }
    });
  });

export type PurchaseInput = z.infer<typeof purchaseSchema>;

export const shiftOpenSchema = z.object({
  locationId: z.string().min(1),
  openingFloat: z.number().min(0).max(10_000_000),
});

export type ShiftOpenInput = z.infer<typeof shiftOpenSchema>;

export const shiftCloseSchema = z.object({
  shiftId: z.string().min(1),
  countedCash: z.number().min(0).max(10_000_000),
  notes: z.string().trim().max(500).optional(),
});

export type ShiftCloseInput = z.infer<typeof shiftCloseSchema>;

export const couponSchema = z.object({
  code: z
    .string()
    .trim()
    .min(3, "Code must be at least 3 characters")
    .max(40)
    .regex(/^[A-Za-z0-9_-]+$/, "Use letters, numbers, - or _"),
  description: z.string().trim().max(200).optional(),
  type: z.enum(["PERCENT", "FIXED"]),
  value: z.number().min(0.01, "Value must be greater than zero").max(10_000_000),
  minSubtotal: z.number().min(0).max(10_000_000).default(0),
  maxDiscount: z.number().min(0).max(10_000_000).optional(),
  startsAt: z.string().trim().optional(),
  endsAt: z.string().trim().optional(),
  usageLimit: z.number().int().min(1).max(1_000_000).optional(),
  perUserLimit: z.number().int().min(1).max(1000).default(1),
  isActive: z.boolean().default(true),
});

export type CouponInput = z.infer<typeof couponSchema>;

export const loyaltySettingsSchema = z.object({
  enabled: z.boolean(),
  earnPointsPer100: z.number().min(0).max(100_000),
  pointValue: z.number().min(0).max(100_000),
  minRedeem: z.number().int().min(1).max(10_000_000),
});

export type LoyaltySettingsInput = z.infer<typeof loyaltySettingsSchema>;

export const loyaltyAdjustSchema = z.object({
  userId: z.string().min(1),
  points: z
    .number()
    .int()
    .min(-10_000_000)
    .max(10_000_000)
    .refine((value) => value !== 0, "Points cannot be zero"),
  note: z.string().trim().min(3, "Give a reason").max(300),
});

export type LoyaltyAdjustInput = z.infer<typeof loyaltyAdjustSchema>;

export const creditAdjustSchema = z.object({
  userId: z.string().min(1),
  amount: z
    .number()
    .min(-1_000_000)
    .max(1_000_000)
    .refine((value) => value !== 0, "Amount cannot be zero"),
  note: z.string().trim().min(3, "Give a reason").max(300),
});

export type CreditAdjustInput = z.infer<typeof creditAdjustSchema>;

export const customerUpdateSchema = z.object({
  userId: z.string().min(1),
  name: z.string().trim().min(2, "Name is required").max(120),
  phone: z.string().trim().max(30).optional(),
});

export type CustomerUpdateInput = z.infer<typeof customerUpdateSchema>;

export const locationSchema = z.object({
  name: z.string().trim().min(2, "Branch name is required").max(120),
  code: z
    .string()
    .trim()
    .max(20)
    .regex(/^[A-Za-z0-9_-]*$/, "Use letters, numbers, - or _")
    .optional(),
  address: z.string().trim().max(300).optional(),
  phone: z.string().trim().max(30).optional(),
  isDefault: z.boolean().default(false),
});

export type LocationInput = z.infer<typeof locationSchema>;

export const staffRoleSchema = z.enum([
  "ADMIN",
  "PHARMACIST",
  "DISPENSER",
  "CASHIER",
]);

export const staffCreateSchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(120),
  email: z.string().trim().email("Enter a valid email").max(160),
  phone: z.string().trim().max(30).optional(),
  role: staffRoleSchema,
  password: z.string().min(8, "Password must be at least 8 characters").max(200),
});

export type StaffCreateInput = z.infer<typeof staffCreateSchema>;

export const staffUpdateSchema = z.object({
  userId: z.string().min(1),
  name: z.string().trim().min(2, "Name is required").max(120),
  phone: z.string().trim().max(30).optional(),
  role: staffRoleSchema,
});

export type StaffUpdateInput = z.infer<typeof staffUpdateSchema>;

export const staffPasswordSchema = z.object({
  userId: z.string().min(1),
  password: z.string().min(8, "Password must be at least 8 characters").max(200),
});

export type StaffPasswordInput = z.infer<typeof staffPasswordSchema>;

export const storeSettingsSchema = z.object({
  pharmacyName: z.string().trim().min(2).max(120),
  address: z.string().trim().max(300),
  phone: z.string().trim().max(40),
  email: z.string().trim().max(120),
  taxLabel: z.string().trim().max(20),
  taxRate: z.number().min(0).max(100),
  taxInclusive: z.boolean(),
  taxNumber: z.string().trim().max(60),
  receiptFooter: z.string().trim().max(500),
  returnWindowHours: z.number().int().min(1).max(24 * 365),
  lowStockThreshold: z.number().int().min(0).max(100_000),
  expiryAlertDays: z.number().int().min(0).max(3650),
});

export type StoreSettingsInput = z.infer<typeof storeSettingsSchema>;
