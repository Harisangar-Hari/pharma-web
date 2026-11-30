import Link from "next/link";
import { requirePage, can } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { formatLKR } from "@/lib/currency";

const STATUS_STYLES: Record<string, string> = {
  ORDERED: "bg-blue-50 text-blue-700",
  RECEIVED: "bg-green-50 text-green-700",
  CANCELLED: "bg-gray-100 text-gray-600",
};

export default async function PurchasesPage() {
  const session = await requirePage("purchases.view");
  const purchases = await prisma.purchase.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
    include: {
      supplier: { select: { name: true } },
      location: { select: { name: true } },
      _count: { select: { items: true } },
    },
  });

  const canManage = can(session.role, "purchases.manage");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Purchases</h1>
          <p className="text-sm text-[color:var(--color-muted)]">
            Goods received from suppliers. Receiving adds stock, batches,
            expiry dates and updates the cost price.
          </p>
        </div>
        {canManage && (
          <Link
            href="/admin/purchases/new"
            className="rounded-md bg-[color:var(--color-primary)] px-3 py-1.5 text-xs font-medium text-white"
          >
            + New purchase
          </Link>
        )}
      </div>

      <div className="overflow-x-auto rounded-lg border border-[color:var(--color-border)] bg-white">
        <table className="w-full text-sm">
          <thead className="border-b border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-left text-xs uppercase text-[color:var(--color-muted)]">
            <tr>
              <th className="px-4 py-2">Date</th>
              <th className="px-4 py-2">Supplier</th>
              <th className="px-4 py-2">Invoice</th>
              <th className="px-4 py-2">Location</th>
              <th className="px-4 py-2 text-right">Lines</th>
              <th className="px-4 py-2 text-right">Total</th>
              <th className="px-4 py-2">Status</th>
              <th className="px-4 py-2"></th>
            </tr>
          </thead>
          <tbody>
            {purchases.map((purchase) => (
              <tr key={purchase.id} className="border-b border-[color:var(--color-border)] last:border-0">
                <td className="px-4 py-2 text-xs text-[color:var(--color-muted)]">
                  {purchase.createdAt.toLocaleString("en-GB")}
                </td>
                <td className="px-4 py-2">{purchase.supplier.name}</td>
                <td className="px-4 py-2 text-xs">{purchase.invoiceNo ?? "—"}</td>
                <td className="px-4 py-2 text-xs">{purchase.location.name}</td>
                <td className="px-4 py-2 text-right">{purchase._count.items}</td>
                <td className="px-4 py-2 text-right font-medium">
                  {formatLKR(Number(purchase.total))}
                </td>
                <td className="px-4 py-2">
                  <span className={`rounded px-2 py-0.5 text-[10px] font-semibold ${STATUS_STYLES[purchase.status] ?? ""}`}>
                    {purchase.status}
                  </span>
                </td>
                <td className="px-4 py-2 text-right">
                  <Link
                    href={`/admin/purchases/${purchase.id}`}
                    className="text-xs text-[color:var(--color-primary)] hover:underline"
                  >
                    View →
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {purchases.length === 0 && (
          <p className="p-8 text-center text-sm text-[color:var(--color-muted)]">
            No purchases yet. Create one to bring stock in.
          </p>
        )}
      </div>
    </div>
  );
}
