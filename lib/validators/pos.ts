import { z } from "zod";

export const createVoucherSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        quantity: z.number().int().min(1).max(999),
      })
    )
    .min(1, "Add at least one item"),
  prescriptionId: z.string().min(1).nullish(),
  locationId: z.string().min(1).optional(),
  notes: z.string().max(500).optional(),
});

export type CreateVoucherInput = z.infer<typeof createVoucherSchema>;

export const convertVoucherSchema = z.object({
  voucherId: z.string().min(1),
  paymentMethod: z.enum(["CASH", "CARD", "STORE_CREDIT"]),
  cashReceived: z.number().nonnegative().optional(),
  customerId: z.string().min(1).optional(),
  customerName: z.string().max(120).optional(),
  customerPhone: z.string().max(20).optional(),
  couponCode: z.string().trim().max(40).optional(),
});

export type ConvertVoucherInput = z.infer<typeof convertVoucherSchema>;

export const voucherLookupSchema = z
  .string()
  .trim()
  .min(1, "Enter a voucher number or scan a barcode")
  .max(64);
