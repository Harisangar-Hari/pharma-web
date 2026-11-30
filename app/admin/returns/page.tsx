import Link from "next/link";
import { requirePage } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { formatLKR } from "@/lib/currency";

export default async function AdminReturnsPage() {
  await requirePage("returns.view");

  const [returns, total, refunded] = await Promise.all([
    prisma.return.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        order: { select: { id: true, orderNumber: true, status: true } },
        items: true,
        createdBy: { select: { name: true } },
      },
    }),
    prisma.return.count(),
    prisma.return.aggregate({ _sum: { refundAmount: true } }),
  ]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Returns</h1>
          <p className="text-sm text-[color:var(--color-muted)]">
            Medicines are final sale. Other categories can be returned and are
            restocked automatically.
          </p>
        </div>
        <Link
          href="/admin/returns/new"
          className="rounded-md bg-[color:var(--color-primary)] px-3 py-1.5 text-sm font-medium text-white hover:opacity-90"
        >
          + New return
        </Link>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg border border-[color:var(--color-border)] bg-white p-4">
          <p className="text-xs uppercase text-[color:var(--color-muted)]">
            Returns recorded
          </p>
          <p className="text-xl font-bold">{total}</p>
        </div>
        <div className="rounded-lg border border-[color:var(--color-border)] bg-white p-4">
          <p className="text-xs uppercase text-[color:var(--color-muted)]">
            Total refunded
          </p>
          <p className="text-xl font-bold">
            {formatLKR(Number(refunded._sum.refundAmount ?? 0))}
          </p>
        </div>
      </div>

      {returns.length === 0 ? (
        <p className="rounded-lg border border-[color:var(--color-border)] bg-white p-8 text-center text-sm text-[color:var(--color-muted)]">
          No returns yet. Start one from a sale or with the “New return”
          button.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-[color:var(--color-border)] bg-white">
          <table className="w-full text-sm">
            <thead className="border-b border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-left text-xs uppercase text-[color:var(--color-muted)]">
              <tr>
                <th className="px-4 py-2">Return</th>
                <th className="px-4 py-2">Date</th>
                <th className="px-4 py-2">Sale</th>
                <th className="px-4 py-2">Items</th>
                <th className="px-4 py-2 text-right">Refund</th>
                <th className="px-4 py-2">Method</th>
                <th className="px-4 py-2">By</th>
                <th className="px-4 py-2"></th>
              </tr>
            </thead>
            <tbody>
              {returns.map((record) => (
                <tr
                  key={record.id}
                  className="border-b border-[color:var(--color-border)] last:border-0"
                >
                  <td className="px-4 py-2 font-mono text-xs font-semibold">
                    {record.returnNumber}
                  </td>
                  <td className="px-4 py-2 text-xs text-[color:var(--color-muted)]">
                    {record.createdAt.toLocaleString()}
                  </td>
                  <td className="px-4 py-2 font-mono text-xs">
                    {record.order.orderNumber}
                  </td>
                  <td className="px-4 py-2 text-xs">
                    {record.items
                      .map((item) => `${item.name} ×${item.quantity}`)
                      .join(", ")}
                  </td>
                  <td className="px-4 py-2 text-right font-medium">
                    {formatLKR(Number(record.refundAmount))}
                  </td>
                  <td className="px-4 py-2 text-xs">{record.refundMethod}</td>
                  <td className="px-4 py-2 text-xs">
                    {record.createdBy?.name ?? "Staff"}
                  </td>
                  <td className="px-4 py-2 text-right">
                    <Link
                      href={`/admin/returns/${record.id}/receipt`}
                      className="text-xs text-[color:var(--color-primary)] hover:underline"
                    >
                      Return note
                    </Link>
                    <span className="mx-1 text-[color:var(--color-border)]">·</span>
                    <Link
                      href={`/admin/sales/${record.order.id}`}
                      className="text-xs text-[color:var(--color-muted)] hover:underline"
                    >
                      Sale
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
