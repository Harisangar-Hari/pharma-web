import { NextResponse } from "next/server";
import { authorize } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await authorize("settings.manage");
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const [
    settings,
    categories,
    brands,
    products,
    batches,
    inventory,
    movements,
    suppliers,
    purchases,
    purchaseItems,
    users,
    addresses,
    orders,
    orderItems,
    returns,
    returnItems,
    exchangeItems,
    shifts,
    coupons,
    redemptions,
    credit,
    prescriptions,
    vouchers,
    voucherItems,
  ] = await Promise.all([
    prisma.storeSetting.findMany(),
    prisma.category.findMany(),
    prisma.brand.findMany(),
    prisma.product.findMany(),
    prisma.productBatch.findMany(),
    prisma.inventoryItem.findMany(),
    prisma.stockMovement.findMany(),
    prisma.supplier.findMany(),
    prisma.purchase.findMany(),
    prisma.purchaseItem.findMany(),
    prisma.user.findMany({
      select: {
        id: true,
        email: true,
        name: true,
        phone: true,
        role: true,
        creditBalance: true,
        emailVerified: true,
        createdAt: true,
      },
    }),
    prisma.address.findMany(),
    prisma.order.findMany(),
    prisma.orderItem.findMany(),
    prisma.return.findMany(),
    prisma.returnItem.findMany(),
    prisma.exchangeItem.findMany(),
    prisma.shift.findMany(),
    prisma.coupon.findMany(),
    prisma.couponRedemption.findMany(),
    prisma.creditTransaction.findMany(),
    prisma.prescription.findMany({
      select: {
        id: true,
        userId: true,
        customerName: true,
        customerPhone: true,
        status: true,
        createdAt: true,
      },
    }),
    prisma.voucher.findMany(),
    prisma.voucherItem.findMany(),
  ]);

  const payload = {
    exportedAt: new Date().toISOString(),
    note: "Password hashes and prescription files are intentionally excluded.",
    settings,
    categories,
    brands,
    products,
    batches,
    inventory,
    movements,
    suppliers,
    purchases,
    purchaseItems,
    users,
    addresses,
    orders,
    orderItems,
    returns,
    returnItems,
    exchangeItems,
    shifts,
    coupons,
    redemptions,
    credit,
    prescriptions,
    vouchers,
    voucherItems,
  };

  return new NextResponse(JSON.stringify(payload, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="pharmacare-backup-${new Date()
        .toISOString()
        .slice(0, 10)}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
