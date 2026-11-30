import Link from "next/link";
import { requirePage } from "@/lib/permissions";
import { ProductImport } from "@/components/admin/product-import";

export default async function ProductImportPage() {
  await requirePage("products.manage");

  return (
    <div className="max-w-4xl space-y-4">
      <Link href="/admin/products" className="text-sm text-[color:var(--color-muted)]">
        ← Products
      </Link>
      <div>
        <h1 className="text-2xl font-bold">Import products</h1>
        <p className="text-sm text-[color:var(--color-muted)]">
          Create products and set stock from a CSV. Existing SKUs are updated in
          place.
        </p>
      </div>
      <ProductImport />
    </div>
  );
}
