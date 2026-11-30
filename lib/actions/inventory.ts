"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { prisma } from "@/lib/prisma";
import { authorize, PERMISSION_ERROR } from "@/lib/permissions";
import { moveStock, StockError } from "@/lib/stock";
import { parseCsv } from "@/lib/csv";
import { round2 } from "@/lib/settings";
import {
  stockAdjustSchema,
  transferStockSchema,
  type StockAdjustInput,
  type TransferStockInput,
} from "@/lib/validators/sales";

type ActionResult = { success: true } | { success: false; error: string };

function revalidateStock() {
  revalidatePath("/admin/inventory");
  revalidatePath("/admin/products");
  revalidatePath("/admin/reports");
  revalidatePath("/admin");
  revalidateTag("products", "max");
}

export async function adjustStockAction(
  input: StockAdjustInput
): Promise<ActionResult> {
  const session = await authorize("inventory.adjust");
  if (!session) return { success: false, error: PERMISSION_ERROR };

  const parsed = stockAdjustSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const location = await prisma.location.findUnique({
    where: { id: parsed.data.locationId },
  });
  if (!location) return { success: false, error: "Location not found" };

  const current = await prisma.inventoryItem.findUnique({
    where: {
      productId_locationId: {
        productId: parsed.data.productId,
        locationId: parsed.data.locationId,
      },
    },
    select: { quantity: true },
  });
  const before = current?.quantity ?? 0;
  const delta =
    parsed.data.mode === "SET"
      ? parsed.data.quantity - before
      : parsed.data.mode === "ADD"
        ? parsed.data.quantity
        : -parsed.data.quantity;

  if (delta === 0) return { success: true };

  try {
    await prisma.$transaction(async (tx) => {
      await moveStock(tx, {
        productId: parsed.data.productId,
        locationId: parsed.data.locationId,
        delta,
        type: "ADJUSTMENT",
        reference: "STOCK-ADJUST",
        note: parsed.data.note?.trim() || `Stock ${parsed.data.mode.toLowerCase()} by staff`,
        createdById: session.id,
        mirrorOnline: location.type === "ONLINE",
      });
    });
  } catch (e) {
    if (e instanceof StockError) return { success: false, error: e.message };
    throw e;
  }

  revalidateStock();
  return { success: true };
}

export async function transferStockAction(
  input: TransferStockInput
): Promise<ActionResult> {
  const session = await authorize("inventory.adjust");
  if (!session) return { success: false, error: PERMISSION_ERROR };

  const parsed = transferStockSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const locations = await prisma.location.findMany({
    where: { id: { in: [parsed.data.fromLocationId, parsed.data.toLocationId] } },
    select: { id: true, type: true },
  });
  const from = locations.find((l) => l.id === parsed.data.fromLocationId);
  const to = locations.find((l) => l.id === parsed.data.toLocationId);
  if (!from || !to) return { success: false, error: "Location not found" };

  try {
    await prisma.$transaction(async (tx) => {
      await moveStock(tx, {
        productId: parsed.data.productId,
        locationId: from.id,
        delta: -parsed.data.quantity,
        type: "TRANSFER_OUT",
        reference: `TO:${to.id}`,
        note: "Branch transfer",
        createdById: session.id,
        mirrorOnline: from.type === "ONLINE",
      });
      await moveStock(tx, {
        productId: parsed.data.productId,
        locationId: to.id,
        delta: parsed.data.quantity,
        type: "TRANSFER_IN",
        reference: `FROM:${from.id}`,
        note: "Branch transfer",
        createdById: session.id,
        mirrorOnline: to.type === "ONLINE",
      });

      // Move batch quantities too, oldest expiry first.
      const batches = await tx.productBatch.findMany({
        where: {
          productId: parsed.data.productId,
          locationId: from.id,
          quantity: { gt: 0 },
        },
        orderBy: [{ expiryDate: "asc" }, { createdAt: "asc" }],
      });
      let left = parsed.data.quantity;
      for (const batch of batches) {
        if (left <= 0) break;
        const take = Math.min(batch.quantity, left);
        await tx.productBatch.update({
          where: { id: batch.id },
          data: { quantity: { decrement: take } },
        });
        await tx.productBatch.upsert({
          where: {
            productId_locationId_batchNumber: {
              productId: parsed.data.productId,
              locationId: to.id,
              batchNumber: batch.batchNumber,
            },
          },
          update: { quantity: { increment: take } },
          create: {
            productId: parsed.data.productId,
            locationId: to.id,
            batchNumber: batch.batchNumber,
            expiryDate: batch.expiryDate,
            costPrice: batch.costPrice,
            quantity: take,
          },
        });
        left -= take;
      }
    });
  } catch (e) {
    if (e instanceof StockError) return { success: false, error: e.message };
    throw e;
  }

  revalidateStock();
  return { success: true };
}

export async function writeOffBatchAction(input: {
  batchId: string;
  quantity: number;
  reason: string;
}): Promise<ActionResult> {
  const session = await authorize("inventory.adjust");
  if (!session) return { success: false, error: PERMISSION_ERROR };

  const quantity = Math.floor(Number(input.quantity));
  if (!Number.isFinite(quantity) || quantity < 1) {
    return { success: false, error: "Enter a quantity to write off" };
  }
  if (!input.reason?.trim()) {
    return { success: false, error: "Give a reason for the write-off" };
  }

  const batch = await prisma.productBatch.findUnique({
    where: { id: input.batchId },
    include: { location: { select: { type: true } } },
  });
  if (!batch) return { success: false, error: "Batch not found" };
  if (quantity > batch.quantity) {
    return {
      success: false,
      error: `Only ${batch.quantity} units left in this batch`,
    };
  }

  try {
    await prisma.$transaction(async (tx) => {
      await moveStock(tx, {
        productId: batch.productId,
        locationId: batch.locationId,
        delta: -quantity,
        type: "WRITE_OFF",
        reference: batch.batchNumber,
        note: input.reason.trim(),
        createdById: session.id,
        mirrorOnline: batch.location.type === "ONLINE",
      });
      if (quantity === batch.quantity) {
        await tx.productBatch.delete({ where: { id: batch.id } });
      } else {
        await tx.productBatch.update({
          where: { id: batch.id },
          data: { quantity: { decrement: quantity } },
        });
      }
    });
  } catch (e) {
    if (e instanceof StockError) return { success: false, error: e.message };
    throw e;
  }

  revalidateStock();
  revalidatePath("/admin/expiry");
  return { success: true };
}

export type ImportSummary = {
  created: number;
  updated: number;
  errors: string[];
};

function slugify(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
}

/**
 * Bulk product/stock import. Upserts by SKU; a stock column sets the online
 * warehouse quantity and is recorded in the ledger.
 */
export async function importProductsCsvAction(
  csvText: string
): Promise<{ success: true; summary: ImportSummary } | { success: false; error: string }> {
  const session = await authorize("products.manage");
  if (!session) return { success: false, error: PERMISSION_ERROR };

  const rows = parseCsv(csvText);
  if (rows.length < 2) {
    return { success: false, error: "CSV needs a header row and at least one product" };
  }

  const header = rows[0].map((cell) => cell.trim().toLowerCase());
  const required = ["sku", "name", "category", "price"];
  for (const column of required) {
    if (!header.includes(column)) {
      return { success: false, error: `Missing column: ${column}` };
    }
  }
  const col = (name: string) => header.indexOf(name);

  const categories = await prisma.category.findMany({
    select: { id: true, slug: true },
  });
  const categoryBySlug = new Map(categories.map((c) => [c.slug, c.id]));
  const online = await prisma.location.findFirst({ where: { type: "ONLINE" } });
  const stores = await prisma.location.findMany({ where: { type: "STORE" } });
  if (!online) return { success: false, error: "Online location is missing" };

  const summary: ImportSummary = { created: 0, updated: 0, errors: [] };

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    const line = i + 1;
    const value = (name: string) => (col(name) >= 0 ? (row[col(name)] ?? "").trim() : "");

    try {
      const sku = value("sku");
      const name = value("name");
      const categorySlug = value("category");
      const price = Number(value("price"));

      if (!sku || !name) throw new Error("sku and name are required");
      if (!Number.isFinite(price) || price < 0) throw new Error("price is invalid");
      const categoryId = categoryBySlug.get(categorySlug);
      if (!categoryId) throw new Error(`unknown category "${categorySlug}"`);

      const mrpRaw = Number(value("mrp"));
      const costRaw = Number(value("costprice") || value("cost"));
      const stockRaw = value("stock");
      const stock = stockRaw === "" ? null : Math.max(0, Math.floor(Number(stockRaw)));
      if (stock !== null && !Number.isFinite(stock)) throw new Error("stock is invalid");
      const requiresRx = ["1", "true", "yes", "y"].includes(
        value("requiresprescription").toLowerCase()
      );
      const expiryRaw = value("expirydate");
      const expiryDate = expiryRaw ? new Date(expiryRaw) : null;
      if (expiryDate && Number.isNaN(expiryDate.getTime())) {
        throw new Error("expiryDate is invalid");
      }
      const batchNumber = value("batchnumber") || null;
      const barcode = value("barcode") || null;

      const existing = await prisma.product.findUnique({
        where: { sku },
        select: { id: true, slug: true },
      });

      await prisma.$transaction(async (tx) => {
        let productId = existing?.id;

        if (existing) {
          await tx.product.update({
            where: { id: existing.id },
            data: {
              name,
              categoryId,
              price,
              mrp: Number.isFinite(mrpRaw) && mrpRaw > 0 ? mrpRaw : price,
              ...(Number.isFinite(costRaw) && costRaw > 0 ? { costPrice: costRaw } : {}),
              requiresPrescription: requiresRx,
              ...(barcode ? { barcode } : {}),
              ...(expiryDate ? { expiryDate } : {}),
              ...(batchNumber ? { batchNumber } : {}),
            },
          });
          summary.updated++;
        } else {
          const baseSlug = slugify(name) || `product-${sku.toLowerCase()}`;
          const slugTaken = await tx.product.findUnique({
            where: { slug: baseSlug },
            select: { id: true },
          });
          const product = await tx.product.create({
            data: {
              name,
              slug: slugTaken ? `${baseSlug}-${sku.toLowerCase()}` : baseSlug,
              sku,
              barcode,
              price,
              mrp: Number.isFinite(mrpRaw) && mrpRaw > 0 ? mrpRaw : price,
              costPrice: Number.isFinite(costRaw) && costRaw > 0 ? costRaw : 0,
              stock: stock ?? 0,
              categoryId,
              requiresPrescription: requiresRx,
              expiryDate,
              batchNumber,
              images: [],
              isActive: true,
            },
          });
          productId = product.id;
          await tx.inventoryItem.createMany({
            data: [
              { productId: product.id, locationId: online.id, quantity: stock ?? 0 },
              ...stores.map((store) => ({
                productId: product.id,
                locationId: store.id,
                quantity: 0,
              })),
            ],
            skipDuplicates: true,
          });
          summary.created++;
        }

        if (!productId) return;

        if (stock !== null) {
          const current = await tx.inventoryItem.findUnique({
            where: {
              productId_locationId: { productId, locationId: online.id },
            },
            select: { quantity: true },
          });
          const delta = stock - (current?.quantity ?? 0);
          if (delta !== 0) {
            await moveStock(tx, {
              productId,
              locationId: online.id,
              delta,
              type: "ADJUSTMENT",
              reference: `IMPORT:${sku}`,
              note: "Bulk CSV import",
              createdById: session.id,
              mirrorOnline: true,
            });
          }
        }

        if (batchNumber && stock !== null) {
          await tx.productBatch.upsert({
            where: {
              productId_locationId_batchNumber: {
                productId,
                locationId: online.id,
                batchNumber,
              },
            },
            update: { expiryDate, quantity: { increment: 0 } },
            create: {
              productId,
              locationId: online.id,
              batchNumber,
              expiryDate,
              costPrice: Number.isFinite(costRaw) ? round2(costRaw) : 0,
              quantity: 0,
            },
          });
        }
      });
    } catch (e) {
      summary.errors.push(`Line ${line}: ${e instanceof Error ? e.message : "failed"}`);
    }
  }

  revalidateStock();
  revalidatePath("/admin/products/import");
  return { success: true, summary };
}
