import { notFound } from "next/navigation";
import { requirePage } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { getStoreSettings } from "@/lib/settings";
import { ReturnReceipt } from "@/components/admin/return-receipt";
import { PrintButton } from "@/components/pos/print-button";

export default async function ReturnReceiptPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePage("returns.view");
  const { id } = await params;
  const settings = await getStoreSettings();

  const record = await prisma.return.findUnique({
    where: { id },
    include: {
      order: {
        select: {
          orderNumber: true,
          customerName: true,
          user: { select: { name: true } },
        },
      },
      location: { select: { name: true } },
      createdBy: { select: { name: true } },
      items: true,
      exchangeItems: true,
    },
  });
  if (!record) notFound();

  const returnedValue = record.items.reduce(
    (sum, item) => sum + Number(item.price) * item.quantity,
    0
  );
  const exchangeTotal = record.exchangeItems.reduce(
    (sum, item) => sum + Number(item.price) * item.quantity,
    0
  );

  return (
    <div className="mx-auto max-w-sm space-y-4 p-4 print:p-0">
      <div className="print:hidden">
        <PrintButton label="Print return receipt" />
      </div>
      <ReturnReceipt
        settings={settings}
        data={{
          returnNumber: record.returnNumber,
          createdAt: record.createdAt.toLocaleString("en-GB"),
          orderNumber: record.order.orderNumber,
          customer:
            record.order.user?.name ??
            record.order.customerName ??
            "Walk-in customer",
          reason: record.reason,
          refundMethod: record.refundMethod,
          locationName: record.location?.name ?? "—",
          staffName: record.createdBy?.name ?? null,
          items: record.items.map((item) => ({
            id: item.id,
            name: item.name,
            price: Number(item.price),
            quantity: item.quantity,
          })),
          exchangeItems: record.exchangeItems.map((item) => ({
            id: item.id,
            name: item.name,
            price: Number(item.price),
            quantity: item.quantity,
          })),
          returnedValue,
          exchangeTotal,
          refundAmount: Number(record.refundAmount),
          amountDue: Number(record.amountDue),
        }}
      />
    </div>
  );
}
