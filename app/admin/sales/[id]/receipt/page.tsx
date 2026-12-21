import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePage } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { PrintButton } from "@/components/pos/print-button";
import { Receipt } from "@/components/pos/receipt";
import { getStoreSettings } from "@/lib/settings";

export default async function AdminSaleReceiptPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePage("sales.view");
  const { id } = await params;
  const settings = await getStoreSettings();

  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      items: { orderBy: { name: "asc" } },
      location: { select: { name: true, type: true } },
      user: { select: { name: true, phone: true } },
      voucher: {
        select: {
          voucherNumber: true,
          createdBy: { select: { name: true } },
        },
      },
    },
  });

  if (!order) notFound();

  const receipt = {
    orderNumber: order.orderNumber,
    voucherNumber: order.voucher?.voucherNumber ?? null,
    createdAt: order.createdAt.toLocaleString(),
    cashierName: order.voucher?.createdBy.name ?? "Counter staff",
    locationName:
      order.location?.type === "STORE"
        ? order.location.name
        : "Online order",
    paymentMethod: order.paymentMethod ?? "—",
    paymentStatus: order.paymentStatus,
    customerName: order.user?.name ?? order.customerName,
    customerPhone: order.user?.phone ?? order.customerPhone,
    items: order.items.map((item) => ({
      id: item.id,
      name: item.name,
      price: Number(item.price),
      quantity: item.quantity,
    })),
    subtotal: Number(order.subtotal),
    discount: Number(order.discount),
    tax: Number(order.tax),
    taxLabel: settings.taxLabel,
    creditUsed: Number(order.creditUsed),
    total: Number(order.total),
    pharmacy: {
      name: settings.pharmacyName,
      address: settings.address,
      phone: settings.phone,
      taxNumber: settings.taxNumber,
      footer: settings.receiptFooter,
    },
  };

  return (
    <div className="mx-auto max-w-sm space-y-4">
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <PrintButton label="Print receipt" />
        <Link
          href={`/admin/sales/${order.id}`}
          className="text-sm text-[color:var(--color-muted)] hover:text-[color:var(--color-primary)]"
        >
          ← Back to sale
        </Link>
        <Link
          href="/admin/sales"
          className="text-sm text-[color:var(--color-muted)] hover:text-[color:var(--color-primary)]"
        >
          All sales
        </Link>
      </div>

      {order.status === "CANCELLED" && (
        <p className="rounded border border-[color:var(--color-danger)] bg-red-50 p-2 text-center text-xs font-semibold text-red-700 print:hidden">
          This sale was cancelled
        </p>
      )}

      <Receipt receipt={receipt} />
    </div>
  );
}
