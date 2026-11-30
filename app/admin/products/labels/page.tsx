import Link from "next/link";
import { requirePage } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { LabelSheet } from "@/components/admin/label-sheet";

export default async function ProductLabelsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  await requirePage("products.view");
  const sp = await searchParams;
  const q = (sp.q ?? "").trim();

  const products = await prisma.product.findMany({
    where: {
      isActive: true,
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { sku: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    orderBy: { name: "asc" },
    take: 200,
    select: { id: true, name: true, sku: true, barcode: true, price: true },
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2 print:hidden">
        <div>
          <h1 className="text-2xl font-bold">Shelf labels</h1>
          <p className="text-sm text-[color:var(--color-muted)]">
            {products.length} label{products.length === 1 ? "" : "s"} ready to print.
          </p>
        </div>
        <form action="/admin/products/labels" className="flex items-end gap-2">
          <label className="text-xs font-medium">
            Filter
            <input
              name="q"
              defaultValue={q}
              placeholder="Name or SKU"
              className="mt-1 block h-8 w-48 rounded-lg border border-[color:var(--color-border)] px-2 text-sm"
            />
          </label>
          <button type="submit" className="h-8 rounded-md bg-[color:var(--color-primary)] px-3 text-xs font-medium text-white">
            Show
          </button>
        </form>
      </div>

      <Link href="/admin/products" className="text-sm text-[color:var(--color-muted)] print:hidden">
        ← Products
      </Link>

      <LabelSheet
        products={products.map((product) => ({
          id: product.id,
          name: product.name,
          sku: product.sku,
          barcode: product.barcode,
          price: Number(product.price),
        }))}
      />
    </div>
  );
}
