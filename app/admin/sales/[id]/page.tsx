import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePage, can } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { formatLKR } from "@/lib/currency";
import { returnBlockReason } from "@/lib/returns";
import { OrderStatusBadge } from "@/components/account/order-status-badge";
import { CancelSaleButton } from "@/components/admin/cancel-sale-button";

export default async function AdminSaleDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await requirePage("sales.view");
  const { id } = await params;

  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      items: {
        include: {
          product: {
            select: {
              requiresPrescription: true,
              category: { select: { name: true, returnable: true } },
            },
          },
          returnItems: { select: { quantity: true } },
        },
      },
      returns: {
        orderBy: { createdAt: "desc" },
        include: {
          items: true,
          createdBy: { select: { name: true } },
        },
      },
      address: true,
      location: { select: { name: true, type: true } },
      user: { select: { name: true, email: true, phone: true } },
      voucher: {
        select: {
          voucherNumber: true,
          createdBy: { select: { name: true } },
        },
      },
    },
  });

  if (!order) notFound();

  const lines = order.items.map((item) => {
    const returned = item.returnItems.reduce((sum, r) => sum + r.quantity, 0);
    return {
      ...item,
      returned,
      remaining: item.quantity - returned,
      blockReason: returnBlockReason(item.product),
    };
  });

  const editableStatus =
    order.status !== "CANCELLED" && order.status !== "RETURNED";
  const canEdit = editableStatus && can(session.role, "sales.edit");
  const canCancel =
    editableStatus &&
    order.returns.length === 0 &&
    can(session.role, "sales.cancel");
  const canReturn =
    order.status === "DELIVERED" &&
    can(session.role, "returns.create") &&
    lines.some((line) => !line.blockReason && line.remaining > 0);

  const refunded = order.returns.reduce(
    (sum, r) => sum + Number(r.refundAmount),
    0
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/admin/sales"
          className="text-sm text-[color:var(--color-muted)] hover:text-[color:var(--color-primary)]"
        >
          ← Back to sales
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/admin/sales/${order.id}/receipt`}
            className="rounded-md border border-[color:var(--color-border)] bg-white px-3 py-1.5 text-sm hover:border-[color:var(--color-primary)]"
          >
            Reprint receipt
          </Link>
          {canEdit && (
            <Link
              href={`/admin/sales/${order.id}/edit`}
              className="rounded-md border border-[color:var(--color-border)] bg-white px-3 py-1.5 text-sm hover:border-[color:var(--color-primary)]"
            >
              Edit sale
            </Link>
          )}
          {canReturn && (
            <Link
              href={`/admin/returns/new?orderId=${order.id}`}
              className="rounded-md bg-[color:var(--color-primary)] px-3 py-1.5 text-sm font-medium text-white hover:opacity-90"
            >
              Record return
            </Link>
          )}
          {canCancel && <CancelSaleButton orderId={order.id} />}
        </div>
      </div>

      <div className="flex flex-wrap items-start justify-between gap-4 rounded-lg border border-[color:var(--color-border)] bg-white p-4">
        <div>
          <h1 className="font-mono text-xl font-bold">{order.orderNumber}</h1>
          <p className="text-xs text-[color:var(--color-muted)]">
            {order.createdAt.toLocaleString()} ·{" "}
            {order.location?.type === "STORE"
              ? `Counter · ${order.location.name}`
              : "Online order"}
          </p>
          {order.voucher && (
            <p className="text-xs text-[color:var(--color-muted)]">
              Voucher {order.voucher.voucherNumber} · dispensed by{" "}
              {order.voucher.createdBy.name}
            </p>
          )}
        </div>
        <div className="flex items-center gap-3">
          <OrderStatusBadge status={order.status} />
          <span className="rounded-full bg-[color:var(--color-surface)] px-2 py-0.5 text-xs">
            {order.paymentStatus}
          </span>
        </div>
      </div>

      {order.status === "CANCELLED" && order.cancelReason && (
        <p className="rounded-lg border border-[color:var(--color-danger)] bg-red-50 p-3 text-sm text-red-700">
          Cancelled: {order.cancelReason}
        </p>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-lg border border-[color:var(--color-border)] bg-white p-4">
          <h2 className="mb-2 text-sm font-semibold">Customer</h2>
          <p className="text-sm">
            {order.user?.name ?? order.customerName ?? "Walk-in customer"}
          </p>
          <p className="text-xs text-[color:var(--color-muted)]">
            {order.user?.email ?? order.customerPhone ?? "Counter sale"}
          </p>
          {(order.user?.phone ?? order.customerPhone) && (
            <p className="text-xs text-[color:var(--color-muted)]">
              {order.user?.phone ?? order.customerPhone}
            </p>
          )}
          {order.notes && (
            <p className="mt-2 text-xs text-[color:var(--color-muted)]">
              Note: {order.notes}
            </p>
          )}
        </div>

        <div className="rounded-lg border border-[color:var(--color-border)] bg-white p-4">
          <h2 className="mb-2 text-sm font-semibold">Payment</h2>
          <p className="text-sm">{order.paymentMethod ?? "—"}</p>
          <p className="text-xs text-[color:var(--color-muted)]">
            {order.paymentStatus}
          </p>
          {refunded > 0 && (
            <p className="mt-1 text-xs text-[color:var(--color-danger)]">
              Refunded: {formatLKR(refunded)}
            </p>
          )}
          {order.address ? (
            <p className="mt-2 text-xs text-[color:var(--color-muted)]">
              Deliver to {order.address.line1}, {order.address.city}
            </p>
          ) : (
            <p className="mt-2 text-xs text-[color:var(--color-muted)]">
              No delivery address
            </p>
          )}
        </div>
      </div>

      <div className="rounded-lg border border-[color:var(--color-border)] bg-white p-4">
        <h2 className="mb-2 text-sm font-semibold">Items</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-separate border-spacing-0 text-sm">
            <thead className="text-left text-xs uppercase text-[color:var(--color-muted)]">
              <tr>
                <th className="whitespace-nowrap border-b border-[color:var(--color-border)] px-3 py-2.5 first:pl-0">Item</th>
                <th className="whitespace-nowrap border-b border-[color:var(--color-border)] px-3 py-2.5">Category</th>
                <th className="whitespace-nowrap border-b border-[color:var(--color-border)] px-3 py-2.5 text-right">Price</th>
                <th className="whitespace-nowrap border-b border-[color:var(--color-border)] px-3 py-2.5 text-right">Qty</th>
                <th className="whitespace-nowrap border-b border-[color:var(--color-border)] px-3 py-2.5 text-right">Returned</th>
                <th className="whitespace-nowrap border-b border-[color:var(--color-border)] px-3 py-2.5 text-right">Line total</th>
                <th className="whitespace-nowrap border-b border-[color:var(--color-border)] px-3 py-2.5 last:pr-0">Return policy</th>
              </tr>
            </thead>
            <tbody>
              {lines.map((line) => (
                <tr key={line.id}>
                  <td className="border-b border-[color:var(--color-border)] px-3 py-3 align-top first:pl-0">
                    <p className="font-medium">{line.name}</p>
                    {line.batchNumber && (
                      <p className="mt-0.5 text-xs text-[color:var(--color-muted)]">
                        Batch {line.batchNumber}
                        {line.batchExpiry
                          ? ` · Exp ${line.batchExpiry.toLocaleDateString("en-GB")}`
                          : ""}
                      </p>
                    )}
                  </td>
                  <td className="whitespace-nowrap border-b border-[color:var(--color-border)] px-3 py-3 align-top text-xs text-[color:var(--color-muted)]">
                    {line.product.category.name}
                  </td>
                  <td className="whitespace-nowrap border-b border-[color:var(--color-border)] px-3 py-3 text-right align-top tabular-nums">
                    {formatLKR(Number(line.price))}
                  </td>
                  <td className="whitespace-nowrap border-b border-[color:var(--color-border)] px-3 py-3 text-right align-top tabular-nums">
                    {line.quantity}
                  </td>
                  <td className="whitespace-nowrap border-b border-[color:var(--color-border)] px-3 py-3 text-right align-top tabular-nums">
                    {line.returned > 0 ? line.returned : "—"}
                  </td>
                  <td className="whitespace-nowrap border-b border-[color:var(--color-border)] px-3 py-3 text-right align-top font-medium tabular-nums">
                    {formatLKR(Number(line.price) * line.quantity)}
                  </td>
                  <td className="whitespace-nowrap border-b border-[color:var(--color-border)] px-3 py-3 align-top text-xs last:pr-0">
                    {line.blockReason ? (
                      <span className="font-medium text-[color:var(--color-danger)]">
                        Final sale
                      </span>
                    ) : line.remaining === 0 ? (
                      <span className="text-[color:var(--color-muted)]">
                        All returned
                      </span>
                    ) : (
                      <span className="font-medium text-green-700">
                        Returnable ({line.remaining} left)
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <dl className="mt-3 space-y-1 border-t border-[color:var(--color-border)] pt-3 text-sm">
          <div className="flex justify-between">
            <dt className="text-[color:var(--color-muted)]">Subtotal</dt>
            <dd>{formatLKR(Number(order.subtotal))}</dd>
          </div>
          {Number(order.discount) > 0 && (
            <div className="flex justify-between">
              <dt className="text-[color:var(--color-muted)]">Discount</dt>
              <dd>-{formatLKR(Number(order.discount))}</dd>
            </div>
          )}
          {Number(order.shipping) > 0 && (
            <div className="flex justify-between">
              <dt className="text-[color:var(--color-muted)]">Shipping</dt>
              <dd>{formatLKR(Number(order.shipping))}</dd>
            </div>
          )}
          {Number(order.tax) > 0 && (
            <div className="flex justify-between">
              <dt className="text-[color:var(--color-muted)]">Tax</dt>
              <dd>{formatLKR(Number(order.tax))}</dd>
            </div>
          )}
          {Number(order.pointsDiscount) > 0 && (
            <div className="flex justify-between text-green-700">
              <dt>Loyalty points ({order.pointsRedeemed})</dt>
              <dd>-{formatLKR(Number(order.pointsDiscount))}</dd>
            </div>
          )}
          <div className="flex justify-between text-base font-bold">
            <dt>Total</dt>
            <dd>{formatLKR(Number(order.total))}</dd>
          </div>
          {order.pointsEarned > 0 && (
            <div className="flex justify-between text-xs text-[color:var(--color-muted)]">
              <dt>Points earned</dt>
              <dd>+{order.pointsEarned}</dd>
            </div>
          )}
        </dl>
      </div>

      <div className="rounded-lg border border-[color:var(--color-border)] bg-white p-4">
        <h2 className="mb-2 text-sm font-semibold">
          Returns ({order.returns.length})
        </h2>
        {order.returns.length === 0 ? (
          <p className="text-sm text-[color:var(--color-muted)]">
            No returns recorded for this sale.
          </p>
        ) : (
          <div className="space-y-3">
            {order.returns.map((record) => (
              <div
                key={record.id}
                className="rounded-md border border-[color:var(--color-border)] p-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-mono text-xs font-semibold">
                    {record.returnNumber}
                  </p>
                  <p className="text-xs text-[color:var(--color-muted)]">
                    {record.createdAt.toLocaleString()} ·{" "}
                    {record.createdBy?.name ?? "Staff"}
                  </p>
                </div>
                <p className="mt-1 text-xs">
                  {record.items
                    .map((item) => `${item.name} ×${item.quantity}`)
                    .join(", ")}
                </p>
                <p className="mt-1 text-xs text-[color:var(--color-muted)]">
                  Refund {formatLKR(Number(record.refundAmount))} ·{" "}
                  {record.refundMethod} ·{" "}
                  {record.restocked ? "restocked" : "not restocked"}
                </p>
                <p className="mt-1 text-xs text-[color:var(--color-muted)]">
                  Reason: {record.reason}
                </p>
                <Link
                  href={`/admin/returns/${record.id}/receipt`}
                  className="mt-1 inline-block text-xs text-[color:var(--color-primary)] hover:underline"
                >
                  Print return note →
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
