"use client";

import { Barcode } from "@/components/pos/barcode";
import { PrintButton } from "@/components/pos/print-button";
import { formatLKR } from "@/lib/currency";

type LabelProduct = {
  id: string;
  name: string;
  sku: string;
  barcode: string | null;
  price: number;
};

export function LabelSheet({ products }: { products: LabelProduct[] }) {
  return (
    <div className="space-y-4">
      <div className="print:hidden">
        <PrintButton label="Print labels" />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 print:grid-cols-4">
        {products.map((product) => (
          <div
            key={product.id}
            className="rounded border border-[color:var(--color-border)] bg-white p-2 text-center"
          >
            <p className="line-clamp-2 text-[11px] font-semibold leading-tight">
              {product.name}
            </p>
            <p className="text-[10px] text-[color:var(--color-muted)]">{product.sku}</p>
            {product.barcode ? (
              <div className="mt-1">
                <Barcode value={product.barcode} height={32} />
              </div>
            ) : (
              <p className="mt-2 text-[10px] text-red-600">No barcode</p>
            )}
            <p className="mt-1 text-xs font-bold">{formatLKR(product.price)}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
