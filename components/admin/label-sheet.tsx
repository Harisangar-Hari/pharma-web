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
    <div className="label-sheet space-y-4">
      <div className="print:hidden">
        <PrintButton label="Print labels" />
        <p className="mt-2 text-xs text-[color:var(--color-muted)]">
          Label size 38 × 25 mm. In the print dialog, pick the 38 × 25 mm paper
          size, set margins to none, and set scale to 100%.
        </p>
      </div>
      <div className="label-grid">
        {products.map((product) => (
          <div key={product.id} className="label-card">
            <p className="label-name">{product.name}</p>
            {product.barcode ? (
              <div className="label-barcode">
                <Barcode
                  value={product.barcode}
                  height={28}
                  width={1}
                  fontSize={8}
                  margin={0}
                />
              </div>
            ) : (
              <p className="label-nobarcode">No barcode</p>
            )}
            <div className="label-footer">
              <span className="label-sku">{product.sku}</span>
              <span className="label-price">{formatLKR(product.price)}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
