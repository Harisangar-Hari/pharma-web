"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { prisma } from "@/lib/prisma";
import { authorize, PERMISSION_ERROR } from "@/lib/permissions";
import { productSchema, type ProductInput } from "@/lib/validators/admin";
import { ORDER_TRANSITIONS } from "@/lib/order-transitions";
import { getOnlineLocation, getStoreLocation } from "@/lib/locations";
import { moveStock, restockBatch, StockError } from "@/lib/stock";
import { getStoreSettings } from "@/lib/settings";
import { awardOrderPoints, reverseOrderLoyalty } from "@/lib/loyalty";
import type { OrderStatus } from "@/prisma/generated/prisma/client";

function isUniqueViolation(e: unknown) {
  return (
    typeof e === "object" &&
    e !== null &&
    (e as { code?: unknown }).code === "P2002"
  );
}

export async function approvePrescriptionAction(
  prescriptionId: string
): Promise<{ success: true } | { success: false; error: string }> {
  const session = await authorize("prescriptions.review");
  if (!session) return { success: false, error: PERMISSION_ERROR };

  const rx = await prisma.prescription.findUnique({
    where: { id: prescriptionId },
  });
  if (!rx) return { success: false, error: "Prescription not found" };

  await prisma.prescription.update({
    where: { id: prescriptionId },
    data: {
      status: "APPROVED",
      reviewedById: session.id,
      reviewedAt: new Date(),
    },
  });

  await prisma.order.updateMany({
    where: { prescriptionId, status: "PENDING_APPROVAL" },
    data: { status: "CONFIRMED" },
  });

  revalidatePath("/admin/prescriptions");
  revalidatePath("/admin/orders");
  revalidatePath("/account/orders");
  return { success: true };
}

export async function rejectPrescriptionAction(
  prescriptionId: string,
  note: string
): Promise<{ success: true } | { success: false; error: string }> {
  const session = await authorize("prescriptions.review");
  if (!session) return { success: false, error: PERMISSION_ERROR };
  if (!note.trim())
    return { success: false, error: "Rejection reason is required" };

  const rx = await prisma.prescription.findUnique({
    where: { id: prescriptionId },
  });
  if (!rx) return { success: false, error: "Prescription not found" };

  await prisma.prescription.update({
    where: { id: prescriptionId },
    data: {
      status: "REJECTED",
      pharmacistNote: note.trim(),
      reviewedById: session.id,
      reviewedAt: new Date(),
    },
  });

  await prisma.order.updateMany({
    where: { prescriptionId, status: "PENDING_APPROVAL" },
    data: { status: "CANCELLED" },
  });

  revalidatePath("/admin/prescriptions");
  revalidatePath("/admin/orders");
  revalidatePath("/account/orders");
  return { success: true };
}

export async function updateOrderStatusAction(
  orderId: string,
  newStatus: string
): Promise<{ success: true } | { success: false; error: string }> {
  const session = await authorize("orders.manage");
  if (!session) return { success: false, error: PERMISSION_ERROR };

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { location: { select: { id: true, type: true } } },
  });
  if (!order) return { success: false, error: "Order not found" };

  const allowed = ORDER_TRANSITIONS[order.status] ?? [];
  if (!allowed.includes(newStatus)) {
    return {
      success: false,
      error: `Cannot move from ${order.status} to ${newStatus}`,
    };
  }

  if (newStatus === "CONFIRMED" && order.prescriptionId) {
    const rx = await prisma.prescription.findUnique({
      where: { id: order.prescriptionId },
      select: { status: true },
    });
    if (!rx || rx.status !== "APPROVED") {
      return {
        success: false,
        error: "Approve the prescription before confirming this order.",
      };
    }
  }

  const statusEnum = newStatus as OrderStatus;
  const data: { status: OrderStatus; paymentStatus?: "PAID" } = {
    status: statusEnum,
  };

  if (
    newStatus === "DELIVERED" &&
    order.paymentMethod === "COD" &&
    order.paymentStatus === "UNPAID"
  ) {
    data.paymentStatus = "PAID";
  }

  if (newStatus === "CANCELLED") {
    const items = await prisma.orderItem.findMany({ where: { orderId } });
    const locationId = order.locationId ?? (await getOnlineLocation()).id;
    const restoresOnline =
      !order.location || order.location.type === "ONLINE";

    try {
      await prisma.$transaction(async (tx) => {
        for (const it of items) {
          await moveStock(tx, {
            productId: it.productId,
            locationId,
            delta: it.quantity,
            type: "CANCELLATION",
            reference: order.orderNumber,
            note: "Order cancelled by staff",
            createdById: session.id,
            mirrorOnline: restoresOnline,
          });
          await restockBatch(tx, {
            productId: it.productId,
            locationId,
            quantity: it.quantity,
            batchNumber: `CANCELLED-${order.orderNumber}`,
            costPrice: Number(it.costPrice),
          });
          await tx.product.update({
            where: { id: it.productId },
            data: { totalSold: { decrement: it.quantity } },
          });
        }
        await tx.order.update({ where: { id: orderId }, data });
        await reverseOrderLoyalty(tx, orderId, "Order cancelled by staff", session.id);
      });
    } catch (e) {
      if (e instanceof StockError) {
        return { success: false, error: e.message };
      }
      throw e;
    }
    revalidateTag("products", "max");
  } else if (
    newStatus === "DELIVERED" &&
    order.userId &&
    data.paymentStatus === "PAID"
  ) {
    const settings = await getStoreSettings();
    await prisma.$transaction(async (tx) => {
      await tx.order.update({ where: { id: orderId }, data });
      await awardOrderPoints(tx, {
        orderId,
        userId: order.userId!,
        total: Number(order.total),
        reference: order.orderNumber,
        settings,
        createdById: session.id,
      });
    });
  } else {
    await prisma.order.update({ where: { id: orderId }, data });
  }

  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${orderId}`);
  revalidatePath("/account/orders");
  revalidatePath(`/account/orders/${orderId}`);
  revalidatePath("/account/loyalty");
  revalidatePath("/admin/loyalty");
  return { success: true };
}

export async function createProductAction(
  input: ProductInput
): Promise<
  { success: true; productId: string } | { success: false; error: string }
> {
  const session = await authorize("products.manage");
  if (!session) return { success: false, error: PERMISSION_ERROR };

  const parsed = productSchema.safeParse(input);
  if (!parsed.success)
    return { success: false, error: parsed.error.issues[0].message };

  try {
    const product = await prisma.$transaction(async (tx) => {
      const created = await tx.product.create({
        data: {
          name: parsed.data.name,
          slug: parsed.data.slug,
          sku: parsed.data.sku,
          shortDescription: parsed.data.shortDescription || null,
          description: parsed.data.description || null,
          ingredients: parsed.data.ingredients || null,
          dosage: parsed.data.dosage || null,
          manufacturer: parsed.data.manufacturer || null,
          costPrice: parsed.data.costPrice,
          price: parsed.data.price,
          mrp: parsed.data.mrp,
          stock: 0,
          categoryId: parsed.data.categoryId,
          brandId: parsed.data.brandId || null,
          requiresPrescription: parsed.data.requiresPrescription,
          isActive: parsed.data.isActive,
          images: parsed.data.images,
          expiryDate: parsed.data.expiryDate
            ? new Date(parsed.data.expiryDate)
            : null,
          expiryAlertDays: parsed.data.expiryAlertDays,
          batchNumber: parsed.data.batchNumber || null,
        },
      });

      const [online, store] = await Promise.all([
        getOnlineLocation(),
        getStoreLocation(),
      ]);

      // Opening stock exists at both the warehouse and the counter.
      await moveStock(tx, {
        productId: created.id,
        locationId: online.id,
        delta: parsed.data.stock,
        type: "ADJUSTMENT",
        reference: "OPENING",
        note: "Opening stock",
        createdById: session.id,
        mirrorOnline: true,
      });
      await moveStock(tx, {
        productId: created.id,
        locationId: store.id,
        delta: parsed.data.stock,
        type: "ADJUSTMENT",
        reference: "OPENING",
        note: "Opening stock",
        createdById: session.id,
      });

      if (parsed.data.batchNumber) {
        for (const locationId of [online.id, store.id]) {
          await tx.productBatch.create({
            data: {
              productId: created.id,
              locationId,
              batchNumber: parsed.data.batchNumber,
              expiryDate: parsed.data.expiryDate
                ? new Date(parsed.data.expiryDate)
                : null,
              costPrice: parsed.data.costPrice,
              quantity: parsed.data.stock,
            },
          });
        }
      }

      return created;
    });

    revalidatePath("/admin/products");
    revalidatePath("/shop");
    revalidatePath("/");
    revalidateTag("products", "max");
    return { success: true, productId: product.id };
  } catch (e: unknown) {
    if (isUniqueViolation(e))
      return { success: false, error: "Slug, SKU or barcode already exists" };
    return { success: false, error: "Failed to create product" };
  }
}

export async function updateProductAction(
  productId: string,
  input: ProductInput
): Promise<{ success: true } | { success: false; error: string }> {
  const session = await authorize("products.manage");
  if (!session) return { success: false, error: PERMISSION_ERROR };

  const parsed = productSchema.safeParse(input);
  if (!parsed.success)
    return { success: false, error: parsed.error.issues[0].message };

  try {
    await prisma.$transaction(async (tx) => {
      await tx.product.update({
        where: { id: productId },
        data: {
          name: parsed.data.name,
          slug: parsed.data.slug,
          sku: parsed.data.sku,
          shortDescription: parsed.data.shortDescription || null,
          description: parsed.data.description || null,
          ingredients: parsed.data.ingredients || null,
          dosage: parsed.data.dosage || null,
          manufacturer: parsed.data.manufacturer || null,
          costPrice: parsed.data.costPrice,
          price: parsed.data.price,
          mrp: parsed.data.mrp,
          categoryId: parsed.data.categoryId,
          brandId: parsed.data.brandId || null,
          requiresPrescription: parsed.data.requiresPrescription,
          isActive: parsed.data.isActive,
          images: parsed.data.images,
          expiryDate: parsed.data.expiryDate
            ? new Date(parsed.data.expiryDate)
            : null,
          expiryAlertDays: parsed.data.expiryAlertDays,
          batchNumber: parsed.data.batchNumber || null,
        },
      });

      const [online, store] = await Promise.all([
        getOnlineLocation(),
        getStoreLocation(),
      ]);

      // The form's stock field is the ONLINE stock; the ledger records the delta.
      const current = await tx.inventoryItem.findUnique({
        where: {
          productId_locationId: { productId, locationId: online.id },
        },
        select: { quantity: true },
      });
      const delta = parsed.data.stock - (current?.quantity ?? 0);
      if (delta !== 0) {
        await moveStock(tx, {
          productId,
          locationId: online.id,
          delta,
          type: "ADJUSTMENT",
          reference: "PRODUCT-FORM",
          note: "Stock set from product form",
          createdById: session.id,
          mirrorOnline: true,
        });
      } else {
        // Keep the denormalised mirror exact even when nothing moved.
        await tx.product.update({
          where: { id: productId },
          data: { stock: current?.quantity ?? 0 },
        });
      }

      await tx.inventoryItem.createMany({
        data: [{ productId, locationId: store.id, quantity: 0 }],
        skipDuplicates: true,
      });

      if (parsed.data.batchNumber) {
        await tx.productBatch.upsert({
          where: {
            productId_locationId_batchNumber: {
              productId,
              locationId: online.id,
              batchNumber: parsed.data.batchNumber,
            },
          },
          update: {
            expiryDate: parsed.data.expiryDate
              ? new Date(parsed.data.expiryDate)
              : null,
          },
          create: {
            productId,
            locationId: online.id,
            batchNumber: parsed.data.batchNumber,
            expiryDate: parsed.data.expiryDate
              ? new Date(parsed.data.expiryDate)
              : null,
            costPrice: parsed.data.costPrice,
            quantity: 0,
          },
        });
      }
    });

    revalidatePath("/admin/products");
    revalidatePath("/shop");
    revalidatePath("/");
    revalidatePath(`/product/${parsed.data.slug}`);
    revalidateTag("products", "max");
    return { success: true };
  } catch (e: unknown) {
    if (isUniqueViolation(e))
      return { success: false, error: "Slug, SKU or barcode already exists" };
    return { success: false, error: "Failed to update product" };
  }
}

export async function toggleProductActiveAction(
  productId: string
): Promise<{ success: true } | { success: false; error: string }> {
  const session = await authorize("products.manage");
  if (!session) return { success: false, error: PERMISSION_ERROR };

  const product = await prisma.product.findUnique({
    where: { id: productId },
  });
  if (!product) return { success: false, error: "Product not found" };
  await prisma.product.update({
    where: { id: productId },
    data: { isActive: !product.isActive },
  });
  revalidatePath("/admin/products");
  revalidatePath("/shop");
  revalidatePath("/");
  revalidateTag("products", "max");
  return { success: true };
}
