"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { prisma } from "@/lib/prisma";
import { authorize, PERMISSION_ERROR } from "@/lib/permissions";
import { isExpiredDate, moveStock, StockError } from "@/lib/stock";
import { round2 } from "@/lib/settings";
import {
  purchaseSchema,
  supplierSchema,
  type PurchaseInput,
  type SupplierInput,
} from "@/lib/validators/operations";
import type { Prisma } from "@/prisma/generated/prisma/client";

type ActionResult = { success: true } | { success: false; error: string };

class PurchaseError extends Error {}

function revalidatePurchases() {
  revalidatePath("/admin/purchases");
  revalidatePath("/admin/suppliers");
  revalidatePath("/admin/inventory");
  revalidatePath("/admin/expiry");
  revalidatePath("/admin/products");
  revalidateTag("products", "max");
}

export async function createSupplierAction(
  input: SupplierInput
): Promise<{ success: true; supplierId: string } | { success: false; error: string }> {
  const session = await authorize("suppliers.manage");
  if (!session) return { success: false, error: PERMISSION_ERROR };

  const parsed = supplierSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const supplier = await prisma.supplier.create({
    data: {
      name: parsed.data.name,
      phone: parsed.data.phone || null,
      email: parsed.data.email || null,
      address: parsed.data.address || null,
    },
  });

  revalidatePurchases();
  return { success: true, supplierId: supplier.id };
}

export async function updateSupplierAction(
  supplierId: string,
  input: SupplierInput
): Promise<ActionResult> {
  const session = await authorize("suppliers.manage");
  if (!session) return { success: false, error: PERMISSION_ERROR };

  const parsed = supplierSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  await prisma.supplier.update({
    where: { id: supplierId },
    data: {
      name: parsed.data.name,
      phone: parsed.data.phone || null,
      email: parsed.data.email || null,
      address: parsed.data.address || null,
    },
  });

  revalidatePurchases();
  return { success: true };
}

async function applyReceivedPurchase(
  tx: Prisma.TransactionClient,
  input: {
    purchaseId: string;
    invoiceNo: string | null;
    items: PurchaseInput["items"];
    locationId: string;
    mirrorsOnline: boolean;
    userId: string;
  }
) {
  for (const item of input.items) {
    const reference = input.invoiceNo || input.purchaseId;
    await moveStock(tx, {
      productId: item.productId,
      locationId: input.locationId,
      delta: item.quantity,
      type: "PURCHASE",
      reference,
      note: "Goods received",
      createdById: input.userId,
      mirrorOnline: input.mirrorsOnline,
    });

    const expiry = item.expiryDate ? new Date(item.expiryDate) : null;
    if (!expiry || Number.isNaN(expiry.getTime())) {
      throw new PurchaseError(
        "Enter a valid expiry date for every received item"
      );
    }
    if (isExpiredDate(expiry)) {
      throw new PurchaseError(
        `Batch ${item.batchNumber?.trim() || ""} is already expired and cannot be received`
      );
    }

    const batchNumber = item.batchNumber?.trim();
    if (!batchNumber) {
      throw new PurchaseError("Enter a batch number for every received item");
    }
    await tx.productBatch.upsert({
      where: {
        productId_locationId_batchNumber: {
          productId: item.productId,
          locationId: input.locationId,
          batchNumber,
        },
      },
      update: {
        quantity: { increment: item.quantity },
        expiryDate: expiry,
        costPrice: round2(item.unitCost),
      },
      create: {
        productId: item.productId,
        locationId: input.locationId,
        batchNumber,
        expiryDate: expiry,
        costPrice: round2(item.unitCost),
        quantity: item.quantity,
      },
    });

    await tx.product.update({
      where: { id: item.productId },
      data: { costPrice: round2(item.unitCost) },
    });
  }
}

export async function createPurchaseAction(
  input: PurchaseInput
): Promise<{ success: true; purchaseId: string } | { success: false; error: string }> {
  const session = await authorize("purchases.manage");
  if (!session) return { success: false, error: PERMISSION_ERROR };

  const parsed = purchaseSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const [supplier, location, products] = await Promise.all([
    prisma.supplier.findUnique({ where: { id: parsed.data.supplierId } }),
    prisma.location.findUnique({ where: { id: parsed.data.locationId } }),
    prisma.product.findMany({
      where: { id: { in: parsed.data.items.map((item) => item.productId) } },
      select: { id: true },
    }),
  ]);
  if (!supplier) return { success: false, error: "Supplier not found" };
  if (!location) return { success: false, error: "Location not found" };
  if (products.length !== new Set(parsed.data.items.map((i) => i.productId)).size) {
    return { success: false, error: "A product on this purchase no longer exists" };
  }

  const total = round2(
    parsed.data.items.reduce(
      (sum, item) => sum + item.quantity * item.unitCost,
      0
    )
  );

  try {
    const purchase = await prisma.$transaction(async (tx) => {
      const created = await tx.purchase.create({
        data: {
          supplierId: parsed.data.supplierId,
          locationId: parsed.data.locationId,
          invoiceNo: parsed.data.invoiceNo?.trim() || null,
          total,
          status: parsed.data.receive ? "RECEIVED" : "ORDERED",
          items: {
            create: parsed.data.items.map((item) => ({
              productId: item.productId,
              quantity: item.quantity,
              unitCost: round2(item.unitCost),
              batchNumber: item.batchNumber?.trim() || null,
              expiryDate: item.expiryDate ? new Date(item.expiryDate) : null,
            })),
          },
        },
      });

      if (parsed.data.receive) {
        await applyReceivedPurchase(tx, {
          purchaseId: created.id,
          invoiceNo: created.invoiceNo,
          items: parsed.data.items,
          locationId: location.id,
          mirrorsOnline: location.type === "ONLINE",
          userId: session.id,
        });
      }

      return created;
    });

    revalidatePurchases();
    return { success: true, purchaseId: purchase.id };
  } catch (e) {
    if (e instanceof StockError || e instanceof PurchaseError) {
      return { success: false, error: e.message };
    }
    throw e;
  }
}

export async function receivePurchaseAction(
  purchaseId: string
): Promise<ActionResult> {
  const session = await authorize("purchases.manage");
  if (!session) return { success: false, error: PERMISSION_ERROR };

  const purchase = await prisma.purchase.findUnique({
    where: { id: purchaseId },
    include: { items: true, location: { select: { id: true, type: true } } },
  });
  if (!purchase) return { success: false, error: "Purchase not found" };
  if (purchase.status !== "ORDERED") {
    return {
      success: false,
      error: `This purchase is already ${purchase.status.toLowerCase()}`,
    };
  }

  try {
    await prisma.$transaction(async (tx) => {
      const claimed = await tx.purchase.updateMany({
        where: { id: purchaseId, status: "ORDERED" },
        data: { status: "RECEIVED" },
      });
      if (claimed.count === 0) {
        throw new PurchaseError("This purchase was already processed");
      }

      await applyReceivedPurchase(tx, {
        purchaseId: purchase.id,
        invoiceNo: purchase.invoiceNo,
        items: purchase.items.map((item) => ({
          productId: item.productId,
          quantity: item.quantity,
          unitCost: Number(item.unitCost),
          batchNumber: item.batchNumber ?? undefined,
          expiryDate: item.expiryDate
            ? item.expiryDate.toISOString().slice(0, 10)
            : undefined,
        })),
        locationId: purchase.locationId,
        mirrorsOnline: purchase.location.type === "ONLINE",
        userId: session.id,
      });
    });
  } catch (e) {
    if (e instanceof StockError || e instanceof PurchaseError) {
      return { success: false, error: e.message };
    }
    throw e;
  }

  revalidatePurchases();
  revalidatePath(`/admin/purchases/${purchaseId}`);
  return { success: true };
}

export async function cancelPurchaseAction(
  purchaseId: string
): Promise<ActionResult> {
  const session = await authorize("purchases.manage");
  if (!session) return { success: false, error: PERMISSION_ERROR };

  const result = await prisma.purchase.updateMany({
    where: { id: purchaseId, status: "ORDERED" },
    data: { status: "CANCELLED" },
  });
  if (result.count === 0) {
    return {
      success: false,
      error: "Only an ordered (not received) purchase can be cancelled",
    };
  }

  revalidatePurchases();
  revalidatePath(`/admin/purchases/${purchaseId}`);
  return { success: true };
}
