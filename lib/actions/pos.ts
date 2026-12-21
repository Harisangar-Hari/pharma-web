"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getPosStaff, POS_ROLES } from "@/lib/auth-pos";
import { getStoreLocation, getStoreLocationById } from "@/lib/locations";
import { generateOrderNumber } from "@/lib/order-number";
import { validateCoupon, redeemCoupon } from "@/lib/coupons";
import { ensureOpenShift } from "@/lib/shifts";
import { computeTax, getStoreSettings, round2 } from "@/lib/settings";
import {
  assertSellableStock,
  consumeBatches,
  isProductStockExpired,
  moveStock,
  StockError,
  type ConsumedBatchInfo,
} from "@/lib/stock";
import { awardOrderPoints } from "@/lib/loyalty";
import { savePrescriptionUpload } from "@/lib/prescription-files";
import type {
  CreatedVoucher,
  PosCustomer,
  PosProduct,
  PosVoucher,
} from "@/lib/pos-types";
import {
  convertVoucherSchema,
  createVoucherSchema,
  voucherLookupSchema,
  type ConvertVoucherInput,
  type CreateVoucherInput,
} from "@/lib/validators/pos";

/** How long a draft voucher stays valid at the counter. */
const VOUCHER_TTL_HOURS = 4;

class PosError extends Error {}

function isUniqueViolation(e: unknown) {
  return (
    typeof e === "object" &&
    e !== null &&
    (e as { code?: unknown }).code === "P2002"
  );
}

function dayPrefix(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `V-${y}${m}${d}-`;
}

async function nextVoucherNumber(): Promise<string> {
  const prefix = dayPrefix();
  const last = await prisma.voucher.findFirst({
    where: { voucherNumber: { startsWith: prefix } },
    orderBy: { voucherNumber: "desc" },
    select: { voucherNumber: true },
  });

  const lastSeq = last
    ? Number.parseInt(last.voucherNumber.slice(prefix.length), 10)
    : 0;
  const next = Number.isFinite(lastSeq) ? lastSeq + 1 : 1;
  return `${prefix}${String(next).padStart(4, "0")}`;
}

/** Product lookup for the dispenser counter (name, SKU or barcode). */
export async function searchProductsForPosAction(
  query: string,
  locationId?: string
): Promise<{ success: true; products: PosProduct[] } | { success: false; error: string }> {
  const session = await getPosStaff(POS_ROLES);
  if (!session) return { success: false, error: "Not authorized" };

  const q = typeof query === "string" ? query.trim() : "";
  const store = locationId
    ? await getStoreLocationById(locationId)
    : await getStoreLocation();

  const products = await prisma.product.findMany({
    where: {
      isActive: true,
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" as const } },
              { sku: { contains: q, mode: "insensitive" as const } },
              { barcode: { contains: q, mode: "insensitive" as const } },
              { manufacturer: { contains: q, mode: "insensitive" as const } },
            ],
          }
        : {}),
    },
    orderBy: { name: "asc" },
    take: 20,
    select: {
      id: true,
      name: true,
      sku: true,
      barcode: true,
      price: true,
      requiresPrescription: true,
      expiryDate: true,
      inventoryItems: {
        where: { locationId: store.id },
        select: { quantity: true },
      },
      batches: {
        where: { locationId: store.id, quantity: { gt: 0 } },
        select: { quantity: true, expiryDate: true },
      },
    },
  });

  return {
    success: true,
    products: products.map((p) => ({
      id: p.id,
      name: p.name,
      sku: p.sku,
      barcode: p.barcode,
      price: Number(p.price),
      requiresPrescription: p.requiresPrescription,
      storeQuantity: p.inventoryItems[0]?.quantity ?? 0,
      expired: isProductStockExpired(p, p.batches),
    })),
  };
}

/** Customer search for the cash counter (name, phone or email). */
export async function searchCustomersForPosAction(
  query: string
): Promise<{ success: true; customers: PosCustomer[] } | { success: false; error: string }> {
  const session = await getPosStaff(["CASHIER", "ADMIN"]);
  if (!session) return { success: false, error: "Not authorized" };

  const q = typeof query === "string" ? query.trim() : "";
  const customers = await prisma.user.findMany({
    where: {
      role: "CUSTOMER",
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" as const } },
              { phone: { contains: q, mode: "insensitive" as const } },
              { email: { contains: q, mode: "insensitive" as const } },
            ],
          }
        : {}),
    },
    orderBy: { name: "asc" },
    take: 10,
    select: {
      id: true,
      name: true,
      phone: true,
      email: true,
      creditBalance: true,
    },
  });

  return {
    success: true,
    customers: customers.map((customer) => ({
      id: customer.id,
      name: customer.name,
      phone: customer.phone,
      email: customer.email,
      creditBalance: Number(customer.creditBalance),
    })),
  };
}

/**
 * Creates a DRAFT voucher. Stock is intentionally NOT touched here: it is only
 * decremented when the cashier converts the voucher into a bill.
 */
export async function createVoucherAction(
  input: CreateVoucherInput
): Promise<{ success: true; voucher: CreatedVoucher } | { success: false; error: string }> {
  const session = await getPosStaff(["DISPENSER", "PHARMACIST", "ADMIN"]);
  if (!session) return { success: false, error: "Not authorized" };

  const parsed = createVoucherSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const wanted = new Map<string, number>();
  for (const line of parsed.data.items) {
    wanted.set(line.productId, (wanted.get(line.productId) ?? 0) + line.quantity);
  }

  const products = await prisma.product.findMany({
    where: { id: { in: [...wanted.keys()] }, isActive: true },
    select: { id: true, name: true, price: true },
  });

  if (products.length !== wanted.size) {
    return { success: false, error: "One or more products are unavailable" };
  }

  const prescriptionId = parsed.data.prescriptionId ?? null;
  if (prescriptionId) {
    const rx = await prisma.prescription.findUnique({
      where: { id: prescriptionId },
      select: { id: true },
    });
    if (!rx) return { success: false, error: "Prescription not found" };
  }

  const store = parsed.data.locationId
    ? await prisma.location.findFirst({
        where: { id: parsed.data.locationId, type: "STORE", isActive: true },
      })
    : await getStoreLocation();
  if (!store) return { success: false, error: "Counter branch not found" };

  try {
    for (const [productId, quantity] of wanted) {
      const product = products.find((row) => row.id === productId);
      await assertSellableStock(prisma, {
        productId,
        locationId: store.id,
        quantity,
        productName: product?.name,
      });
    }
  } catch (e) {
    if (e instanceof StockError) return { success: false, error: e.message };
    throw e;
  }

  const notes = parsed.data.notes?.trim() || null;
  const expiresAt = new Date(Date.now() + VOUCHER_TTL_HOURS * 60 * 60 * 1000);

  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const voucherNumber = await nextVoucherNumber();

      const voucher = await prisma.voucher.create({
        data: {
          voucherNumber,
          barcode: voucherNumber,
          status: "DRAFT",
          createdById: session.id,
          locationId: store.id,
          prescriptionId,
          notes,
          expiresAt,
          items: {
            create: products.map((p) => ({
              productId: p.id,
              name: p.name,
              price: p.price,
              quantity: wanted.get(p.id) ?? 1,
            })),
          },
        },
        select: { id: true, voucherNumber: true, barcode: true },
      });

      revalidatePath("/pos/cash/queue");
      return {
        success: true,
        voucher: {
          voucherId: voucher.id,
          voucherNumber: voucher.voucherNumber,
          barcode: voucher.barcode,
          locationName: store.name,
        },
      };
    } catch (e) {
      // Another dispenser took this number; recompute and retry.
      if (isUniqueViolation(e)) continue;
      throw e;
    }
  }

  return {
    success: false,
    error: "Could not allocate a voucher number. Please try again.",
  };
}

/** Cashier lookup by scanned barcode or typed voucher number. */
export async function lookupVoucherAction(
  code: string
): Promise<{ success: true; voucher: PosVoucher } | { success: false; error: string }> {
  const session = await getPosStaff(["CASHIER", "ADMIN"]);
  if (!session) return { success: false, error: "Not authorized" };

  const parsed = voucherLookupSchema.safeParse(code);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const value = parsed.data;
  const voucher = await prisma.voucher.findFirst({
    where: { OR: [{ voucherNumber: value }, { barcode: value }] },
    include: {
      items: {
        orderBy: { name: "asc" },
        select: {
          id: true,
          productId: true,
          name: true,
          price: true,
          quantity: true,
        },
      },
      createdBy: { select: { name: true } },
      location: { select: { id: true, name: true } },
      prescription: { select: { id: true, status: true } },
    },
  });

  if (!voucher) {
    return { success: false, error: `No voucher found for "${value}"` };
  }

  if (voucher.status !== "DRAFT") {
    return {
      success: false,
      error: `Voucher ${voucher.voucherNumber} is ${voucher.status.toLowerCase()}`,
    };
  }

  if (voucher.expiresAt && voucher.expiresAt.getTime() < Date.now()) {
    await prisma.voucher.updateMany({
      where: { id: voucher.id, status: "DRAFT" },
      data: { status: "EXPIRED" },
    });
    revalidatePath("/pos/cash/queue");
    return {
      success: false,
      error: `Voucher ${voucher.voucherNumber} has expired`,
    };
  }

  const items = voucher.items.map((it) => ({
    id: it.id,
    productId: it.productId,
    name: it.name,
    price: Number(it.price),
    quantity: it.quantity,
  }));

  return {
    success: true,
    voucher: {
      id: voucher.id,
      voucherNumber: voucher.voucherNumber,
      barcode: voucher.barcode,
      status: voucher.status,
      notes: voucher.notes,
      createdAt: voucher.createdAt.toISOString(),
      expiresAt: voucher.expiresAt ? voucher.expiresAt.toISOString() : null,
      createdByName: voucher.createdBy.name,
      locationId: voucher.location.id,
      locationName: voucher.location.name,
      prescription: voucher.prescription
        ? { id: voucher.prescription.id, status: voucher.prescription.status }
        : null,
      items,
      total: items.reduce((sum, it) => sum + it.price * it.quantity, 0),
    },
  };
}

/**
 * Converts a DRAFT voucher into a paid counter bill: creates the Order,
 * decrements that branch's stock through the ledger and records the shift.
 */
export async function convertVoucherToBillAction(
  input: ConvertVoucherInput
): Promise<
  | {
      success: true;
      orderId: string;
      orderNumber: string;
      subtotal: number;
      discount: number;
      tax: number;
      total: number;
      change: number;
      paymentMethod: "CASH" | "CARD" | "STORE_CREDIT";
    }
  | { success: false; error: string }
> {
  const session = await getPosStaff(["CASHIER", "ADMIN"]);
  if (!session) return { success: false, error: "Not authorized" };

  const parsed = convertVoucherSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const { voucherId, paymentMethod } = parsed.data;
  const settings = await getStoreSettings();

  // Expire stale drafts before starting the transaction (the write must stick).
  const draft = await prisma.voucher.findUnique({
    where: { id: voucherId },
    select: { id: true, status: true, expiresAt: true, voucherNumber: true },
  });
  if (!draft) return { success: false, error: "Voucher not found" };
  if (draft.status !== "DRAFT") {
    return {
      success: false,
      error: `Voucher ${draft.voucherNumber} is ${draft.status.toLowerCase()}`,
    };
  }
  if (draft.expiresAt && draft.expiresAt.getTime() < Date.now()) {
    await prisma.voucher.updateMany({
      where: { id: voucherId, status: "DRAFT" },
      data: { status: "EXPIRED" },
    });
    revalidatePath("/pos/cash/queue");
    return {
      success: false,
      error: `Voucher ${draft.voucherNumber} has expired`,
    };
  }

  const selectedCustomer = parsed.data.customerId
    ? await prisma.user.findFirst({
        where: { id: parsed.data.customerId, role: "CUSTOMER" },
        select: { id: true, name: true, phone: true, creditBalance: true },
      })
    : null;
  if (parsed.data.customerId && !selectedCustomer) {
    return { success: false, error: "The selected customer was not found" };
  }

  const customerName =
    selectedCustomer?.name ?? (parsed.data.customerName?.trim() || null);
  const customerPhone =
    selectedCustomer?.phone ?? (parsed.data.customerPhone?.trim() || null);
  let orderUserId: string | null = selectedCustomer?.id ?? null;
  if (!orderUserId && customerPhone) {
    const byPhone = await prisma.user.findFirst({
      where: { phone: customerPhone, role: "CUSTOMER" },
      select: { id: true },
    });
    orderUserId = byPhone?.id ?? null;
  }

  const priced = await prisma.voucher.findUnique({
    where: { id: voucherId },
    include: { items: true },
  });
  if (!priced || !priced.items.length) {
    return { success: false, error: "This voucher has no items" };
  }
  const subtotal = round2(
    priced.items.reduce((sum, it) => sum + Number(it.price) * it.quantity, 0)
  );

  const coupon = parsed.data.couponCode?.trim()
    ? await validateCoupon(parsed.data.couponCode, subtotal, null)
    : null;
  if (coupon && !coupon.ok) return { success: false, error: coupon.error };
  const discount = coupon?.ok ? coupon.discount : 0;
  const discounted = round2(subtotal - discount);
  const tax = computeTax(discounted, settings);
  const total = settings.taxInclusive ? discounted : round2(discounted + tax);

  let creditUserId: string | null = null;
  if (paymentMethod === "STORE_CREDIT") {
    if (!orderUserId) {
      return {
        success: false,
        error: "Select a customer to use store credit",
      };
    }
    const creditBalance = selectedCustomer
      ? Number(selectedCustomer.creditBalance)
      : Number(
          (
            await prisma.user.findUnique({
              where: { id: orderUserId },
              select: { creditBalance: true },
            })
          )?.creditBalance ?? 0
        );
    if (creditBalance < total) {
      return {
        success: false,
        error: `Customer credit is ${creditBalance.toFixed(2)}, bill is ${total.toFixed(2)}`,
      };
    }
    creditUserId = orderUserId;
  }

  const loyaltyUserId = orderUserId;

  const cashReceived = parsed.data.cashReceived;
  if (paymentMethod === "CASH") {
    if (cashReceived === undefined) {
      return { success: false, error: "Enter the cash received" };
    }
    if (cashReceived < total) {
      return { success: false, error: "Cash received is less than the total" };
    }
  }

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const bill = await prisma.$transaction(async (tx) => {
        // Claim the draft first so two cashiers can never bill it twice.
        const claimed = await tx.voucher.updateMany({
          where: { id: voucherId, status: "DRAFT" },
          data: { status: "CONVERTED" },
        });
        if (claimed.count === 0) {
          throw new PosError("This voucher has already been processed.");
        }

        const voucher = await tx.voucher.findUnique({
          where: { id: voucherId },
          include: {
            items: { orderBy: { name: "asc" } },
            location: { select: { id: true, type: true } },
          },
        });
        if (!voucher) throw new PosError("Voucher not found");
        if (!voucher.items.length) throw new PosError("This voucher has no items");

        const shift = await ensureOpenShift(tx, voucher.locationId, session.id);
        const costs = await tx.product.findMany({
          where: { id: { in: voucher.items.map((item) => item.productId) } },
          select: { id: true, costPrice: true },
        });
        const costByProduct = new Map(
          costs.map((row) => [row.id, Number(row.costPrice)])
        );

        const consumedBatches = new Map<string, ConsumedBatchInfo>();
        for (const item of voucher.items) {
          await moveStock(tx, {
            productId: item.productId,
            locationId: voucher.locationId,
            delta: -item.quantity,
            type: "SALE",
            reference: voucher.voucherNumber,
            note: "Counter bill",
            createdById: session.id,
            mirrorOnline: voucher.location.type === "ONLINE",
          });
          const consumed = await consumeBatches(tx, {
            productId: item.productId,
            locationId: voucher.locationId,
            quantity: item.quantity,
            reference: voucher.voucherNumber,
            productName: item.name,
          });
          consumedBatches.set(item.id, consumed);
        }

        const order = await tx.order.create({
          data: {
            orderNumber: generateOrderNumber(),
            userId: loyaltyUserId,
            addressId: null,
            locationId: voucher.locationId,
            shiftId: shift.id,
            customerName,
            customerPhone,
            status: "DELIVERED",
            paymentStatus: "PAID",
            paymentMethod,
            subtotal,
            discount,
            tax,
            shipping: 0,
            total,
            creditUsed: paymentMethod === "STORE_CREDIT" ? total : 0,
            couponCode: coupon?.ok ? coupon.code : null,
            notes: voucher.notes,
            items: {
              create: voucher.items.map((it) => {
                const batch = consumedBatches.get(it.id);
                return {
                  productId: it.productId,
                  name: it.name,
                  price: it.price,
                  costPrice: costByProduct.get(it.productId) ?? 0,
                  quantity: it.quantity,
                  batchNumber: batch?.batchNumber ?? null,
                  batchExpiry: batch?.expiryDate ?? null,
                };
              }),
            },
          },
          select: { id: true, orderNumber: true },
        });

        for (const item of voucher.items) {
          await tx.product.update({
            where: { id: item.productId },
            data: { totalSold: { increment: item.quantity } },
          });
        }

        if (coupon?.ok) {
          await redeemCoupon(tx, {
            couponId: coupon.couponId,
            orderId: order.id,
            userId: creditUserId,
            amount: coupon.discount,
          });
        }

        if (creditUserId) {
          const updated = await tx.user.update({
            where: { id: creditUserId },
            data: { creditBalance: { decrement: total } },
            select: { creditBalance: true },
          });
          if (Number(updated.creditBalance) < 0) {
            throw new PosError("Customer credit is not enough for this bill");
          }
          await tx.creditTransaction.create({
            data: {
              userId: creditUserId,
              type: "PAYMENT",
              amount: -total,
              balanceAfter: updated.creditBalance,
              reference: order.orderNumber,
              note: "Counter bill paid with store credit",
              createdById: session.id,
            },
          });
        }

        if (loyaltyUserId) {
          await awardOrderPoints(tx, {
            orderId: order.id,
            userId: loyaltyUserId,
            total,
            reference: order.orderNumber,
            settings,
            createdById: session.id,
          });
        }

        await tx.voucher.update({
          where: { id: voucherId },
          data: { convertedOrderId: order.id },
        });

        const change =
          paymentMethod === "CASH" && cashReceived !== undefined
            ? round2(cashReceived - total)
            : 0;

        return {
          orderId: order.id,
          orderNumber: order.orderNumber,
          change,
        };
      }, { maxWait: 10000, timeout: 30000 });

      revalidatePath("/pos/cash/queue");
      revalidatePath("/admin/orders");
      revalidatePath("/admin/sales");
      revalidatePath("/admin/shifts");
      revalidatePath("/admin/loyalty");
      revalidatePath("/account/loyalty");
      revalidateTag("products", "max");

      return {
        success: true,
        ...bill,
        subtotal,
        discount,
        tax,
        total,
        paymentMethod,
      };
    } catch (e) {
      if (e instanceof PosError || e instanceof StockError) {
        return { success: false, error: e.message };
      }
      if (isUniqueViolation(e)) continue;
      throw e;
    }
  }

  return {
    success: false,
    error: "Could not create the bill right now. Please try again.",
  };
}

/** Uploads a prescription for a walk-in customer at the counter. */
export async function uploadWalkInPrescriptionAction(
  formData: FormData
): Promise<
  | { success: true; prescriptionId: string; status: string }
  | { success: false; error: string }
> {
  const session = await getPosStaff(["DISPENSER", "PHARMACIST", "ADMIN"]);
  if (!session) return { success: false, error: "Not authorized" };

  const stored = await savePrescriptionUpload(formData.get("file") as File | null);
  if (!stored.ok) return { success: false, error: stored.error };

  const customerName = String(formData.get("customerName") ?? "").trim() || null;
  const customerPhone = String(formData.get("customerPhone") ?? "").trim() || null;
  const approved = session.role === "PHARMACIST" || session.role === "ADMIN";

  try {
    await prisma.prescription.create({
      data: {
        id: stored.id,
        userId: null,
        customerName,
        customerPhone,
        uploadedById: session.id,
        fileUrl: stored.fileUrl,
        status: approved ? "APPROVED" : "PENDING",
        reviewedById: approved ? session.id : null,
        reviewedAt: approved ? new Date() : null,
      },
    });
  } catch {
    return { success: false, error: "Could not save the prescription" };
  }

  revalidatePath("/admin/prescriptions");
  revalidatePath("/pos/dispense");
  return {
    success: true,
    prescriptionId: stored.id,
    status: approved ? "APPROVED" : "PENDING",
  };
}

/** Cancels a draft voucher. Never touches stock. */
export async function cancelVoucherAction(
  voucherId: string
): Promise<{ success: true } | { success: false; error: string }> {
  const session = await getPosStaff(POS_ROLES);
  if (!session) return { success: false, error: "Not authorized" };

  if (!voucherId) return { success: false, error: "Voucher not found" };

  const result = await prisma.voucher.updateMany({
    where: { id: voucherId, status: "DRAFT" },
    data: { status: "CANCELLED" },
  });

  if (result.count === 0) {
    return { success: false, error: "Only draft vouchers can be cancelled" };
  }

  revalidatePath("/pos/cash/queue");
  return { success: true };
}
