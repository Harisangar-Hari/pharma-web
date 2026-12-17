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

type DbClient = Pick<Prisma.TransactionClient, "product" | "productBatch">;

/** Local start of today. An expiry date is valid through the end of that day. */
export function startOfToday(now = new Date()): Date {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  return d;
}

/** True when the date is before the start of today. */
export function isExpiredDate(
  expiryDate: Date | null | undefined,
  now = new Date()
): boolean {
  if (!expiryDate) return false;
  return expiryDate.getTime() < startOfToday(now).getTime();
}

/** Whole days left until the date. 0 means it expires today; negative is expired. */
export function daysUntilExpiry(expiryDate: Date, now = new Date()): number {
  return Math.floor(
    (expiryDate.getTime() - startOfToday(now).getTime()) / 86_400_000
  );
}

/** True when the product date is past, or every batch left at the location is expired. */
export function isProductStockExpired(
  product: { expiryDate: Date | null },
  batches: { expiryDate: Date | null }[],
  now = new Date()
): boolean {
  if (isExpiredDate(product.expiryDate, now)) return true;
  if (batches.length === 0) return false;
  return batches.every((batch) => isExpiredDate(batch.expiryDate, now));
}

export type BatchAvailability = {
  /** True when batch rows exist for this product at this location. */
  tracked: boolean;
  /** Units in batches that are not expired. */
  usable: number;
  /** Units in expired batches. */
  expired: number;
};

async function readBatchAvailability(
  db: DbClient,
  productId: string,
  locationId: string,
  now: Date
): Promise<BatchAvailability> {
  const batches = await db.productBatch.findMany({
    where: { productId, locationId, quantity: { gt: 0 } },
    select: { quantity: true, expiryDate: true },
  });
  let usable = 0;
  let expired = 0;
  for (const batch of batches) {
    if (isExpiredDate(batch.expiryDate, now)) expired += batch.quantity;
    else usable += batch.quantity;
  }
  return { tracked: batches.length > 0, usable, expired };
}

function shortageMessage(
  name: string,
  availability: BatchAvailability,
  quantity: number
): string {
  if (availability.usable === 0 && availability.expired > 0) {
    return `${name}: stock at this location is expired and cannot be sold`;
  }
  return `${name}: only ${availability.usable} unexpired units are available (${quantity} needed)`;
}

/**
 * Checks that a product is not past its expiry date and that its batches at
 * the location hold enough unexpired units. Products without batch rows use
 * the product-level expiry date only.
 */
export async function assertSellableStock(
  db: DbClient,
  input: {
    productId: string;
    locationId: string;
    quantity: number;
    productName?: string;
  }
): Promise<void> {
  if (input.quantity <= 0) return;
  const now = new Date();
  const product = await db.product.findUnique({
    where: { id: input.productId },
    select: { name: true, expiryDate: true },
  });
  const name = input.productName ?? product?.name ?? "This product";

  if (isExpiredDate(product?.expiryDate, now)) {
    throw new StockError(`${name} has expired and cannot be sold`);
  }

  const availability = await readBatchAvailability(
    db,
    input.productId,
    input.locationId,
    now
  );
  if (availability.tracked && availability.usable < input.quantity) {
    throw new StockError(shortageMessage(name, availability, input.quantity));
  }
}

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

export type ConsumedBatchInfo = {
  /** Batch numbers that were taken from, joined by a comma. */
  batchNumber: string | null;
  /** Earliest expiry date among the batches taken from. */
  expiryDate: Date | null;
};

/**
 * Takes units from the oldest-expiring unexpired batches first (FEFO).
 * Expired batches are never used. A product with no batch rows (legacy stock)
 * falls back to the stock ledger and its product-level expiry date.
 * Throws StockError when unexpired batches cannot cover the quantity.
 */
export async function consumeBatches(
  tx: Prisma.TransactionClient,
  input: {
    productId: string;
    locationId: string;
    quantity: number;
    reference?: string | null;
    productName?: string;
  }
): Promise<ConsumedBatchInfo> {
  if (input.quantity <= 0) return { batchNumber: null, expiryDate: null };
  const now = new Date();

  const product = await tx.product.findUnique({
    where: { id: input.productId },
    select: { name: true, expiryDate: true },
  });
  const name = input.productName ?? product?.name ?? "This product";
  if (isExpiredDate(product?.expiryDate, now)) {
    throw new StockError(`${name} has expired and cannot be sold`);
  }

  const batches = await tx.productBatch.findMany({
    where: {
      productId: input.productId,
      locationId: input.locationId,
      quantity: { gt: 0 },
    },
    orderBy: [{ expiryDate: "asc" }, { createdAt: "asc" }],
    select: {
      id: true,
      quantity: true,
      batchNumber: true,
      expiryDate: true,
    },
  });

  if (batches.length === 0) {
    // Legacy stock with no batch rows; the product-level expiry check passed.
    return { batchNumber: null, expiryDate: null };
  }

  const usable = batches.filter((batch) => !isExpiredDate(batch.expiryDate, now));
  const usableQty = usable.reduce((sum, batch) => sum + batch.quantity, 0);
  if (usableQty < input.quantity) {
    const expired = batches
      .filter((batch) => isExpiredDate(batch.expiryDate, now))
      .reduce((sum, batch) => sum + batch.quantity, 0);
    throw new StockError(
      shortageMessage(
        name,
        { tracked: true, usable: usableQty, expired },
        input.quantity
      )
    );
  }

  let left = input.quantity;
  const used: { batchNumber: string; expiryDate: Date | null }[] = [];
  for (const batch of usable) {
    if (left <= 0) break;
    const take = Math.min(batch.quantity, left);
    const updated = await tx.productBatch.updateMany({
      where: { id: batch.id, quantity: { gte: take } },
      data: { quantity: { decrement: take } },
    });
    if (updated.count === 0) {
      throw new StockError(
        `${name}: batch ${batch.batchNumber} changed during the sale. Please try again.`
      );
    }
    used.push({ batchNumber: batch.batchNumber, expiryDate: batch.expiryDate });
    left -= take;
  }

  const names = [...new Set(used.map((row) => row.batchNumber))];
  const expiries = used
    .map((row) => row.expiryDate)
    .filter((date): date is Date => date !== null);
  const earliest =
    expiries.length > 0
      ? new Date(Math.min(...expiries.map((date) => date.getTime())))
      : null;

  return {
    batchNumber: names.length > 0 ? names.join(", ") : null,
    expiryDate: earliest,
  };
}

/**
 * Adds returned stock back into a batch (a synthetic RETURN batch if unknown).
 * When no expiry is given, the product-level expiry date is copied so the
 * returned batch can still expire.
 */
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

  let expiryDate = input.expiryDate;
  if (expiryDate === undefined) {
    const product = await tx.product.findUnique({
      where: { id: input.productId },
      select: { expiryDate: true },
    });
    expiryDate = product?.expiryDate ?? null;
  }

  await tx.productBatch.upsert({
    where: {
      productId_locationId_batchNumber: {
        productId: input.productId,
        locationId: input.locationId,
        batchNumber,
      },
    },
    update: {
      quantity: { increment: input.quantity },
      ...(expiryDate ? { expiryDate } : {}),
    },
    create: {
      productId: input.productId,
      locationId: input.locationId,
      batchNumber,
      expiryDate: expiryDate ?? null,
      costPrice: input.costPrice ?? 0,
      quantity: input.quantity,
    },
  });
}
