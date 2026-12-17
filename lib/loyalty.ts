import type { Prisma } from "@/prisma/generated/prisma/client";
import { round2, type StoreSettings } from "@/lib/settings";

export function calcEarnedPoints(total: number, settings: StoreSettings): number {
  if (!settings.loyaltyEnabled || settings.loyaltyEarnPointsPer100 <= 0) return 0;
  if (!Number.isFinite(total) || total <= 0) return 0;
  return Math.floor((total / 100) * settings.loyaltyEarnPointsPer100);
}

export function calcPointsValue(points: number, settings: StoreSettings): number {
  if (!settings.loyaltyEnabled || settings.loyaltyPointValue <= 0) return 0;
  return round2(Math.max(0, points) * settings.loyaltyPointValue);
}

/** Largest number of available points that can be used against this amount. */
export function maxRedeemablePoints(
  available: number,
  total: number,
  settings: StoreSettings
): number {
  if (!settings.loyaltyEnabled || settings.loyaltyPointValue <= 0) return 0;
  if (!Number.isFinite(available) || available < settings.loyaltyMinRedeem) return 0;
  if (!Number.isFinite(total) || total <= 0) return 0;
  const byTotal = Math.floor(total / settings.loyaltyPointValue);
  return Math.max(0, Math.min(available, byTotal));
}

/** Adds earned points for a paid order. Safe to call more than once. */
export async function awardOrderPoints(
  tx: Prisma.TransactionClient,
  input: {
    orderId: string;
    userId: string;
    total: number;
    reference: string;
    settings: StoreSettings;
    createdById?: string | null;
  }
): Promise<number> {
  const earned = calcEarnedPoints(input.total, input.settings);
  if (earned <= 0) return 0;

  const claimed = await tx.order.updateMany({
    where: { id: input.orderId, pointsEarned: 0 },
    data: { pointsEarned: earned },
  });
  if (claimed.count === 0) return 0;

  const user = await tx.user.update({
    where: { id: input.userId },
    data: { loyaltyPoints: { increment: earned } },
    select: { loyaltyPoints: true },
  });

  await tx.loyaltyTransaction.create({
    data: {
      userId: input.userId,
      type: "EARN",
      points: earned,
      balanceAfter: user.loyaltyPoints,
      reference: input.reference,
      note: "Points earned on purchase",
      createdById: input.createdById ?? null,
    },
  });

  return earned;
}

/**
 * Reverses points for a cancelled or fully returned order: removes points
 * earned and gives back any points redeemed. Safe to call more than once.
 */
export async function reverseOrderLoyalty(
  tx: Prisma.TransactionClient,
  orderId: string,
  reason: string,
  createdById?: string | null
): Promise<void> {
  const order = await tx.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      userId: true,
      orderNumber: true,
      pointsEarned: true,
      pointsRedeemed: true,
    },
  });
  if (!order || !order.userId) return;
  if (order.pointsEarned === 0 && order.pointsRedeemed === 0) return;

  const current = await tx.user.findUnique({
    where: { id: order.userId },
    select: { loyaltyPoints: true },
  });
  if (!current) return;

  let balance = current.loyaltyPoints;

  if (order.pointsEarned > 0) {
    const deduct = Math.min(balance, order.pointsEarned);
    if (deduct > 0) {
      const updated = await tx.user.update({
        where: { id: order.userId },
        data: { loyaltyPoints: { decrement: deduct } },
        select: { loyaltyPoints: true },
      });
      balance = updated.loyaltyPoints;
      await tx.loyaltyTransaction.create({
        data: {
          userId: order.userId,
          type: "REVERSAL",
          points: -deduct,
          balanceAfter: balance,
          reference: order.orderNumber,
          note: reason,
          createdById: createdById ?? null,
        },
      });
    }
  }

  if (order.pointsRedeemed > 0) {
    const updated = await tx.user.update({
      where: { id: order.userId },
      data: { loyaltyPoints: { increment: order.pointsRedeemed } },
      select: { loyaltyPoints: true },
    });
    balance = updated.loyaltyPoints;
    await tx.loyaltyTransaction.create({
      data: {
        userId: order.userId,
        type: "REVERSAL",
        points: order.pointsRedeemed,
        balanceAfter: balance,
        reference: order.orderNumber,
        note: `${reason} — redeemed points restored`,
        createdById: createdById ?? null,
      },
    });
  }

  await tx.order.update({
    where: { id: orderId },
    data: { pointsEarned: 0, pointsRedeemed: 0 },
  });
}
