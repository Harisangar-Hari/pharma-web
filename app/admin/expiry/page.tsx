import Link from "next/link";
import { requirePage, can } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { getStoreSettings } from "@/lib/settings";
import { WriteOffButton } from "@/components/admin/write-off-button";
import { formatLKR } from "@/lib/currency";

export default async function ExpiryPage() {
  const session = await requirePage("inventory.view");
  const settings = await getStoreSettings();
  const canAdjust = can(session.role, "inventory.adjust");

  const batches = await prisma.productBatch.findMany({
    where: { quantity: { gt: 0 } },
    orderBy: { expiryDate: "asc" },
    take: 300,
    include: {
      product: { select: { name: true, sku: true } },
      location: { select: { name: true } },
    },
  });

  const now = Date.now();
  const enriched = batches.map((batch) => {
    const days = batch.expiryDate
      ? Math.floor((batch.expiryDate.getTime() - now) / 86_400_000)
      : null;
    const status =
      days === null
        ? "none"
        : days < 0
          ? "expired"
          : days <= 30
            ? "critical"
            : days <= settings.expiryAlertDays
              ? "soon"
              : "ok";
    return { batch, days, status };
  });

  const expired = enriched.filter((row) => row.status === "expired");
  const critical = enriched.filter((row) => row.status === "critical");
  const soon = enriched.filter((row) => row.status === "soon");
  const expiredValue = expired.reduce(
    (sum, row) => sum + Number(row.batch.costPrice) * row.batch.quantity,
    0
  );

  const ordered = enriched.filter((row) => row.status !== "none");

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Expiry & batches</h1>
          <p className="text-sm text-[color:var(--color-muted)]">
            Batch-level stock with expiry tracking. Sale stock is taken from the
            oldest-expiring batch first.
          </p>
        </div>
        <Link href="/admin/inventory" className="text-xs text-[color:var(--color-primary)]">
          ← Inventory
        </Link>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-red-200 bg-red-50 p-4">
          <p className="text-2xl font-bold text-red-700">{expired.length}</p>
          <p className="text-sm text-red-700">Expired batches</p>
          <p className="text-xs text-red-600">{formatLKR(expiredValue)} at cost</p>
        </div>
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
          <p className="text-2xl font-bold text-amber-700">{critical.length}</p>
          <p className="text-sm text-amber-700">Expiring within 30 days</p>
        </div>
        <div className="rounded-lg border border-yellow-200 bg-yellow-50 p-4">
          <p className="text-2xl font-bold text-yellow-700">{soon.length}</p>
          <p className="text-sm text-yellow-700">
            Expiring within {settings.expiryAlertDays} days
          </p>
        </div>
        <div className="rounded-lg border border-[color:var(--color-border)] bg-white p-4">
          <p className="text-2xl font-bold">{batches.length}</p>
          <p className="text-sm text-[color:var(--color-muted)]">Active batches</p>
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border border-[color:var(--color-border)] bg-white">
        <table className="w-full text-sm">
          <thead className="border-b border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-left text-xs uppercase text-[color:var(--color-muted)]">
            <tr>
              <th className="px-4 py-2">Product</th>
              <th className="px-4 py-2">Batch</th>
              <th className="px-4 py-2">Location</th>
              <th className="px-4 py-2">Expiry</th>
              <th className="px-4 py-2 text-right">Qty</th>
              <th className="px-4 py-2 text-right">Cost</th>
              <th className="px-4 py-2">Status</th>
              <th className="px-4 py-2"></th>
            </tr>
          </thead>
          <tbody>
            {ordered.map(({ batch, days, status }) => (
              <tr key={batch.id} className="border-b border-[color:var(--color-border)] last:border-0">
                <td className="px-4 py-2">
                  <p className="font-medium">{batch.product.name}</p>
                  <p className="text-xs text-[color:var(--color-muted)]">{batch.product.sku}</p>
                </td>
                <td className="px-4 py-2 font-mono text-xs">{batch.batchNumber}</td>
                <td className="px-4 py-2 text-xs">{batch.location.name}</td>
                <td className="px-4 py-2 text-xs">
                  {batch.expiryDate ? batch.expiryDate.toLocaleDateString("en-GB") : "—"}
                </td>
                <td className="px-4 py-2 text-right">{batch.quantity}</td>
                <td className="px-4 py-2 text-right text-xs">
                  {formatLKR(Number(batch.costPrice) * batch.quantity)}
                </td>
                <td className="px-4 py-2 text-xs">
                  {status === "expired" && (
                    <span className="font-semibold text-red-600">
                      Expired {Math.abs(days ?? 0)}d ago
                    </span>
                  )}
                  {status === "critical" && (
                    <span className="font-semibold text-amber-700">{days}d left</span>
                  )}
                  {status === "soon" && (
                    <span className="text-yellow-700">{days}d left</span>
                  )}
                  {status === "ok" && (
                    <span className="text-green-700">{days}d left</span>
                  )}
                </td>
                <td className="px-4 py-2 text-right">
                  {canAdjust && (
                    <WriteOffButton
                      batchId={batch.id}
                      label={`${batch.product.name} · ${batch.batchNumber}`}
                      maxQuantity={batch.quantity}
                    />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {ordered.length === 0 && (
          <p className="p-8 text-center text-sm text-[color:var(--color-muted)]">
            No batches with an expiry date yet. Receiving a purchase creates
            batches with their expiry dates.
          </p>
        )}
      </div>

      <p className="text-xs text-[color:var(--color-muted)]">
        Batches without an expiry date are tracked separately and are not shown
        here. Writing off a batch removes it from stock and records a stock
        movement.
      </p>
    </div>
  );
}
