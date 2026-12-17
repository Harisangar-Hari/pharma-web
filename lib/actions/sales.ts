"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { prisma } from "@/lib/prisma";
import { authorize, PERMISSION_ERROR } from "@/lib/permissions";
import { getOnlineLocation, getStoreLocation } from "@/lib/locations";
import { returnBlockReason, isWithinReturnWindow, returnWindowEndsAt } from "@/lib/returns";
import { getStoreSettings, round2 } from "@/lib/settings";
import {
  assertSellableStock,
  consumeBatches,
  moveStock,
  restockBatch,
  StockError,
} from "@/lib/stock";
import {
  cancelSaleSchema,
  createReturnSchema,
  saleEditSchema,
  type CancelSaleInput,
  type CreateReturnInput,
  type SaleEditInput,
} from "@/lib/validators/sales";
import type { Prisma } from "@/prisma/generated/prisma/client";
import { reverseOrderLoyalty } from "@/lib/loyalty";

type ActionResult = { success: true } | { success: false; error: string };

type ReturnResult =
  | {
      success: true;
      returnId: string;
      returnNumber: string;
      refundAmount: number;
      amountDue: number;
      exchangeTotal: number;
    }
  | { success: false; error: string };

class SaleError extends Error {}

function isUniqueViolation(e: unknown) {
  return (
    typeof e === "object" &&
    e !== null &&
    (e as { code?: unknown }).code === "P2002"
  );
}

function returnPrefix(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `RT-${y}${m}${d}-`;
}

async function nextReturnNumber(tx: Prisma.TransactionClient) {
  const prefix = returnPrefix();
  const last = await tx.return.findFirst({
    where: { returnNumber: { startsWith: prefix } },
    orderBy: { returnNumber: "desc" },
    select: { returnNumber: true },
  });
  const lastSeq = last
    ? Number.parseInt(last.returnNumber.slice(prefix.length), 10)
    : 0;
  const next = Number.isFinite(lastSeq) ? lastSeq + 1 : 1;
  return `${prefix}${String(next).padStart(4, "0")}`;
}

function revalidateSale(orderId: string) {
  revalidatePath("/admin/sales");
  revalidatePath(`/admin/sales/${orderId}`);
  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${orderId}`);
  revalidatePath("/admin/returns");
  revalidatePath("/admin/inventory");
  revalidatePath("/admin/reports");
  revalidatePath("/account/orders");
  revalidatePath("/account/loyalty");
  revalidatePath("/admin/loyalty");
  revalidateTag("products", "max");
}

/**
 * Cancels a sale and reverses it completely: every unit goes back to the
 * location that sold it and the sale's revenue no longer counts.
 * Money-critical, so ADMIN only.
 */
export async function cancelSaleAction(
  input: CancelSaleInput
): Promise<ActionResult> {
  const session = await authorize("sales.cancel");
  if (!session) return { success: false, error: PERMISSION_ERROR };

  const parsed = cancelSaleSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const order = await prisma.order.findUnique({
    where: { id: parsed.data.orderId },
    include: {
      items: true,
      location: { select: { id: true, type: true } },
      returns: { select: { id: true } },
    },
  });
  if (!order) return { success: false, error: "Sale not found" };

  if (order.status === "CANCELLED") {
    return { success: false, error: "This sale is already cancelled" };
  }
  if (order.returns.length > 0) {
    return {
      success: false,
      error:
        "This sale has returns recorded. Cancel the return through the sale page instead.",
    };
  }

  const locationId = order.locationId ?? (await getOnlineLocation()).id;
  const mirrorsOnline = !order.location || order.location.type === "ONLINE";
  const wasPaid = order.paymentStatus === "PAID";

  try {
    await prisma.$transaction(async (tx) => {
      for (const item of order.items) {
        await moveStock(tx, {
          productId: item.productId,
          locationId,
          delta: item.quantity,
          type: "CANCELLATION",
          reference: order.orderNumber,
          note: parsed.data.reason,
          createdById: session.id,
          mirrorOnline: mirrorsOnline,
        });
        await restockBatch(tx, {
          productId: item.productId,
          locationId,
          quantity: item.quantity,
          batchNumber: `CANCELLED-${order.orderNumber}`,
          costPrice: Number(item.costPrice),
        });
        await tx.product.update({
          where: { id: item.productId },
          data: { totalSold: { decrement: item.quantity } },
        });
      }
      await tx.order.update({
        where: { id: order.id },
        data: {
          status: "CANCELLED",
          ...(wasPaid ? { paymentStatus: "REFUNDED" as const } : {}),
          cancelReason: parsed.data.reason,
        },
      });
      await reverseOrderLoyalty(tx, order.id, "Sale cancelled", session.id);
    });
  } catch (e) {
    if (e instanceof StockError) {
      return { success: false, error: e.message };
    }
    throw e;
  }

  revalidateSale(order.id);
  return { success: true };
}

/**
 * Corrects a completed sale: customer details, notes, discount, and each
 * line's quantity/price. Stock moves by the difference only, and a line can
 * never drop below what has already been returned. ADMIN only.
 */
export async function updateSaleAction(
  input: SaleEditInput
): Promise<ActionResult> {
  const session = await authorize("sales.edit");
  if (!session) return { success: false, error: PERMISSION_ERROR };

  const parsed = saleEditSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const order = await prisma.order.findUnique({
    where: { id: parsed.data.orderId },
    include: {
      items: {
        include: { returnItems: { select: { quantity: true } } },
      },
      location: { select: { id: true, type: true } },
    },
  });
  if (!order) return { success: false, error: "Sale not found" };

  if (order.status === "CANCELLED" || order.status === "RETURNED") {
    return {
      success: false,
      error: "Cancelled or returned sales cannot be edited",
    };
  }

  const lines = new Map(parsed.data.items.map((line) => [line.orderItemId, line]));
  if (lines.size !== order.items.length) {
    return { success: false, error: "Send every line of this sale" };
  }

  let subtotal = 0;
  for (const item of order.items) {
    const line = lines.get(item.id);
    if (!line) {
      return { success: false, error: `Missing line: ${item.name}` };
    }

    const returned = item.returnItems.reduce((sum, r) => sum + r.quantity, 0);
    if (line.quantity < returned) {
      return {
        success: false,
        error: `${item.name}: ${returned} already returned, quantity cannot be lower`,
      };
    }
    if (returned > 0 && round2(line.price) !== round2(Number(item.price))) {
      return {
        success: false,
        error: `${item.name}: price cannot change after a return`,
      };
    }

    subtotal += round2(line.price) * line.quantity;
  }
  subtotal = round2(subtotal);

  const discount = round2(parsed.data.discount);
  if (discount > subtotal) {
    return { success: false, error: "Discount cannot be more than the subtotal" };
  }

  const tax = Number(order.tax);
  const shipping = Number(order.shipping);
  const total = round2(subtotal - discount + tax + shipping);

  const locationId = order.locationId ?? (await getOnlineLocation()).id;
  const mirrorsOnline = !order.location || order.location.type === "ONLINE";

  try {
    await prisma.$transaction(async (tx) => {
      for (const item of order.items) {
        const line = lines.get(item.id)!;
        const delta = line.quantity - item.quantity;

        if (delta > 0) {
          await moveStock(tx, {
            productId: item.productId,
            locationId,
            delta: -delta,
            type: "SALE",
            reference: order.orderNumber,
            note: "Sale quantity increased by admin",
            createdById: session.id,
            mirrorOnline: mirrorsOnline,
          });
          await consumeBatches(tx, {
            productId: item.productId,
            locationId,
            quantity: delta,
            reference: order.orderNumber,
            productName: item.name,
          });
        } else if (delta < 0) {
          await moveStock(tx, {
            productId: item.productId,
            locationId,
            delta: -delta,
            type: "ADJUSTMENT",
            reference: order.orderNumber,
            note: "Sale quantity reduced by admin",
            createdById: session.id,
            mirrorOnline: mirrorsOnline,
          });
          await restockBatch(tx, {
            productId: item.productId,
            locationId,
            quantity: -delta,
            batchNumber: `EDIT-${order.orderNumber}`,
            costPrice: Number(item.costPrice),
          });
        }

        if (delta !== 0) {
          await tx.product.update({
            where: { id: item.productId },
            data: { totalSold: { increment: delta } },
          });
        }

        await tx.orderItem.update({
          where: { id: item.id },
          data: { quantity: line.quantity, price: line.price },
        });
      }

      await tx.order.update({
        where: { id: order.id },
        data: {
          customerName: parsed.data.customerName?.trim() || null,
          customerPhone: parsed.data.customerPhone?.trim() || null,
          notes: parsed.data.notes?.trim() || null,
          subtotal,
          discount,
          total,
        },
      });
    });
  } catch (e) {
    if (e instanceof StockError || e instanceof SaleError) {
      return { success: false, error: e.message };
    }
    throw e;
  }

  revalidateSale(order.id);
  return { success: true };
}

/**
 * Processes a return (with an optional exchange). Only lines whose category
 * allows returns (and that are not prescription-only) can be selected, and the
 * sale must be inside the configured return window. Returned units go back
 * into stock, replacements come out of stock, and a fully returned sale with
 * no exchange becomes RETURNED.
 */
export async function createReturnAction(
  input: CreateReturnInput
): Promise<ReturnResult> {
  const session = await authorize("returns.create");
  if (!session) return { success: false, error: PERMISSION_ERROR };

  const parsed = createReturnSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const settings = await getStoreSettings();
  const order = await prisma.order.findUnique({
    where: { id: parsed.data.orderId },
    include: {
      user: { select: { id: true, name: true } },
      items: {
        include: {
          product: {
            select: {
              requiresPrescription: true,
              category: { select: { name: true, returnable: true } },
            },
          },
          returnItems: { select: { quantity: true } },
        },
      },
      location: { select: { id: true, type: true } },
    },
  });
  if (!order) return { success: false, error: "Sale not found" };

  if (order.status !== "DELIVERED") {
    return { success: false, error: "Only delivered sales can be returned" };
  }

  if (!isWithinReturnWindow(order.createdAt, settings.returnWindowHours)) {
    const deadline = returnWindowEndsAt(order.createdAt, settings.returnWindowHours);
    const canOverride = parsed.data.allowLateReturn && session.role === "ADMIN";
    if (!canOverride) {
      return {
        success: false,
        error: `This sale is outside the ${settings.returnWindowHours}-hour return window (ended ${deadline.toLocaleString()}). An admin can override it.`,
      };
    }
  }

  const requested = new Map<string, number>();
  for (const line of parsed.data.items) {
    requested.set(
      line.orderItemId,
      (requested.get(line.orderItemId) ?? 0) + line.quantity
    );
  }

  let returnedValue = 0;
  const returnLines: {
    orderItemId: string;
    productId: string;
    name: string;
    price: number;
    quantity: number;
  }[] = [];

  for (const [orderItemId, quantity] of requested) {
    const item = order.items.find((it) => it.id === orderItemId);
    if (!item) {
      return { success: false, error: "An item is not part of this sale" };
    }

    const blocked = returnBlockReason(item.product);
    if (blocked) {
      return { success: false, error: `${item.name}: ${blocked}` };
    }

    const alreadyReturned = item.returnItems.reduce(
      (sum, r) => sum + r.quantity,
      0
    );
    const remaining = item.quantity - alreadyReturned;
    if (quantity > remaining) {
      return {
        success: false,
        error: `${item.name}: only ${remaining} left to return`,
      };
    }

    const price = Number(item.price);
    returnedValue += price * quantity;
    returnLines.push({
      orderItemId: item.id,
      productId: item.productId,
      name: item.name,
      price,
      quantity,
    });
  }
  returnedValue = round2(returnedValue);

  const exchangeWanted = new Map<string, number>();
  for (const line of parsed.data.exchangeItems ?? []) {
    exchangeWanted.set(
      line.productId,
      (exchangeWanted.get(line.productId) ?? 0) + line.quantity
    );
  }

  const exchangeProducts = exchangeWanted.size
    ? await prisma.product.findMany({
        where: { id: { in: [...exchangeWanted.keys()] }, isActive: true },
        select: { id: true, name: true, price: true },
      })
    : [];
  if (exchangeProducts.length !== exchangeWanted.size) {
    return { success: false, error: "A replacement product is unavailable" };
  }

  const exchangeLines = exchangeProducts.map((product) => ({
    productId: product.id,
    name: product.name,
    price: Number(product.price),
    quantity: exchangeWanted.get(product.id) ?? 1,
  }));
  const exchangeTotal = round2(
    exchangeLines.reduce((sum, line) => sum + line.price * line.quantity, 0)
  );

  const refundAmount = round2(Math.max(0, returnedValue - exchangeTotal));
  const amountDue = round2(Math.max(0, exchangeTotal - returnedValue));

  if (parsed.data.refundMethod === "STORE_CREDIT") {
    if (!order.userId) {
      return {
        success: false,
        error:
          "Store credit needs a linked customer account. Use cash or card for a walk-in sale.",
      };
    }
    if (refundAmount <= 0) {
      return {
        success: false,
        error: "There is no refund value to put on store credit",
      };
    }
  }

  const locationId =
    order.locationId ?? (order.location?.type === "ONLINE"
      ? (await getOnlineLocation()).id
      : (await getStoreLocation()).id);
  const mirrorsOnline = !order.location || order.location.type === "ONLINE";
  const orderItemIds = order.items.map((item) => item.id);

  if (exchangeWanted.size > 0) {
    const stock = await prisma.inventoryItem.findMany({
      where: {
        locationId,
        productId: { in: [...exchangeWanted.keys()] },
      },
      select: { productId: true, quantity: true },
    });
    const available = new Map(stock.map((row) => [row.productId, row.quantity]));
    for (const line of exchangeLines) {
      if ((available.get(line.productId) ?? 0) < line.quantity) {
        return {
          success: false,
          error: `Not enough stock for ${line.name} to exchange`,
        };
      }
      try {
        await assertSellableStock(prisma, {
          productId: line.productId,
          locationId,
          quantity: line.quantity,
          productName: line.name,
        });
      } catch (e) {
        if (e instanceof StockError) return { success: false, error: e.message };
        throw e;
      }
    }
  }

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const created = await prisma.$transaction(async (tx) => {
        // Re-check remaining quantities inside the transaction so two
        // concurrent returns can never exceed what was sold.
        const existing = await tx.returnItem.findMany({
          where: { orderItemId: { in: orderItemIds } },
          select: { orderItemId: true, quantity: true },
        });
        const returnedTotals = new Map<string, number>();
        for (const row of existing) {
          returnedTotals.set(
            row.orderItemId,
            (returnedTotals.get(row.orderItemId) ?? 0) + row.quantity
          );
        }
        for (const line of returnLines) {
          const item = order.items.find((it) => it.id === line.orderItemId)!;
          const already = returnedTotals.get(line.orderItemId) ?? 0;
          if (already + line.quantity > item.quantity) {
            throw new SaleError(
              `${line.name}: only ${item.quantity - already} left to return`
            );
          }
        }

        const returnNumber = await nextReturnNumber(tx);

        const record = await tx.return.create({
          data: {
            returnNumber,
            orderId: order.id,
            locationId,
            reason: parsed.data.reason,
            refundAmount,
            refundMethod: parsed.data.refundMethod,
            exchangeTotal,
            amountDue,
            restocked: true,
            createdById: session.id,
            items: {
              create: returnLines.map((line) => ({
                orderItemId: line.orderItemId,
                productId: line.productId,
                name: line.name,
                price: line.price,
                quantity: line.quantity,
              })),
            },
            exchangeItems: {
              create: exchangeLines.map((line) => ({
                productId: line.productId,
                name: line.name,
                price: line.price,
                quantity: line.quantity,
              })),
            },
          },
          select: { id: true, returnNumber: true },
        });

        for (const line of returnLines) {
          await moveStock(tx, {
            productId: line.productId,
            locationId,
            delta: line.quantity,
            type: "RETURN",
            reference: record.returnNumber,
            note: parsed.data.reason,
            createdById: session.id,
            mirrorOnline: mirrorsOnline,
          });
          await restockBatch(tx, {
            productId: line.productId,
            locationId,
            quantity: line.quantity,
            batchNumber: `RET-${record.returnNumber}`,
            costPrice: Number(
              order.items.find((it) => it.id === line.orderItemId)?.costPrice ?? 0
            ),
          });
          await tx.product.update({
            where: { id: line.productId },
            data: { totalSold: { decrement: line.quantity } },
          });
        }

        for (const line of exchangeLines) {
          await moveStock(tx, {
            productId: line.productId,
            locationId,
            delta: -line.quantity,
            type: "EXCHANGE_OUT",
            reference: record.returnNumber,
            note: "Replacement item",
            createdById: session.id,
            mirrorOnline: mirrorsOnline,
          });
          await consumeBatches(tx, {
            productId: line.productId,
            locationId,
            quantity: line.quantity,
            reference: record.returnNumber,
            productName: line.name,
          });
          await tx.product.update({
            where: { id: line.productId },
            data: { totalSold: { increment: line.quantity } },
          });
        }

        if (refundAmount > 0 && parsed.data.refundMethod === "STORE_CREDIT" && order.userId) {
          const user = await tx.user.update({
            where: { id: order.userId },
            data: { creditBalance: { increment: refundAmount } },
            select: { creditBalance: true },
          });
          await tx.creditTransaction.create({
            data: {
              userId: order.userId,
              type: "REFUND",
              amount: refundAmount,
              balanceAfter: user.creditBalance,
              reference: record.returnNumber,
              note: parsed.data.reason,
              createdById: session.id,
            },
          });
        }

        const fullyReturned = order.items.every((item) => {
          const before = returnedTotals.get(item.id) ?? 0;
          const now = before + (requested.get(item.id) ?? 0);
          return now >= item.quantity;
        });

        await tx.order.update({
          where: { id: order.id },
          data:
            fullyReturned && exchangeLines.length === 0
              ? { status: "RETURNED", paymentStatus: "REFUNDED" }
              : {},
        });

        if (fullyReturned && exchangeLines.length === 0) {
          await reverseOrderLoyalty(tx, order.id, "Sale returned", session.id);
        }

        return { id: record.id, returnNumber: record.returnNumber };
      });

      revalidateSale(order.id);
      return {
        success: true,
        returnId: created.id,
        returnNumber: created.returnNumber,
        refundAmount,
        amountDue,
        exchangeTotal,
      };
    } catch (e) {
      if (e instanceof SaleError || e instanceof StockError) {
        return { success: false, error: e.message };
      }
      if (isUniqueViolation(e)) continue;
      throw e;
    }
  }

  return {
    success: false,
    error: "Could not record the return right now. Please try again.",
  };
}
