import type { Prisma } from "@/prisma/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { round2 } from "@/lib/settings";

export type CouponValidation =
  | {
      ok: true;
      couponId: string;
      code: string;
      discount: number;
      description: string | null;
    }
  | { ok: false; error: string };

/** Validates a code for a given subtotal (and optional customer). */
export async function validateCoupon(
  rawCode: string,
  subtotal: number,
  userId?: string | null
): Promise<CouponValidation> {
  const code = rawCode.trim().toUpperCase();
  if (!code) return { ok: false, error: "Enter a coupon code" };

  const coupon = await prisma.coupon.findUnique({ where: { code } });
  if (!coupon || !coupon.isActive) {
    return { ok: false, error: "This coupon is not valid" };
  }

  const now = new Date();
  if (coupon.startsAt && coupon.startsAt > now) {
    return { ok: false, error: "This coupon is not active yet" };
  }
  if (coupon.endsAt && coupon.endsAt < now) {
    return { ok: false, error: "This coupon has expired" };
  }
  if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit) {
    return { ok: false, error: "This coupon has reached its usage limit" };
  }
  if (subtotal < Number(coupon.minSubtotal)) {
    return {
      ok: false,
      error: `Minimum spend for this coupon is ${Number(coupon.minSubtotal).toFixed(2)}`,
    };
  }

  if (userId) {
    const used = await prisma.couponRedemption.count({
      where: { couponId: coupon.id, userId },
    });
    if (used >= coupon.perUserLimit) {
      return { ok: false, error: "You have already used this coupon" };
    }
  }

  let discount =
    coupon.type === "PERCENT"
      ? (subtotal * Number(coupon.value)) / 100
      : Number(coupon.value);
  if (coupon.maxDiscount !== null) {
    discount = Math.min(discount, Number(coupon.maxDiscount));
  }
  discount = round2(Math.min(discount, subtotal));

  if (discount <= 0) {
    return { ok: false, error: "This coupon gives no discount on this order" };
  }

  return {
    ok: true,
    couponId: coupon.id,
    code: coupon.code,
    discount,
    description: coupon.description,
  };
}

/** Claims one use of a coupon inside the order transaction. */
export async function redeemCoupon(
  tx: Prisma.TransactionClient,
  input: {
    couponId: string;
    orderId: string;
    userId?: string | null;
    amount: number;
  }
): Promise<void> {
  const coupon = await tx.coupon.findUnique({
    where: { id: input.couponId },
    select: { usageLimit: true, usedCount: true },
  });
  if (!coupon) throw new Error("Coupon not found");

  if (coupon.usageLimit !== null) {
    // Conditional update keeps the limit exact under concurrency.
    const claimed = await tx.coupon.updateMany({
      where: { id: input.couponId, usedCount: { lt: coupon.usageLimit } },
      data: { usedCount: { increment: 1 } },
    });
    if (claimed.count === 0) {
      throw new Error("This coupon has reached its usage limit");
    }
  } else {
    await tx.coupon.update({
      where: { id: input.couponId },
      data: { usedCount: { increment: 1 } },
    });
  }

  await tx.couponRedemption.create({
    data: {
      couponId: input.couponId,
      orderId: input.orderId,
      userId: input.userId ?? null,
      amount: input.amount,
    },
  });
}
