import Link from "next/link";
import { requirePage, can } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { ProductRowActions } from "@/components/admin/product-row-actions";
import { daysUntil } from "@/lib/expiry";
import { formatLKR } from "@/lib/currency";
import { PageHeader } from "@/components/ui/page-header";
import { Package } from "lucide-react";

export default async function AdminProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ lowstock?: string }>;
}) {
  const session = await requirePage("products.view");
  const canManage = can(session.role, "products.manage");
  const sp = await searchParams;
  const lowOnly = sp.lowstock === "1";

  const products = await prisma.product.findMany({
    where: lowOnly ? { isActive: true, stock: { lt: 10 } } : {},
    orderBy: { createdAt: "desc" },
    include: {
      category: { select: { name: true } },
      brand: { select: { name: true } },
    },
    take: 200,
  });

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Stock"
        title="Products"
        description="Manage the catalog, pricing, stock levels and product status."
        icon={Package}
        actions={
        <div className="flex flex-wrap gap-2">
          <Link
            href={lowOnly ? "/admin/products" : "/admin/products?lowstock=1"}
            className="rounded-md border border-[color:var(--color-border)] bg-white px-3 py-1.5 text-xs hover:bg-[color:var(--color-surface)]"
          >
            {lowOnly ? "Show all" : "Low stock only"}
          </Link>
          <Link
            href="/admin/products/labels"
            className="rounded-md border border-[color:var(--color-border)] bg-white px-3 py-1.5 text-xs hover:bg-[color:var(--color-surface)]"
          >
            Barcode labels
          </Link>
          {canManage && (
            <>
              <Link
                href="/admin/products/import"
                className="rounded-md border border-[color:var(--color-border)] bg-white px-3 py-1.5 text-xs hover:bg-[color:var(--color-surface)]"
              >
                Import CSV
              </Link>
              <Link href="/admin/products/new">
                <span className="rounded-md bg-[color:var(--color-primary)] px-3 py-1.5 text-xs font-medium text-white">
                  + New product
                </span>
              </Link>
            </>
          )}
        </div>
        }
      />

      <div className="overflow-x-auto rounded-lg border border-[color:var(--color-border)] bg-white">
        <table className="w-full text-sm">
          <thead className="border-b border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-left text-xs uppercase text-[color:var(--color-muted)]">
            <tr>
              <th className="px-4 py-2">Name</th>
              <th className="px-4 py-2">Category</th>
              <th className="px-4 py-2">Cost</th>
              <th className="px-4 py-2">Price</th>
              <th className="px-4 py-2">MRP</th>
              <th className="px-4 py-2">Stock</th>
              <th className="px-4 py-2">Expiry</th>
              <th className="px-4 py-2">Rx</th>
              <th className="px-4 py-2">Active</th>
              <th className="px-4 py-2"></th>
            </tr>
          </thead>
          <tbody>
            {products.map((p) => {
              const cost = Number(p.costPrice);
              const price = Number(p.price);
              const margin = price > 0 ? ((price - cost) / price) * 100 : 0;
              const expiryDate = p.expiryDate;
              const daysToExpiry = daysUntil(expiryDate);
              const expirySoon =
                daysToExpiry !== null &&
                daysToExpiry >= 0 &&
                daysToExpiry < p.expiryAlertDays;
              const expired = daysToExpiry !== null && daysToExpiry < 0;

              return (
                <tr
                  key={p.id}
                  className="border-b border-[color:var(--color-border)] last:border-0"
                >
                  <td className="px-4 py-2">
                    <p className="font-medium">{p.name}</p>
                    <p className="text-xs text-[color:var(--color-muted)]">
                      {p.sku}
                    </p>
                  </td>
                  <td className="px-4 py-2 text-xs">{p.category.name}</td>
                  <td className="px-4 py-2 text-[color:var(--color-muted)]">
                    {formatLKR(cost)}
                  </td>
                  <td className="px-4 py-2">{formatLKR(price)}</td>
                  <td className="px-4 py-2 text-[color:var(--color-muted)]">
                    {formatLKR(Number(p.mrp))}
                  </td>
                  <td
                    className={`px-4 py-2 ${
                      p.stock < 10 ? "font-semibold text-red-600" : ""
                    }`}
                  >
                    {p.stock}
                  </td>
                  <td className="px-4 py-2 text-xs">
                    {expiryDate ? (
                      <span
                        className={
                          expired
                            ? "font-semibold text-red-600"
                            : expirySoon
                              ? "text-[color:var(--color-warning)]"
                              : ""
                        }
                      >
                        {expiryDate.toLocaleDateString("en-IN", {
                          month: "short",
                          year: "numeric",
                        })}
                      </span>
                    ) : (
                      <span className="text-[color:var(--color-muted)]">—</span>
                    )}
                  </td>
                  <td className="px-4 py-2">
                    {p.requiresPrescription ? "Yes" : "—"}
                  </td>
                  <td className="px-4 py-2">{p.isActive ? "Yes" : "No"}</td>
                  <td className="px-4 py-2 text-right">
                    <div className="flex flex-col items-end gap-0.5">
                      <ProductRowActions
                        productId={p.id}
                        isActive={p.isActive}
                        canManage={canManage}
                      />
                      <span className="text-[10px] text-[color:var(--color-muted)]">
                        Margin {margin.toFixed(0)}%
                      </span>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
