import Link from "next/link";
import { requirePage, can } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { getStoreSettings } from "@/lib/settings";
import { StockAdjust } from "@/components/admin/stock-adjust";
import { formatLKR } from "@/lib/currency";
import type { Prisma, StockMovementType } from "@/prisma/generated/prisma/client";

const PAGE_SIZE = 25;

const MOVEMENT_LABELS: Record<StockMovementType, string> = {
  PURCHASE: "Purchase",
  SALE: "Sale",
  RETURN: "Return",
  EXCHANGE_OUT: "Exchange",
  ADJUSTMENT: "Adjustment",
  WRITE_OFF: "Write-off",
  TRANSFER_IN: "Transfer in",
  TRANSFER_OUT: "Transfer out",
  CANCELLATION: "Cancellation",
};

export default async function InventoryPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; loc?: string; low?: string; page?: string }>;
}) {
  const session = await requirePage("inventory.view");
  const sp = await searchParams;
  const q = (sp.q ?? "").trim();
  const locationId = sp.loc ?? "";
  const lowOnly = sp.low === "1";
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);
  const settings = await getStoreSettings();

  const locations = await prisma.location.findMany({
    where: { isActive: true },
    orderBy: [{ type: "asc" }, { isDefault: "desc" }, { name: "asc" }],
  });
  const online = locations.find((location) => location.type === "ONLINE");

  const where: Prisma.ProductWhereInput = {
    isActive: true,
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { sku: { contains: q, mode: "insensitive" } },
            { barcode: { contains: q, mode: "insensitive" } },
          ],
        }
      : {}),
    ...(lowOnly && online
      ? {
          inventoryItems: {
            some: {
              locationId: online.id,
              quantity: { lt: settings.lowStockThreshold },
            },
          },
        }
      : {}),
  };

  const [products, total, movements] = await Promise.all([
    prisma.product.findMany({
      where,
      orderBy: { name: "asc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        name: true,
        sku: true,
        price: true,
        costPrice: true,
        category: { select: { name: true } },
        inventoryItems: { select: { locationId: true, quantity: true } },
        batches: {
          where: { quantity: { gt: 0 }, expiryDate: { not: null } },
          orderBy: { expiryDate: "asc" },
          take: 1,
          select: { batchNumber: true, expiryDate: true },
        },
      },
    }),
    prisma.product.count({ where }),
    prisma.stockMovement.findMany({
      orderBy: { createdAt: "desc" },
      take: 25,
      include: {
        product: { select: { name: true } },
        location: { select: { name: true } },
        createdBy: { select: { name: true } },
      },
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const canAdjust = can(session.role, "inventory.adjust");

  const buildHref = (nextPage: number) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (locationId) params.set("loc", locationId);
    if (lowOnly) params.set("low", "1");
    params.set("page", String(nextPage));
    return `/admin/inventory?${params.toString()}`;
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Inventory</h1>
          <p className="text-sm text-[color:var(--color-muted)]">
            Live stock per location with a full movement ledger. Online stock
            powers the storefront; counter stock is what the POS sells.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          <Link href="/admin/expiry" className="rounded-md border border-[color:var(--color-border)] bg-white px-3 py-1.5 hover:bg-[color:var(--color-surface)]">
            Expiry & batches
          </Link>
          <Link href="/admin/purchases/new" className="rounded-md border border-[color:var(--color-border)] bg-white px-3 py-1.5 hover:bg-[color:var(--color-surface)]">
            Receive purchase
          </Link>
          <Link href="/admin/products/import" className="rounded-md border border-[color:var(--color-border)] bg-white px-3 py-1.5 hover:bg-[color:var(--color-surface)]">
            Bulk import
          </Link>
        </div>
      </div>

      <form action="/admin/inventory" className="flex flex-wrap items-end gap-2 rounded-lg border border-[color:var(--color-border)] bg-white p-3">
        <label className="text-xs font-medium">
          Search
          <input
            name="q"
            defaultValue={q}
            placeholder="Name, SKU or barcode"
            className="mt-1 block h-8 w-56 rounded-lg border border-[color:var(--color-border)] px-2 text-sm"
          />
        </label>
        <label className="text-xs font-medium">
          Location
          <select
            name="loc"
            defaultValue={locationId}
            className="mt-1 block h-8 rounded-lg border border-[color:var(--color-border)] px-2 text-sm"
          >
            <option value="">All locations</option>
            {locations.map((location) => (
              <option key={location.id} value={location.id}>
                {location.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 pb-1 text-xs font-medium">
          <input type="checkbox" name="low" value="1" defaultChecked={lowOnly} />
          Low stock only
        </label>
        <button type="submit" className="h-8 rounded-md bg-[color:var(--color-primary)] px-3 text-xs font-medium text-white">
          Filter
        </button>
        {(q || locationId || lowOnly) && (
          <Link href="/admin/inventory" className="pb-1 text-xs text-[color:var(--color-muted)] underline">
            Clear
          </Link>
        )}
      </form>

      <div className="overflow-x-auto rounded-lg border border-[color:var(--color-border)] bg-white">
        <table className="w-full text-sm">
          <thead className="border-b border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-left text-xs uppercase text-[color:var(--color-muted)]">
            <tr>
              <th className="px-4 py-2">Product</th>
              <th className="px-4 py-2">Category</th>
              {locations.map((location) => (
                <th key={location.id} className="px-4 py-2 text-right">
                  {location.name}
                </th>
              ))}
              <th className="px-4 py-2">Next expiry</th>
              <th className="px-4 py-2 text-right">Value</th>
              <th className="px-4 py-2"></th>
            </tr>
          </thead>
          <tbody>
            {products.map((product) => {
              const quantities = Object.fromEntries(
                product.inventoryItems.map((row) => [row.locationId, row.quantity])
              );
              const totalUnits = product.inventoryItems.reduce(
                (sum, row) => sum + row.quantity,
                0
              );
              const batch = product.batches[0];
              return (
                <tr key={product.id} className="border-b border-[color:var(--color-border)] last:border-0">
                  <td className="px-4 py-2">
                    <p className="font-medium">{product.name}</p>
                    <p className="text-xs text-[color:var(--color-muted)]">{product.sku}</p>
                  </td>
                  <td className="px-4 py-2 text-xs">{product.category.name}</td>
                  {locations.map((location) => {
                    const value = quantities[location.id] ?? 0;
                    return (
                      <td
                        key={location.id}
                        className={`px-4 py-2 text-right ${
                          value < settings.lowStockThreshold
                            ? "font-semibold text-red-600"
                            : ""
                        }`}
                      >
                        {value}
                      </td>
                    );
                  })}
                  <td className="px-4 py-2 text-xs">
                    {batch?.expiryDate ? (
                      <span>
                        {batch.expiryDate.toLocaleDateString("en-GB")}
                        <span className="block text-[10px] text-[color:var(--color-muted)]">
                          {batch.batchNumber}
                        </span>
                      </span>
                    ) : (
                      <span className="text-[color:var(--color-muted)]">—</span>
                    )}
                  </td>
                  <td className="px-4 py-2 text-right text-xs">
                    {formatLKR(Number(product.costPrice) * totalUnits)}
                  </td>
                  <td className="px-4 py-2 text-right">
                    <StockAdjust
                      productId={product.id}
                      productName={product.name}
                      locations={locations.map((location) => ({
                        id: location.id,
                        name: location.name,
                        type: location.type,
                      }))}
                      quantities={quantities}
                      canAdjust={canAdjust}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {products.length === 0 && (
          <p className="p-8 text-center text-sm text-[color:var(--color-muted)]">
            No products match this filter.
          </p>
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm">
          <span className="text-xs text-[color:var(--color-muted)]">
            Page {page} of {totalPages} · {total} products
          </span>
          <div className="flex gap-2">
            {page > 1 && (
              <Link href={buildHref(page - 1)} className="rounded-md border border-[color:var(--color-border)] bg-white px-3 py-1 text-xs">
                Previous
              </Link>
            )}
            {page < totalPages && (
              <Link href={buildHref(page + 1)} className="rounded-md border border-[color:var(--color-border)] bg-white px-3 py-1 text-xs">
                Next
              </Link>
            )}
          </div>
        </div>
      )}

      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Recent stock movements</h2>
          <span className="text-xs text-[color:var(--color-muted)]">
            Every change is recorded with its balance
          </span>
        </div>
        <div className="overflow-x-auto rounded-lg border border-[color:var(--color-border)] bg-white">
          <table className="w-full text-sm">
            <thead className="border-b border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-left text-xs uppercase text-[color:var(--color-muted)]">
              <tr>
                <th className="px-4 py-2">When</th>
                <th className="px-4 py-2">Product</th>
                <th className="px-4 py-2">Type</th>
                <th className="px-4 py-2">Location</th>
                <th className="px-4 py-2 text-right">Change</th>
                <th className="px-4 py-2 text-right">Balance</th>
                <th className="px-4 py-2">Reference</th>
                <th className="px-4 py-2">By</th>
              </tr>
            </thead>
            <tbody>
              {movements.map((movement) => (
                <tr key={movement.id} className="border-b border-[color:var(--color-border)] last:border-0">
                  <td className="px-4 py-2 text-xs text-[color:var(--color-muted)]">
                    {movement.createdAt.toLocaleString("en-GB")}
                  </td>
                  <td className="px-4 py-2">{movement.product.name}</td>
                  <td className="px-4 py-2 text-xs">{MOVEMENT_LABELS[movement.type]}</td>
                  <td className="px-4 py-2 text-xs">{movement.location.name}</td>
                  <td className={`px-4 py-2 text-right font-medium ${movement.quantity > 0 ? "text-green-700" : "text-red-600"}`}>
                    {movement.quantity > 0 ? "+" : ""}
                    {movement.quantity}
                  </td>
                  <td className="px-4 py-2 text-right">{movement.balanceAfter ?? "—"}</td>
                  <td className="px-4 py-2 text-xs text-[color:var(--color-muted)]">
                    {movement.reference ?? "—"}
                  </td>
                  <td className="px-4 py-2 text-xs">
                    {movement.createdBy?.name ?? "System"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {movements.length === 0 && (
            <p className="p-6 text-center text-sm text-[color:var(--color-muted)]">
              No stock movements yet.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
