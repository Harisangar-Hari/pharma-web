import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePage, can } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { formatLKR } from "@/lib/currency";
import { PurchaseActions } from "@/components/admin/purchase-actions";

export default async function PurchaseDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await requirePage("purchases.view");
  const { id } = await params;

  const purchase = await prisma.purchase.findUnique({
    where: { id },
    include: {
      supplier: true,
      location: { select: { name: true } },
      items: { include: { product: { select: { name: true, sku: true } } } },
    },
  });
  if (!purchase) notFound();

  return (
    <div className="space-y-5">
      <Link href="/admin/purchases" className="text-sm text-[color:var(--color-muted)]">
        ← Purchases
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">
            Purchase · {purchase.supplier.name}
          </h1>
          <p className="text-sm text-[color:var(--color-muted)]">
            {purchase.createdAt.toLocaleString("en-GB")} · {purchase.location.name}
            {purchase.invoiceNo ? ` · invoice ${purchase.invoiceNo}` : ""}
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs uppercase text-[color:var(--color-muted)]">Status</p>
          <p className="font-semibold">{purchase.status}</p>
          {can(session.role, "purchases.manage") && (
            <div className="mt-2">
              <PurchaseActions purchaseId={purchase.id} status={purchase.status} />
            </div>
          )}
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border border-[color:var(--color-border)] bg-white">
        <table className="w-full text-sm">
          <thead className="border-b border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-left text-xs uppercase text-[color:var(--color-muted)]">
            <tr>
              <th className="px-4 py-2">Product</th>
              <th className="px-4 py-2">Batch</th>
              <th className="px-4 py-2">Expiry</th>
              <th className="px-4 py-2 text-right">Qty</th>
              <th className="px-4 py-2 text-right">Unit cost</th>
              <th className="px-4 py-2 text-right">Line total</th>
            </tr>
          </thead>
          <tbody>
            {purchase.items.map((item) => (
              <tr key={item.id} className="border-b border-[color:var(--color-border)] last:border-0">
                <td className="px-4 py-2">
                  <p className="font-medium">{item.product.name}</p>
                  <p className="text-xs text-[color:var(--color-muted)]">{item.product.sku}</p>
                </td>
                <td className="px-4 py-2 font-mono text-xs">{item.batchNumber ?? "—"}</td>
                <td className="px-4 py-2 text-xs">
                  {item.expiryDate ? item.expiryDate.toLocaleDateString("en-GB") : "—"}
                </td>
                <td className="px-4 py-2 text-right">{item.quantity}</td>
                <td className="px-4 py-2 text-right">{formatLKR(Number(item.unitCost))}</td>
                <td className="px-4 py-2 text-right font-medium">
                  {formatLKR(Number(item.unitCost) * item.quantity)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={5} className="px-4 py-2 text-right text-xs uppercase text-[color:var(--color-muted)]">
                Total
              </td>
              <td className="px-4 py-2 text-right text-base font-bold">
                {formatLKR(Number(purchase.total))}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      <p className="text-xs text-[color:var(--color-muted)]">
        Receiving a purchase writes stock movements, creates or tops up the
        batch, and sets each product&apos;s cost price to this invoice cost.
      </p>
    </div>
  );
}
