import type { Prisma, StockMovementType } from "@/prisma/generated/prisma/client";

export class StockError extends Error {}

export type StockContext = {
  productId: string;
  locationId: string;
  delta: number;
  type: StockMovementType;
  reference?: string | null;
  note?: string | null;
  createdById?: string | null;
  /** ONLINE locations mirror their balance into Product.stock. */
  mirrorOnline?: boolean;
};

/**
 * The single place stock changes. It moves the inventory row, writes a ledger
 * entry with the resulting balance, and keeps Product.stock (the online
 * warehouse mirror) exact instead of incrementing it blindly.
 */
export async function moveStock(
  tx: Prisma.TransactionClient,
  ctx: StockContext
): Promise<number> {
  const { productId, locationId, delta } = ctx;
  if (!Number.isInteger(delta) || delta === 0) {
    throw new StockError("Stock change must be a non-zero whole number");
  }

  if (delta < 0) {
    const taken = await tx.inventoryItem.updateMany({
      where: { productId, locationId, quantity: { gte: -delta } },
      data: { quantity: { increment: delta } },
    });
    if (taken.count === 0) {
      throw new StockError("Not enough stock at this location");
    }
  } else {
    await tx.inventoryItem.upsert({
      where: { productId_locationId: { productId, locationId } },
      update: { quantity: { increment: delta } },
      create: { productId, locationId, quantity: delta },
    });
  }

  const item = await tx.inventoryItem.findUnique({
    where: { productId_locationId: { productId, locationId } },
    select: { quantity: true },
  });
  const balanceAfter = item?.quantity ?? 0;

  await tx.stockMovement.create({
    data: {
      productId,
      locationId,
      type: ctx.type,
      quantity: delta,
      balanceAfter,
      reference: ctx.reference ?? null,
      note: ctx.note ?? null,
      createdById: ctx.createdById ?? null,
    },
  });

  if (ctx.mirrorOnline) {
    await tx.product.update({
      where: { id: productId },
      data: { stock: balanceAfter },
    });
  }

  return balanceAfter;
}

/**
 * Takes units from the oldest-expiring batches first (FEFO). Products that
 * predate batch tracking simply have no batch rows, which is not an error.
 */
export async function consumeBatches(
  tx: Prisma.TransactionClient,
  input: {
    productId: string;
    locationId: string;
    quantity: number;
    reference?: string | null;
  }
): Promise<void> {
  if (input.quantity <= 0) return;
  const batches = await tx.productBatch.findMany({
    where: {
      productId: input.productId,
      locationId: input.locationId,
      quantity: { gt: 0 },
    },
    orderBy: [{ expiryDate: "asc" }, { createdAt: "asc" }],
    select: { id: true, quantity: true },
  });

  let left = input.quantity;
  for (const batch of batches) {
    if (left <= 0) break;
    const take = Math.min(batch.quantity, left);
    await tx.productBatch.update({
      where: { id: batch.id },
      data: { quantity: { decrement: take } },
    });
    left -= take;
  }
}

/** Adds returned stock back into a batch (a synthetic RETURN batch if unknown). */
export async function restockBatch(
  tx: Prisma.TransactionClient,
  input: {
    productId: string;
    locationId: string;
    quantity: number;
    batchNumber?: string | null;
    expiryDate?: Date | null;
    costPrice?: number;
  }
): Promise<void> {
  if (input.quantity <= 0) return;
  const batchNumber = input.batchNumber?.trim() || "RETURN";
  await tx.productBatch.upsert({
    where: {
      productId_locationId_batchNumber: {
        productId: input.productId,
        locationId: input.locationId,
        batchNumber,
      },
    },
    update: { quantity: { increment: input.quantity } },
    create: {
      productId: input.productId,
      locationId: input.locationId,
      batchNumber,
      expiryDate: input.expiryDate ?? null,
      costPrice: input.costPrice ?? 0,
      quantity: input.quantity,
    },
  });
}
