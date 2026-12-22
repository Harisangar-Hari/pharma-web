"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { after } from "next/server";
import { prisma } from "@/lib/prisma";
import { sendNewOrderTelegramAlert } from "@/lib/notify/telegram";
import { getSession } from "@/lib/auth";
import { addressSchema, type AddressInput } from "@/lib/validators/checkout";
import { generateOrderNumber } from "@/lib/order-number";
import { getOnlineLocation } from "@/lib/locations";
import { validateCoupon, redeemCoupon } from "@/lib/coupons";
import { computeTax, getStoreSettings, round2 } from "@/lib/settings";
import {
  assertSellableStock,
  consumeBatches,
  moveStock,
  StockError,
} from "@/lib/stock";
import { findInteractions, type InteractionWarning } from "@/lib/interactions";
import { awardOrderPoints, maxRedeemablePoints } from "@/lib/loyalty";

type CartLine = { productId: string; quantity: number };

type PlaceOrderInput = {
  addressId: string;
  items: CartLine[];
  prescriptionId?: string | null;
  notes?: string;
  couponCode?: string;
  useCredit?: boolean;
  usePoints?: boolean;
};

type PlaceOrderResult =
  | { success: true; orderId: string }
  | { success: false; error: string };

class OutOfStockError extends Error {}

function isUniqueViolation(e: unknown) {
  return (
    typeof e === "object" &&
    e !== null &&
    (e as { code?: unknown }).code === "P2002"
  );
}

export async function saveAddressAction(
  input: AddressInput
): Promise<
  { success: true; addressId: string } | { success: false; error: string }
> {
  const session = await getSession();
  if (!session) return { success: false, error: "Not authenticated" };

  const parsed = addressSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const address = await prisma.address.create({
    data: {
      userId: session.id,
      label: parsed.data.label || null,
      line1: parsed.data.line1,
      line2: parsed.data.line2 || null,
      city: parsed.data.city,
      state: parsed.data.state,
      pincode: parsed.data.pincode,
      phone: parsed.data.phone,
    },
  });

  revalidatePath("/account/addresses");
  return { success: true, addressId: address.id };
}

/** Safety screen for the current cart (called by the checkout page). */
export async function checkInteractionsAction(
  productIds: string[]
): Promise<InteractionWarning[]> {
  if (!Array.isArray(productIds) || productIds.length < 2) return [];
  const products = await prisma.product.findMany({
    where: { id: { in: productIds.slice(0, 50) } },
    select: { name: true },
  });
  return findInteractions(products.map((product) => product.name));
}

/** Validate a coupon for the signed-in customer's cart, for display at checkout. */
export async function checkCouponAction(
  code: string,
  subtotal: number
): Promise<
  | { success: true; code: string; discount: number }
  | { success: false; error: string }
> {
  const session = await getSession();
  if (!session) return { success: false, error: "Not authenticated" };

  const result = await validateCoupon(code, subtotal, session.id);
  if (!result.ok) return { success: false, error: result.error };
  return { success: true, code: result.code, discount: result.discount };
}

export async function placeOrderAction(
  input: PlaceOrderInput
): Promise<PlaceOrderResult> {
  const session = await getSession();
  if (!session) return { success: false, error: "Not authenticated" };

  if (!input.items.length) {
    return { success: false, error: "Your cart is empty" };
  }

  const address = await prisma.address.findFirst({
    where: { id: input.addressId, userId: session.id },
  });
  if (!address) {
    return { success: false, error: "Invalid address" };
  }

  const productIds = input.items.map((i) => i.productId);
  const products = await prisma.product.findMany({
    where: { id: { in: productIds }, isActive: true },
  });

  if (products.length !== new Set(productIds).size) {
    return { success: false, error: "Some items are no longer available" };
  }

  const productMap = new Map(products.map((p) => [p.id, p]));
  const onlineLocation = await getOnlineLocation();
  const settings = await getStoreSettings();

  await prisma.inventoryItem.createMany({
    data: products.map((p) => ({
      productId: p.id,
      locationId: onlineLocation.id,
      quantity: p.stock,
    })),
    skipDuplicates: true,
  });

  const onlineInventory = await prisma.inventoryItem.findMany({
    where: { locationId: onlineLocation.id, productId: { in: productIds } },
    select: { productId: true, quantity: true },
  });
  const availableByProduct = new Map(
    onlineInventory.map((i) => [i.productId, i.quantity])
  );

  let subtotal = 0;
  let hasRx = false;
  const orderItemsData: {
    productId: string;
    name: string;
    price: number;
    costPrice: number;
    quantity: number;
    batchNumber: string | null;
    batchExpiry: Date | null;
  }[] = [];

  for (const line of input.items) {
    const product = productMap.get(line.productId);
    if (!product) {
      return { success: false, error: "Product not found" };
    }

    const available = availableByProduct.get(product.id) ?? 0;
    if (available < line.quantity) {
      return {
        success: false,
        error: `Not enough stock for ${product.name}. Only ${available} left.`,
      };
    }

    if (product.expiryDate) {
      const daysLeft = Math.floor(
        (product.expiryDate.getTime() - Date.now()) / 86_400_000
      );
      if (daysLeft < 0) {
        return {
          success: false,
          error: `${product.name} has expired and cannot be ordered.`,
        };
      }
      const alertDays = product.expiryAlertDays || settings.expiryAlertDays;
      if (daysLeft < alertDays) {
        return {
          success: false,
          error: `${product.name} is expiring soon (${daysLeft} days left) and cannot be shipped. Please contact us.`,
        };
      }
    }

    try {
      await assertSellableStock(prisma, {
        productId: product.id,
        locationId: onlineLocation.id,
        quantity: line.quantity,
        productName: product.name,
      });
    } catch (e) {
      if (e instanceof StockError) return { success: false, error: e.message };
      throw e;
    }

    if (product.requiresPrescription) hasRx = true;

    const price = Number(product.price);
    subtotal += price * line.quantity;
    orderItemsData.push({
      productId: product.id,
      name: product.name,
      price,
      costPrice: Number(product.costPrice),
      quantity: line.quantity,
      batchNumber: null,
      batchExpiry: null,
    });
  }
  subtotal = round2(subtotal);

  if (hasRx) {
    if (!input.prescriptionId) {
      return {
        success: false,
        error: "Prescription is required for one or more items",
      };
    }
    const rx = await prisma.prescription.findFirst({
      where: { id: input.prescriptionId, userId: session.id },
    });
    if (!rx) {
      return { success: false, error: "Invalid prescription" };
    }
  }

  const coupon = input.couponCode?.trim()
    ? await validateCoupon(input.couponCode, subtotal, session.id)
    : null;
  if (coupon && !coupon.ok) return { success: false, error: coupon.error };
  const discount = coupon?.ok ? coupon.discount : 0;

  const shipping = subtotal >= 499 ? 0 : 49;
  const discounted = round2(subtotal - discount);
  const tax = computeTax(discounted, settings);
  const totalBeforePoints = round2(
    (settings.taxInclusive ? discounted : discounted + tax) + shipping
  );

  const user = await prisma.user.findUnique({
    where: { id: session.id },
    select: { creditBalance: true, loyaltyPoints: true },
  });
  const pointsToRedeem = input.usePoints && settings.loyaltyEnabled
    ? maxRedeemablePoints(
        Number(user?.loyaltyPoints ?? 0),
        totalBeforePoints,
        settings
      )
    : 0;
  const pointsDiscount = round2(
    Math.min(totalBeforePoints, pointsToRedeem * settings.loyaltyPointValue)
  );
  const total = round2(totalBeforePoints - pointsDiscount);

  const creditApplied = input.useCredit
    ? round2(Math.min(Number(user?.creditBalance ?? 0), total))
    : 0;
  const amountDue = round2(total - creditApplied);

  let createdOrder: { id: string; orderNumber: string } | null = null;

  for (let attempt = 0; attempt < 3 && !createdOrder; attempt++) {
    try {
      const created = await prisma.$transaction(async (tx) => {
        for (let index = 0; index < input.items.length; index++) {
          const line = input.items[index];
          const product = productMap.get(line.productId)!;

          await moveStock(tx, {
            productId: line.productId,
            locationId: onlineLocation.id,
            delta: -line.quantity,
            type: "SALE",
            reference: "ONLINE",
            note: "Online order",
            createdById: session.id,
            mirrorOnline: true,
          });
          const consumed = await consumeBatches(tx, {
            productId: line.productId,
            locationId: onlineLocation.id,
            quantity: line.quantity,
            reference: "ONLINE",
            productName: product.name,
          });
          orderItemsData[index].batchNumber = consumed.batchNumber;
          orderItemsData[index].batchExpiry = consumed.expiryDate;

          await tx.product.update({
            where: { id: line.productId },
            data: { totalSold: { increment: line.quantity } },
          });
        }

        const order = await tx.order.create({
          data: {
            orderNumber: generateOrderNumber(),
            userId: session.id,
            addressId: address.id,
            locationId: onlineLocation.id,
            prescriptionId: hasRx ? input.prescriptionId : null,
            status: hasRx ? "PENDING_APPROVAL" : "PENDING",
            paymentStatus: amountDue <= 0 ? "PAID" : "UNPAID",
            paymentMethod:
              amountDue <= 0
                ? creditApplied > 0
                  ? "STORE_CREDIT"
                  : "WALLET"
                : "COD",
            subtotal,
            discount,
            tax,
            shipping,
            total,
            creditUsed: creditApplied,
            pointsRedeemed: pointsToRedeem,
            pointsDiscount,
            couponCode: coupon?.ok ? coupon.code : null,
            notes: input.notes || null,
            items: {
              create: orderItemsData,
            },
          },
        });

        if (coupon?.ok) {
          await redeemCoupon(tx, {
            couponId: coupon.couponId,
            orderId: order.id,
            userId: session.id,
            amount: coupon.discount,
          });
        }

        if (pointsToRedeem > 0) {
          const deducted = await tx.user.updateMany({
            where: {
              id: session.id,
              loyaltyPoints: { gte: pointsToRedeem },
            },
            data: { loyaltyPoints: { decrement: pointsToRedeem } },
          });
          if (deducted.count === 0) {
            throw new OutOfStockError("Loyalty points are no longer available");
          }
          const updated = await tx.user.findUnique({
            where: { id: session.id },
            select: { loyaltyPoints: true },
          });
          await tx.loyaltyTransaction.create({
            data: {
              userId: session.id,
              type: "REDEEM",
              points: -pointsToRedeem,
              balanceAfter: updated?.loyaltyPoints ?? 0,
              reference: order.orderNumber,
              note: "Redeemed at online checkout",
            },
          });
        }

        if (creditApplied > 0) {
          const deducted = await tx.user.updateMany({
            where: { id: session.id, creditBalance: { gte: creditApplied } },
            data: { creditBalance: { decrement: creditApplied } },
          });
          if (deducted.count === 0) {
            throw new OutOfStockError("Store credit is no longer available");
          }
          const updated = await tx.user.findUnique({
            where: { id: session.id },
            select: { creditBalance: true },
          });
          await tx.creditTransaction.create({
            data: {
              userId: session.id,
              type: "PAYMENT",
              amount: -creditApplied,
              balanceAfter: updated?.creditBalance ?? 0,
              reference: order.orderNumber,
              note: "Applied at online checkout",
            },
          });
        }

        if (amountDue <= 0) {
          await awardOrderPoints(tx, {
            orderId: order.id,
            userId: session.id,
            total,
            reference: order.orderNumber,
            settings,
          });
        }

        return order;
      });

      createdOrder = { id: created.id, orderNumber: created.orderNumber };
    } catch (e) {
      if (e instanceof OutOfStockError || e instanceof StockError) {
        return { success: false, error: e.message };
      }
      if (isUniqueViolation(e)) continue;
      throw e;
    }
  }

  if (!createdOrder) {
    return {
      success: false,
      error: "Could not place the order right now. Please try again.",
    };
  }

  const orderId = createdOrder.id;
  const orderNumber = createdOrder.orderNumber;
  const totalQty = input.items.reduce((sum, i) => sum + i.quantity, 0);
  const itemsSummary =
    orderItemsData
      .slice(0, 5)
      .map((i) => `${i.name} x${i.quantity}`)
      .join(", ") + (orderItemsData.length > 5 ? ` +${orderItemsData.length - 5} more` : "");
  const paymentMethod =
    amountDue <= 0
      ? creditApplied > 0
        ? "STORE_CREDIT"
        : "WALLET"
      : "COD";

  after(() =>
    sendNewOrderTelegramAlert({
      orderNumber,
      customerName: session.name || "Customer",
      customerPhone: address.phone,
      items: `${totalQty} pcs: ${itemsSummary}`,
      total,
      paymentMethod,
      needsPrescription: hasRx,
      address: [
        address.line1,
        address.line2,
        address.city,
        `${address.state} ${address.pincode}`,
      ]
        .filter(Boolean)
        .join(", "),
      notes: input.notes,
    })
  );

  revalidatePath("/account/orders");
  revalidatePath("/account/loyalty");
  revalidatePath("/admin/orders");
  revalidatePath("/admin/sales");
  revalidatePath("/admin/loyalty");
  revalidateTag("products", "max");
  return { success: true, orderId };
}
