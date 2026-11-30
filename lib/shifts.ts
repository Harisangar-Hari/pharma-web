import type { Prisma } from "@/prisma/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { round2 } from "@/lib/settings";

function shiftPrefix(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `SH-${y}${m}${d}-`;
}

async function nextShiftNumber(tx: Prisma.TransactionClient) {
  const prefix = shiftPrefix();
  const last = await tx.shift.findFirst({
    where: { shiftNumber: { startsWith: prefix } },
    orderBy: { shiftNumber: "desc" },
    select: { shiftNumber: true },
  });
  const lastSeq = last
    ? Number.parseInt(last.shiftNumber.slice(prefix.length), 10)
    : 0;
  const next = Number.isFinite(lastSeq) ? lastSeq + 1 : 1;
  return `${prefix}${String(next).padStart(4, "0")}`;
}

/** Returns the open shift for a counter, opening one on first use. */
export async function ensureOpenShift(
  tx: Prisma.TransactionClient,
  locationId: string,
  userId: string
) {
  const existing = await tx.shift.findFirst({
    where: { locationId, status: "OPEN" },
    orderBy: { openedAt: "desc" },
  });
  if (existing) return existing;

  return tx.shift.create({
    data: {
      shiftNumber: await nextShiftNumber(tx),
      locationId,
      openedById: userId,
      openingFloat: 0,
    },
  });
}

export type ShiftTotals = {
  cashSales: number;
  cardSales: number;
  cashRefunds: number;
  exchangeCollected: number;
  expectedCash: number;
  orderCount: number;
};

/** Expected drawer cash = float + cash sales − cash refunds + exchange balance. */
export async function computeShiftTotals(shift: {
  id: string;
  locationId: string;
  openedAt: Date;
  closedAt: Date | null;
  openingFloat: unknown;
}): Promise<ShiftTotals> {
  const until = shift.closedAt ?? new Date();

  const [orders, returns] = await Promise.all([
    prisma.order.findMany({
      where: { shiftId: shift.id, paymentStatus: "PAID" },
      select: { paymentMethod: true, total: true },
    }),
    prisma.return.findMany({
      where: {
        locationId: shift.locationId,
        createdAt: { gte: shift.openedAt, lte: until },
      },
      select: { refundAmount: true, refundMethod: true, amountDue: true },
    }),
  ]);

  let cashSales = 0;
  let cardSales = 0;
  for (const order of orders) {
    if (order.paymentMethod === "CASH") cashSales += Number(order.total);
    else cardSales += Number(order.total);
  }

  let cashRefunds = 0;
  let exchangeCollected = 0;
  for (const row of returns) {
    if (row.refundMethod === "CASH") cashRefunds += Number(row.refundAmount);
    exchangeCollected += Number(row.amountDue);
  }

  const expectedCash = round2(
    Number(shift.openingFloat) + cashSales - cashRefunds + exchangeCollected
  );

  return {
    cashSales: round2(cashSales),
    cardSales: round2(cardSales),
    cashRefunds: round2(cashRefunds),
    exchangeCollected: round2(exchangeCollected),
    expectedCash,
    orderCount: orders.length,
  };
}
