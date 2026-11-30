import Link from "next/link";
import { requirePage } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { getActiveLocations } from "@/lib/locations";
import { PurchaseForm } from "@/components/admin/purchase-form";

export default async function NewPurchasePage() {
  await requirePage("purchases.manage");

  const [suppliers, locations, products] = await Promise.all([
    prisma.supplier.findMany({ orderBy: { name: "asc" } }),
    getActiveLocations(),
    prisma.product.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      take: 500,
      select: {
        id: true,
        name: true,
        sku: true,
        costPrice: true,
        price: true,
      },
    }),
  ]);

  return (
    <div className="space-y-4">
      <Link href="/admin/purchases" className="text-sm text-[color:var(--color-muted)]">
        ← Purchases
      </Link>
      <div>
        <h1 className="text-2xl font-bold">New purchase</h1>
        <p className="text-sm text-[color:var(--color-muted)]">
          Record a supplier delivery. Receiving it updates stock, cost prices and
          batch expiry in one step.
        </p>
      </div>

      {suppliers.length === 0 ? (
        <div className="rounded-lg border border-[color:var(--color-border)] bg-white p-6 text-sm">
          Add a supplier first.{" "}
          <Link href="/admin/suppliers" className="text-[color:var(--color-primary)] underline">
            Go to suppliers
          </Link>
        </div>
      ) : (
        <PurchaseForm
          suppliers={suppliers.map((supplier) => ({ id: supplier.id, name: supplier.name }))}
          locations={locations.map((location) => ({
            id: location.id,
            name: location.name,
            type: location.type,
          }))}
          products={products.map((product) => ({
            id: product.id,
            name: product.name,
            sku: product.sku,
            costPrice: Number(product.costPrice),
            price: Number(product.price),
          }))}
        />
      )}
    </div>
  );
}
