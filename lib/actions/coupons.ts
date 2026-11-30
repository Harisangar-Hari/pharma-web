"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { authorize, PERMISSION_ERROR } from "@/lib/permissions";
import { validateCoupon } from "@/lib/coupons";
import { round2 } from "@/lib/settings";
import {
  couponSchema,
  type CouponInput,
} from "@/lib/validators/operations";

type ActionResult = { success: true } | { success: false; error: string };

function toDate(value?: string) {
  if (!value?.trim()) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export async function validateCouponAction(
  code: string,
  subtotal: number
): Promise<
  | { success: true; code: string; discount: number; description: string | null }
  | { success: false; error: string }
> {
  const session = await getSession();
  const result = await validateCoupon(
    String(code ?? ""),
    Math.max(0, Number(subtotal) || 0),
    session?.id
  );
  if (!result.ok) return { success: false, error: result.error };
  return {
    success: true,
    code: result.code,
    discount: result.discount,
    description: result.description,
  };
}

export async function createCouponAction(
  input: CouponInput
): Promise<{ success: true; couponId: string } | { success: false; error: string }> {
  const session = await authorize("coupons.manage");
  if (!session) return { success: false, error: PERMISSION_ERROR };

  const parsed = couponSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  if (parsed.data.type === "PERCENT" && parsed.data.value > 100) {
    return { success: false, error: "A percentage cannot be more than 100" };
  }

  try {
    const coupon = await prisma.coupon.create({
      data: {
        code: parsed.data.code.toUpperCase(),
        description: parsed.data.description || null,
        type: parsed.data.type,
        value: round2(parsed.data.value),
        minSubtotal: round2(parsed.data.minSubtotal),
        maxDiscount:
          parsed.data.maxDiscount !== undefined
            ? round2(parsed.data.maxDiscount)
            : null,
        startsAt: toDate(parsed.data.startsAt),
        endsAt: toDate(parsed.data.endsAt),
        usageLimit: parsed.data.usageLimit ?? null,
        perUserLimit: parsed.data.perUserLimit,
        isActive: parsed.data.isActive,
      },
    });
    revalidatePath("/admin/coupons");
    return { success: true, couponId: coupon.id };
  } catch (e) {
    if (
      typeof e === "object" &&
      e !== null &&
      (e as { code?: string }).code === "P2002"
    ) {
      return { success: false, error: "That coupon code already exists" };
    }
    throw e;
  }
}

export async function updateCouponAction(
  couponId: string,
  input: CouponInput
): Promise<ActionResult> {
  const session = await authorize("coupons.manage");
  if (!session) return { success: false, error: PERMISSION_ERROR };

  const parsed = couponSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }
  if (parsed.data.type === "PERCENT" && parsed.data.value > 100) {
    return { success: false, error: "A percentage cannot be more than 100" };
  }

  try {
    await prisma.coupon.update({
      where: { id: couponId },
      data: {
        code: parsed.data.code.toUpperCase(),
        description: parsed.data.description || null,
        type: parsed.data.type,
        value: round2(parsed.data.value),
        minSubtotal: round2(parsed.data.minSubtotal),
        maxDiscount:
          parsed.data.maxDiscount !== undefined
            ? round2(parsed.data.maxDiscount)
            : null,
        startsAt: toDate(parsed.data.startsAt),
        endsAt: toDate(parsed.data.endsAt),
        usageLimit: parsed.data.usageLimit ?? null,
        perUserLimit: parsed.data.perUserLimit,
        isActive: parsed.data.isActive,
      },
    });
  } catch (e) {
    if (
      typeof e === "object" &&
      e !== null &&
      (e as { code?: string }).code === "P2002"
    ) {
      return { success: false, error: "That coupon code already exists" };
    }
    throw e;
  }

  revalidatePath("/admin/coupons");
  return { success: true };
}

export async function toggleCouponAction(
  couponId: string
): Promise<ActionResult> {
  const session = await authorize("coupons.manage");
  if (!session) return { success: false, error: PERMISSION_ERROR };

  const coupon = await prisma.coupon.findUnique({ where: { id: couponId } });
  if (!coupon) return { success: false, error: "Coupon not found" };

  await prisma.coupon.update({
    where: { id: couponId },
    data: { isActive: !coupon.isActive },
  });
  revalidatePath("/admin/coupons");
  return { success: true };
}

export async function deleteCouponAction(
  couponId: string
): Promise<ActionResult> {
  const session = await authorize("coupons.manage");
  if (!session) return { success: false, error: PERMISSION_ERROR };

  const redemptions = await prisma.couponRedemption.count({
    where: { couponId },
  });
  if (redemptions > 0) {
    return {
      success: false,
      error: "This coupon has been used. Deactivate it instead of deleting.",
    };
  }

  await prisma.coupon.delete({ where: { id: couponId } });
  revalidatePath("/admin/coupons");
  return { success: true };
}
