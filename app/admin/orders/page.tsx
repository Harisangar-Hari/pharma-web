import Link from "next/link";
import { requirePage } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { OrderStatusBadge } from "@/components/account/order-status-badge";
import type { OrderStatus } from "@/prisma/generated/prisma/client";
import { formatLKR } from "@/lib/currency";
import { PageHeader } from "@/components/ui/page-header";
import { ShoppingBag } from "lucide-react";

const STATUSES = [
  "ALL",
  "PENDING",
  "PENDING_APPROVAL",
  "CONFIRMED",
  "PACKED",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
  "RETURNED",
] as const;

type StatusFilter = (typeof STATUSES)[number];

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; page?: string }>;
}) {
  await requirePage("orders.view");
  const sp = await searchParams;
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);
  const pageSize = 50;

  const requested = sp.status as StatusFilter | undefined;
  const status: StatusFilter =
    requested && STATUSES.includes(requested) ? requested : "ALL";

  const orders = await prisma.order.findMany({
    where: status === "ALL" ? {} : { status: status as OrderStatus },
    orderBy: { createdAt: "desc" },
    include: {
      user: { select: { name: true, email: true } },
      items: { select: { name: true, quantity: true } },
    },
    skip: (page - 1) * pageSize,
    take: pageSize,
  });
  const total = await prisma.order.count({
    where: status === "ALL" ? {} : { status: status as OrderStatus },
  });
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Sales"
        title="Orders"
        description="Track storefront and counter orders from placement to delivery."
        icon={ShoppingBag}
        actions={
          <Link
            href="/api/admin/export?type=sales"
            className="rounded-xl border border-[color:var(--color-border)] bg-white px-3 py-2 text-xs font-semibold text-[color:var(--color-primary)] shadow-sm transition hover:border-[color:var(--color-primary)]/30 hover:-translate-y-0.5"
          >
            Export sales CSV
          </Link>
        }
      />

      <div className="flex gap-1 overflow-x-auto border-b border-[color:var(--color-border)] pb-1">
        {STATUSES.map((s) => (
          <Link
            key={s}
            href={`/admin/orders?status=${s}`}
            className={`whitespace-nowrap rounded px-3 py-1.5 text-xs font-medium ${
              status === s
                ? "bg-[color:var(--color-primary)] text-white"
                : "text-[color:var(--color-muted)] hover:bg-[color:var(--color-surface)]"
            }`}
          >
            {s}
          </Link>
        ))}
      </div>

      {orders.length === 0 ? (
        <p className="rounded-lg border border-[color:var(--color-border)] bg-white p-8 text-center text-sm text-[color:var(--color-muted)]">
          No orders with this status.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-[color:var(--color-border)] bg-white">
          <table className="w-full text-sm">
            <thead className="border-b border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-left text-xs uppercase text-[color:var(--color-muted)]">
              <tr>
                <th className="px-4 py-2">Order</th>
                <th className="px-4 py-2">Customer</th>
                <th className="px-4 py-2">Items</th>
                <th className="px-4 py-2">Total</th>
                <th className="px-4 py-2">Status</th>
                <th className="px-4 py-2"></th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id} className="border-b border-[color:var(--color-border)] last:border-0">
                  <td className="whitespace-nowrap px-4 py-2">
                    <p className="font-medium">{o.orderNumber}</p>
                    <p className="text-xs text-[color:var(--color-muted)]">
                      {o.createdAt.toLocaleDateString()}
                    </p>
                  </td>
                  <td className="px-4 py-2">
                    <p>{o.user?.name ?? o.customerName ?? "Walk-in customer"}</p>
                    <p className="text-xs text-[color:var(--color-muted)]">
                      {o.user?.email ?? o.customerPhone ?? "Counter sale"}
                    </p>
                  </td>
                  <td className="px-4 py-2 text-xs">
                    {o.items.map((i) => `${i.name} ×${i.quantity}`).join(", ")}
                  </td>
                  <td className="px-4 py-2 font-medium">{formatLKR(Number(o.total))}</td>
                  <td className="px-4 py-2">
                    <OrderStatusBadge status={o.status} />
                  </td>
                  <td className="whitespace-nowrap px-4 py-2 text-right">
                    <Link
                      href={`/admin/orders/${o.id}`}
                      className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-medium text-[color:var(--color-primary)] hover:underline"
                    >
                      View →
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-xs">
          <span className="text-[color:var(--color-muted)]">
            Page {page} of {totalPages} · {total} orders
          </span>
          <div className="flex gap-2">
            {page > 1 && (
              <Link
                href={`/admin/orders?status=${status}&page=${page - 1}`}
                className="rounded border border-[color:var(--color-border)] bg-white px-3 py-1"
              >
                Previous
              </Link>
            )}
            {page < totalPages && (
              <Link
                href={`/admin/orders?status=${status}&page=${page + 1}`}
                className="rounded border border-[color:var(--color-border)] bg-white px-3 py-1"
              >
                Next
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
