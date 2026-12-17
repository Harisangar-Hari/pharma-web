"use client";

import { Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatLKR } from "@/lib/currency";
import type { PosProduct } from "@/lib/pos-types";

export function ProductSearch({
  query,
  onQueryChange,
  onSubmit,
  products,
  searching,
  onAdd,
}: {
  query: string;
  onQueryChange: (value: string) => void;
  onSubmit: () => void;
  products: PosProduct[];
  searching: boolean;
  onAdd: (product: PosProduct) => void;
}) {
  return (
    <section className="rounded-lg border border-[color:var(--color-border)] bg-white p-4">
      <h2 className="mb-2 text-sm font-semibold">Find a product</h2>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit();
        }}
        className="flex gap-2"
      >
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[color:var(--color-muted)]" />
          <Input
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Scan barcode or search by name / SKU"
            className="pl-9"
            autoFocus
            autoComplete="off"
          />
        </div>
        <Button type="submit" disabled={searching}>
          {searching ? "Searching…" : "Search"}
        </Button>
      </form>

      <ul className="mt-3 max-h-[420px] divide-y divide-[color:var(--color-border)] overflow-y-auto">
        {products.map((product) => (
          <li
            key={product.id}
            className="flex items-center justify-between gap-3 py-2"
          >
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{product.name}</p>
              <p className="text-xs text-[color:var(--color-muted)]">
                {product.sku}
                {product.barcode ? ` · ${product.barcode}` : ""}
                {product.requiresPrescription ? " · Rx" : ""}
              </p>
              {product.expired && (
                <p className="text-xs font-semibold text-[color:var(--color-danger)]">
                  Expired — cannot sell
                </p>
              )}
            </div>
            <div className="flex items-center gap-3">
              <div className="text-right">
                <p className="text-sm font-semibold">
                  {formatLKR(product.price)}
                </p>
                <p
                  className={`text-xs ${
                    product.storeQuantity > 0
                      ? "text-[color:var(--color-muted)]"
                      : "text-[color:var(--color-danger)]"
                  }`}
                >
                  {product.storeQuantity} at counter
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                onClick={() => onAdd(product)}
                disabled={product.expired}
              >
                <Plus className="mr-1 h-3.5 w-3.5" />
                Add
              </Button>
            </div>
          </li>
        ))}

        {products.length === 0 && (
          <li className="py-6 text-center text-sm text-[color:var(--color-muted)]">
            No products found. Try another name, SKU or barcode.
          </li>
        )}
      </ul>
    </section>
  );
}
