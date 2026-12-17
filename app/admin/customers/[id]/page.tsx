import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePage, can } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { formatLKR } from "@/lib/currency";
import { CustomerProfileForm, CreditForm } from "@/components/admin/customer-forms";
import { OrderStatusBadge } from "@/components/account/order-status-badge";

export default async function CustomerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await requirePage("customers.view");
  const { id } = await params;

  const customer = await prisma.user.findUnique({
    where: { id },
    include: {
      orders: {
        orderBy: { createdAt: "desc" },
        take: 20,
        select: {
          id: true,
          orderNumber: true,
          total: true,
          status: true,
          paymentStatus: true,
          createdAt: true,
        },
      },
      prescriptions: {
        orderBy: { createdAt: "desc" },
        take: 10,
        select: { id: true, status: true, createdAt: true, fileUrl: true },
      },
      creditTransactions: {
        orderBy: { createdAt: "desc" },
        take: 20,
        include: { createdBy: { select: { name: true } } },
      },
      addresses: true,
      _count: { select: { orders: true } },
    },
  });
  if (!customer || customer.role !== "CUSTOMER") notFound();

  const paidTotal = await prisma.order.aggregate({
    where: { userId: customer.id, paymentStatus: "PAID" },
    _sum: { total: true },
  });

  const canManage = can(session.role, "customers.manage");

  return (
    <div className="space-y-5">
      <Link href="/admin/customers" className="text-sm text-[color:var(--color-muted)]">
        ← Customers
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{customer.name}</h1>
          <p className="text-sm text-[color:var(--color-muted)]">
            {customer.email}
            {customer.phone ? ` · ${customer.phone}` : ""}
          </p>
          <p className="text-xs text-[color:var(--color-muted)]">
            Joined {customer.createdAt.toLocaleDateString("en-GB")} ·{" "}
            {customer._count.orders} orders · lifetime{" "}
            {formatLKR(Number(paidTotal._sum.total ?? 0))}
          </p>
        </div>
        <div className="flex gap-2 text-right">
          <div className="rounded-lg border border-[color:var(--color-border)] bg-white px-4 py-2">
            <p className="text-xs text-[color:var(--color-muted)]">Loyalty points</p>
            <p className="text-xl font-bold">
              {customer.loyaltyPoints.toLocaleString()}
            </p>
          </div>
          <div className="rounded-lg border border-[color:var(--color-border)] bg-white px-4 py-2">
            <p className="text-xs text-[color:var(--color-muted)]">Store credit</p>
            <p className="text-xl font-bold">
              {formatLKR(Number(customer.creditBalance))}
            </p>
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <section className="space-y-2">
            <h2 className="text-lg font-semibold">Recent orders</h2>
            <div className="overflow-x-auto rounded-lg border border-[color:var(--color-border)] bg-white">
              <table className="w-full text-sm">
                <thead className="border-b border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-left text-xs uppercase text-[color:var(--color-muted)]">
                  <tr>
                    <th className="px-4 py-2">Order</th>
                    <th className="px-4 py-2">Date</th>
                    <th className="px-4 py-2 text-right">Total</th>
                    <th className="px-4 py-2">Status</th>
                    <th className="px-4 py-2"></th>
                  </tr>
                </thead>
                <tbody>
                  {customer.orders.map((order) => (
                    <tr key={order.id} className="border-b border-[color:var(--color-border)] last:border-0">
                      <td className="px-4 py-2 font-mono text-xs">{order.orderNumber}</td>
                      <td className="px-4 py-2 text-xs">
                        {order.createdAt.toLocaleDateString("en-GB")}
                      </td>
                      <td className="px-4 py-2 text-right">{formatLKR(Number(order.total))}</td>
                      <td className="px-4 py-2">
                        <OrderStatusBadge status={order.status} />
                      </td>
                      <td className="px-4 py-2 text-right">
                        <Link
                          href={`/admin/sales/${order.id}`}
                          className="text-xs text-[color:var(--color-primary)] hover:underline"
                        >
                          Sale →
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {customer.orders.length === 0 && (
                <p className="p-6 text-center text-sm text-[color:var(--color-muted)]">
                  No orders yet.
                </p>
              )}
            </div>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold">Prescriptions</h2>
            <div className="rounded-lg border border-[color:var(--color-border)] bg-white p-3">
              {customer.prescriptions.length === 0 ? (
                <p className="text-sm text-[color:var(--color-muted)]">None uploaded.</p>
              ) : (
                <ul className="space-y-2 text-sm">
                  {customer.prescriptions.map((rx) => (
                    <li key={rx.id} className="flex items-center justify-between">
                      <span>
                        {rx.createdAt.toLocaleDateString("en-GB")} · {rx.status}
                      </span>
                      <a
                        href={rx.fileUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs text-[color:var(--color-primary)] hover:underline"
                      >
                        Open file
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold">Credit history</h2>
            <div className="overflow-x-auto rounded-lg border border-[color:var(--color-border)] bg-white">
              <table className="w-full text-sm">
                <thead className="border-b border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-left text-xs uppercase text-[color:var(--color-muted)]">
                  <tr>
                    <th className="px-4 py-2">When</th>
                    <th className="px-4 py-2">Type</th>
                    <th className="px-4 py-2 text-right">Amount</th>
                    <th className="px-4 py-2 text-right">Balance</th>
                    <th className="px-4 py-2">Note</th>
                  </tr>
                </thead>
                <tbody>
                  {customer.creditTransactions.map((row) => (
                    <tr key={row.id} className="border-b border-[color:var(--color-border)] last:border-0">
                      <td className="px-4 py-2 text-xs">{row.createdAt.toLocaleString("en-GB")}</td>
                      <td className="px-4 py-2 text-xs">{row.type}</td>
                      <td className={`px-4 py-2 text-right ${Number(row.amount) < 0 ? "text-red-600" : "text-green-700"}`}>
                        {Number(row.amount) > 0 ? "+" : ""}
                        {formatLKR(Number(row.amount))}
                      </td>
                      <td className="px-4 py-2 text-right">{formatLKR(Number(row.balanceAfter))}</td>
                      <td className="px-4 py-2 text-xs">
                        {row.note ?? row.reference ?? "—"}
                        {row.createdBy && (
                          <span className="block text-[10px] text-[color:var(--color-muted)]">
                            by {row.createdBy.name}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {customer.creditTransactions.length === 0 && (
                <p className="p-6 text-center text-sm text-[color:var(--color-muted)]">
                  No credit activity.
                </p>
              )}
            </div>
          </section>
        </div>

        <div className="space-y-4">
          {canManage ? (
            <>
              <CustomerProfileForm
                userId={customer.id}
                name={customer.name}
                phone={customer.phone}
              />
              <CreditForm
                userId={customer.id}
                balance={Number(customer.creditBalance)}
              />
            </>
          ) : (
            <p className="rounded-lg border border-[color:var(--color-border)] bg-white p-4 text-xs text-[color:var(--color-muted)]">
              Customer editing is restricted to administrators.
            </p>
          )}

          <div className="rounded-lg border border-[color:var(--color-border)] bg-white p-4">
            <h2 className="mb-2 text-sm font-semibold">Addresses</h2>
            {customer.addresses.length === 0 ? (
              <p className="text-xs text-[color:var(--color-muted)]">None saved.</p>
            ) : (
              <ul className="space-y-2 text-xs">
                {customer.addresses.map((address) => (
                  <li key={address.id}>
                    <p className="font-medium">{address.label ?? "Address"}</p>
                    <p className="text-[color:var(--color-muted)]">
                      {address.line1}
                      {address.line2 ? `, ${address.line2}` : ""}, {address.city},{" "}
                      {address.state} {address.pincode}
                    </p>
                    <p className="text-[color:var(--color-muted)]">{address.phone}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
