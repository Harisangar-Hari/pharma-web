"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createPurchaseAction } from "@/lib/actions/purchases";

type Supplier = { id: string; name: string };
type Location = { id: string; name: string; type: string };
type Product = {
  id: string;
  name: string;
  sku: string;
  costPrice: number;
  price: number;
};

type Line = {
  key: number;
  productId: string;
  quantity: string;
  unitCost: string;
  batchNumber: string;
  expiryDate: string;
};

let nextKey = 1;

export function PurchaseForm({
  suppliers,
  locations,
  products,
}: {
  suppliers: Supplier[];
  locations: Location[];
  products: Product[];
}) {
  const router = useRouter();
  const [supplierId, setSupplierId] = useState(suppliers[0]?.id ?? "");
  const [locationId, setLocationId] = useState(
    locations.find((location) => location.type === "STORE")?.id ??
      locations[0]?.id ??
      ""
  );
  const [invoiceNo, setInvoiceNo] = useState("");
  const [receive, setReceive] = useState(true);
  const [lines, setLines] = useState<Line[]>([
    { key: 0, productId: "", quantity: "1", unitCost: "", batchNumber: "", expiryDate: "" },
  ]);
  const [busy, setBusy] = useState(false);

  const productById = useMemo(
    () => new Map(products.map((product) => [product.id, product])),
    [products]
  );

  const total = lines.reduce(
    (sum, line) => sum + (Number(line.quantity) || 0) * (Number(line.unitCost) || 0),
    0
  );

  const updateLine = (key: number, patch: Partial<Line>) => {
    setLines((current) =>
      current.map((line) => (line.key === key ? { ...line, ...patch } : line))
    );
  };

  const chooseProduct = (key: number, productId: string) => {
    const product = productById.get(productId);
    updateLine(key, {
      productId,
      unitCost: product ? String(product.costPrice || product.price) : "",
    });
  };

  const submit = async () => {
    const payload = lines
      .filter((line) => line.productId)
      .map((line) => ({
        productId: line.productId,
        quantity: Math.max(1, Math.floor(Number(line.quantity) || 1)),
        unitCost: Math.max(0, Number(line.unitCost) || 0),
        batchNumber: line.batchNumber.trim() || undefined,
        expiryDate: line.expiryDate || undefined,
      }));

    if (!supplierId || !locationId) {
      toast.error("Choose a supplier and location");
      return;
    }
    if (payload.length === 0) {
      toast.error("Add at least one product line");
      return;
    }
    if (receive) {
      if (payload.some((line) => !line.batchNumber)) {
        toast.error("Enter a batch number for every received item");
        return;
      }
      if (payload.some((line) => !line.expiryDate)) {
        toast.error("Enter an expiry date for every received item");
        return;
      }
    }

    setBusy(true);
    const result = await createPurchaseAction({
      supplierId,
      locationId,
      invoiceNo: invoiceNo.trim() || undefined,
      receive,
      items: payload,
    });
    setBusy(false);

    if (!result.success) {
      toast.error(result.error);
      return;
    }
    toast.success(receive ? "Purchase received into stock" : "Purchase created");
    router.push(`/admin/purchases/${result.purchaseId}`);
    router.refresh();
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-3 rounded-lg border border-[color:var(--color-border)] bg-white p-4 sm:grid-cols-3">
        <label className="text-xs font-medium">
          Supplier
          <select
            value={supplierId}
            onChange={(e) => setSupplierId(e.target.value)}
            className="mt-1 h-8 w-full rounded-lg border border-[color:var(--color-border)] px-2 text-sm"
          >
            {suppliers.map((supplier) => (
              <option key={supplier.id} value={supplier.id}>
                {supplier.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs font-medium">
          Delivered to
          <select
            value={locationId}
            onChange={(e) => setLocationId(e.target.value)}
            className="mt-1 h-8 w-full rounded-lg border border-[color:var(--color-border)] px-2 text-sm"
          >
            {locations.map((location) => (
              <option key={location.id} value={location.id}>
                {location.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs font-medium">
          Supplier invoice no.
          <Input
            value={invoiceNo}
            onChange={(e) => setInvoiceNo(e.target.value)}
            className="mt-1"
            placeholder="Optional"
          />
        </label>
      </div>

      <div className="overflow-x-auto rounded-lg border border-[color:var(--color-border)] bg-white">
        <table className="w-full text-sm">
          <thead className="border-b border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-left text-xs uppercase text-[color:var(--color-muted)]">
            <tr>
              <th className="px-3 py-2">Product</th>
              <th className="px-3 py-2">Qty</th>
              <th className="px-3 py-2">Unit cost</th>
              <th className="px-3 py-2">Batch no.{receive ? " *" : ""}</th>
              <th className="px-3 py-2">Expiry{receive ? " *" : ""}</th>
              <th className="px-3 py-2 text-right">Line total</th>
              <th className="px-3 py-2"></th>
            </tr>
          </thead>
          <tbody>
            {lines.map((line) => (
              <tr key={line.key} className="border-b border-[color:var(--color-border)] last:border-0">
                <td className="px-3 py-2">
                  <select
                    value={line.productId}
                    onChange={(e) => chooseProduct(line.key, e.target.value)}
                    className="h-8 w-56 rounded-lg border border-[color:var(--color-border)] px-2 text-sm"
                  >
                    <option value="">Choose product…</option>
                    {products.map((product) => (
                      <option key={product.id} value={product.id}>
                        {product.name} ({product.sku})
                      </option>
                    ))}
                  </select>
                </td>
                <td className="px-3 py-2">
                  <Input
                    type="number"
                    min={1}
                    value={line.quantity}
                    onChange={(e) => updateLine(line.key, { quantity: e.target.value })}
                    className="w-20"
                  />
                </td>
                <td className="px-3 py-2">
                  <Input
                    type="number"
                    min={0}
                    step="0.01"
                    value={line.unitCost}
                    onChange={(e) => updateLine(line.key, { unitCost: e.target.value })}
                    className="w-24"
                  />
                </td>
                <td className="px-3 py-2">
                  <Input
                    value={line.batchNumber}
                    onChange={(e) => updateLine(line.key, { batchNumber: e.target.value })}
                    className="w-28"
                    placeholder={receive ? "Required" : "Optional"}
                  />
                </td>
                <td className="px-3 py-2">
                  <Input
                    type="date"
                    value={line.expiryDate}
                    onChange={(e) => updateLine(line.key, { expiryDate: e.target.value })}
                    className="w-36"
                    required={receive}
                  />
                </td>
                <td className="px-3 py-2 text-right font-medium">
                  {(Number(line.quantity) * Number(line.unitCost) || 0).toFixed(2)}
                </td>
                <td className="px-3 py-2 text-right">
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={() =>
                      setLines((current) =>
                        current.length === 1
                          ? current
                          : current.filter((row) => row.key !== line.key)
                      )
                    }
                  >
                    Remove
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="flex items-center justify-between border-t border-[color:var(--color-border)] px-3 py-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              setLines((current) => [
                ...current,
                {
                  key: nextKey++,
                  productId: "",
                  quantity: "1",
                  unitCost: "",
                  batchNumber: "",
                  expiryDate: "",
                },
              ])
            }
          >
            + Add line
          </Button>
          <p className="text-sm font-semibold">Total: {total.toFixed(2)}</p>
        </div>
      </div>

      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={receive}
          onChange={(e) => setReceive(e.target.checked)}
        />
        Receive into stock now (adds stock and batch quantities immediately). Batch number and expiry date are required for received stock.
      </label>

      <Button type="button" onClick={submit} disabled={busy}>
        {busy ? "Saving…" : receive ? "Create & receive" : "Create purchase order"}
      </Button>
    </div>
  );
}
