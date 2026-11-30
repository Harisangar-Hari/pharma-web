import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePage } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { SaleEditForm } from "@/components/admin/sale-edit-form";

export default async function AdminSaleEditPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePage("sales.edit");
  const { id } = await params;

  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      user: { select: { name: true } },
      items: {
        include: { returnItems: { select: { quantity: true } } },
      },
    },
  });

  if (!order) notFound();

  const editable = order.status !== "CANCELLED" && order.status !== "RETURNED";

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Link
        href={`/admin/sales/${order.id}`}
        className="text-sm text-[color:var(--color-muted)] hover:text-[color:var(--color-primary)]"
      >
        ← Back to sale
      </Link>

      <div>
        <h1 className="text-2xl font-bold">Edit sale</h1>
        <p className="text-sm text-[color:var(--color-muted)]">
          {order.orderNumber} · {order.createdAt.toLocaleString()}
        </p>
      </div>

      {!editable ? (
        <p className="rounded-lg border border-[color:var(--color-border)] bg-white p-6 text-sm text-[color:var(--color-muted)]">
          {order.status === "CANCELLED"
            ? "This sale was cancelled and can no longer be edited."
            : "This sale was fully returned and can no longer be edited."}
        </p>
      ) : (
        <SaleEditForm
          orderId={order.id}
          customerName={order.user?.name ?? order.customerName ?? ""}
          customerPhone={order.customerPhone ?? ""}
          notes={order.notes ?? ""}
          discount={Number(order.discount)}
          tax={Number(order.tax)}
          shipping={Number(order.shipping)}
          items={order.items.map((item) => ({
            id: item.id,
            name: item.name,
            quantity: item.quantity,
            price: Number(item.price),
            returnedQuantity: item.returnItems.reduce(
              (sum, r) => sum + r.quantity,
              0
            ),
          }))}
        />
      )}
    </div>
  );
}
