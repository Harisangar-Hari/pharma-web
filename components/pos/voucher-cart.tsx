"use client";

import { Minus, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatLKR } from "@/lib/currency";
import type { PosPrescriptionOption, PosProduct } from "@/lib/pos-types";

export type VoucherLine = { product: PosProduct; quantity: number };

export function VoucherCart({
  lines,
  onQuantityChange,
  onRemove,
  subtotal,
  prescriptions,
  prescriptionId,
  onPrescriptionChange,
  notes,
  onNotesChange,
  onCreate,
  creating,
}: {
  lines: VoucherLine[];
  onQuantityChange: (productId: string, quantity: number) => void;
  onRemove: (productId: string) => void;
  subtotal: number;
  prescriptions: PosPrescriptionOption[];
  prescriptionId: string;
  onPrescriptionChange: (id: string) => void;
  notes: string;
  onNotesChange: (value: string) => void;
  onCreate: () => void;
  creating: boolean;
}) {
  const itemCount = lines.reduce((sum, line) => sum + line.quantity, 0);

  return (
    <section className="rounded-lg border border-[color:var(--color-border)] bg-white p-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-semibold">Voucher items</h2>
        <span className="text-xs text-[color:var(--color-muted)]">
          {itemCount} item{itemCount === 1 ? "" : "s"}
        </span>
      </div>

      {lines.length === 0 ? (
        <p className="py-6 text-center text-sm text-[color:var(--color-muted)]">
          No items yet. Search on the left and add products.
        </p>
      ) : (
        <ul className="divide-y divide-[color:var(--color-border)]">
          {lines.map(({ product, quantity }) => (
            <li key={product.id} className="flex items-center gap-3 py-2">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{product.name}</p>
                <p className="text-xs text-[color:var(--color-muted)]">
                  {formatLKR(product.price)} each
                  {product.storeQuantity < quantity
                    ? ` · only ${product.storeQuantity} at counter`
                    : ""}
                </p>
              </div>

              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  aria-label={`Reduce ${product.name}`}
                  onClick={() =>
                    onQuantityChange(product.id, Math.max(1, quantity - 1))
                  }
                >
                  <Minus className="h-3.5 w-3.5" />
                </Button>
                <Input
                  type="number"
                  min={1}
                  max={999}
                  value={quantity}
                  onChange={(e) => {
                    const next = Number.parseInt(e.target.value, 10);
                    onQuantityChange(
                      product.id,
                      Number.isFinite(next) ? Math.min(999, Math.max(1, next)) : 1
                    );
                  }}
                  className="h-7 w-14 text-center"
                  aria-label={`Quantity for ${product.name}`}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  aria-label={`Increase ${product.name}`}
                  onClick={() =>
                    onQuantityChange(product.id, Math.min(999, quantity + 1))
                  }
                >
                  <Plus className="h-3.5 w-3.5" />
                </Button>
              </div>

              <p className="w-20 text-right text-sm font-semibold">
                {formatLKR(product.price * quantity)}
              </p>

              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`Remove ${product.name}`}
                onClick={() => onRemove(product.id)}
              >
                <Trash2 className="h-4 w-4 text-[color:var(--color-danger)]" />
              </Button>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-3 space-y-3 border-t border-[color:var(--color-border)] pt-3">
        <div>
          <label
            htmlFor="voucher-prescription"
            className="mb-1 block text-xs font-medium"
          >
            Attach prescription (optional)
          </label>
          <select
            id="voucher-prescription"
            value={prescriptionId}
            onChange={(e) => onPrescriptionChange(e.target.value)}
            className="h-8 w-full rounded-lg border border-[color:var(--color-border)] bg-white px-2 text-sm"
          >
            <option value="">No prescription</option>
            {prescriptions.map((rx) => (
              <option key={rx.id} value={rx.id}>
                {rx.customerName} · {rx.status} ·{" "}
                {new Date(rx.createdAt).toLocaleDateString()}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="voucher-notes" className="mb-1 block text-xs font-medium">
            Notes (optional)
          </label>
          <Input
            id="voucher-notes"
            value={notes}
            onChange={(e) => onNotesChange(e.target.value)}
            placeholder="e.g. Dosage explained, substitute approved"
            maxLength={500}
          />
        </div>

        <div className="flex items-center justify-between border-t border-[color:var(--color-border)] pt-3">
          <span className="text-sm text-[color:var(--color-muted)]">Estimated total</span>
          <span className="text-base font-bold">{formatLKR(subtotal)}</span>
        </div>

        <Button
          type="button"
          size="lg"
          className="w-full"
          onClick={onCreate}
          disabled={creating || lines.length === 0}
        >
          {creating ? "Creating voucher…" : "Create voucher"}
        </Button>
        <p className="text-center text-xs text-[color:var(--color-muted)]">
          Stock is only deducted when the cashier bills this voucher.
        </p>
      </div>
    </section>
  );
}
