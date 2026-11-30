import { z } from "zod";

export const cancelSaleSchema = z.object({
  orderId: z.string().min(1),
  reason: z.string().trim().min(3, "Give a reason for cancelling").max(300),
});

export type CancelSaleInput = z.infer<typeof cancelSaleSchema>;

export const saleEditSchema = z.object({
  orderId: z.string().min(1),
  customerName: z.string().trim().max(120).optional(),
  customerPhone: z.string().trim().max(20).optional(),
  notes: z.string().trim().max(500).optional(),
  discount: z.number().min(0).max(1_000_000),
  items: z
    .array(
      z.object({
        orderItemId: z.string().min(1),
        quantity: z.number().int().min(1).max(999),
        price: z.number().min(0).max(1_000_000),
      })
    )
    .min(1),
});

export type SaleEditInput = z.infer<typeof saleEditSchema>;

export const createReturnSchema = z.object({
  orderId: z.string().min(1),
  reason: z.string().trim().min(3, "Give a reason for the return").max(300),
  refundMethod: z.enum(["CASH", "CARD", "ORIGINAL", "STORE_CREDIT"]),
  /** ADMIN only: accept a return after the policy window. */
  allowLateReturn: z.boolean().optional(),
  items: z
    .array(
      z.object({
        orderItemId: z.string().min(1),
        quantity: z.number().int().min(1).max(999),
      })
    )
    .min(1, "Select at least one item to return"),
  exchangeItems: z
    .array(
      z.object({
        productId: z.string().min(1),
        quantity: z.number().int().min(1).max(999),
      })
    )
    .optional(),
});

export type CreateReturnInput = z.infer<typeof createReturnSchema>;

export const stockAdjustSchema = z.object({
  productId: z.string().min(1),
  locationId: z.string().min(1),
  mode: z.enum(["SET", "ADD", "REMOVE"]),
  quantity: z.number().int().min(0).max(1_000_000),
  note: z.string().trim().max(300).optional(),
});

export type StockAdjustInput = z.infer<typeof stockAdjustSchema>;

export const transferStockSchema = z
  .object({
    productId: z.string().min(1),
    fromLocationId: z.string().min(1),
    toLocationId: z.string().min(1),
    quantity: z.number().int().min(1).max(1_000_000),
  })
  .refine((value) => value.fromLocationId !== value.toLocationId, {
    message: "Choose two different locations",
  });

export type TransferStockInput = z.infer<typeof transferStockSchema>;
