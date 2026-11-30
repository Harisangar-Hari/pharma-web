"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatLKR } from "@/lib/currency";
import { updateSaleAction } from "@/lib/actions/sales";

type EditLine = {
  id: string;
  name: string;
  quantity: number;
  price: number;
  returnedQuantity: number;
};

export function SaleEditForm({
  orderId,
  customerName: initialName,
  customerPhone: initialPhone,
  notes: initialNotes,
  discount: initialDiscount,
  tax,
  shipping,
  items,
}: {
  orderId: string;
  customerName: string;
  customerPhone: string;
  notes: string;
  discount: number;
  tax: number;
  shipping: number;
  items: EditLine[];
}) {
  const router = useRouter();
  const [customerName, setCustomerName] = useState(initialName);
  const [customerPhone, setCustomerPhone] = useState(initialPhone);
  const [notes, setNotes] = useState(initialNotes);
  const [discount, setDiscount] = useState(initialDiscount);
  const [lines, setLines] = useState(items);
  const [saving, setSaving] = useState(false);

  const subtotal = lines.reduce(
    (sum, line) => sum + line.price * line.quantity,
    0
  );
  const total = Math.max(0, subtotal - discount + tax + shipping);

  const updateLine = (id: string, patch: Partial<EditLine>) => {
    setLines((current) =>
      current.map((line) => (line.id === id ? { ...line, ...patch } : line))
    );
  };

  const submit = async () => {
    setSaving(true);
    const result = await updateSaleAction({
      orderId,
      customerName,
      customerPhone,
      notes,
      discount,
      items: lines.map((line) => ({
        orderItemId: line.id,
        quantity: line.quantity,
        price: line.price,
      })),
    });
    setSaving(false);

    if (!result.success) {
      toast.error(result.error);
      return;
    }
    toast.success("Sale updated");
    router.push(`/admin/sales/${orderId}`);
    router.refresh();
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-3 rounded-lg border border-[color:var(--color-border)] bg-white p-4 sm:grid-cols-2">
        <label className="text-sm">
          <span className="mb-1 block text-xs text-[color:var(--color-muted)]">
            Customer name
          </span>
          <Input
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            maxLength={120}
          />
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-xs text-[color:var(--color-muted)]">
            Phone
          </span>
          <Input
            value={customerPhone}
            onChange={(e) => setCustomerPhone(e.target.value)}
            maxLength={20}
          />
        </label>
        <label className="text-sm sm:col-span-2">
          <span className="mb-1 block text-xs text-[color:var(--color-muted)]">
            Note
          </span>
          <Input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            maxLength={500}
          />
        </label>
      </div>

      <div className="overflow-x-auto rounded-lg border border-[color:var(--color-border)] bg-white">
        <table className="w-full text-sm">
          <thead className="border-b border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-left text-xs uppercase text-[color:var(--color-muted)]">
            <tr>
              <th className="px-4 py-2">Item</th>
              <th className="px-4 py-2">Returned</th>
              <th className="px-4 py-2">Quantity</th>
              <th className="px-4 py-2">Unit price (LKR)</th>
              <th className="px-4 py-2 text-right">Line total</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((line) => (
              <tr
                key={line.id}
                className="border-b border-[color:var(--color-border)] last:border-0"
              >
                <td className="px-4 py-2">{line.name}</td>
                <td className="px-4 py-2 text-xs text-[color:var(--color-muted)]">
                  {line.returnedQuantity > 0 ? line.returnedQuantity : "—"}
                </td>
                <td className="px-4 py-2">
                  <Input
                    type="number"
                    min={Math.max(1, line.returnedQuantity)}
                    max={999}
                    value={line.quantity}
                    onChange={(e) =>
                      updateLine(line.id, {
                        quantity: Math.max(
                          Math.max(1, line.returnedQuantity),
                          Math.floor(Number(e.target.value) || 1)
                        ),
                      })
                    }
                    className="w-20"
                  />
                </td>
                <td className="px-4 py-2">
                  <Input
                    type="number"
                    min={0}
                    step="0.01"
                    value={line.price}
                    disabled={line.returnedQuantity > 0}
                    onChange={(e) =>
                      updateLine(line.id, {
                        price: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="w-28"
                  />
                </td>
                <td className="px-4 py-2 text-right font-medium">
                  {formatLKR(line.price * line.quantity)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="rounded-lg border border-[color:var(--color-border)] bg-white p-4">
        <div className="flex items-center justify-between gap-3 text-sm">
          <span className="text-[color:var(--color-muted)]">Discount (LKR)</span>
          <Input
            type="number"
            min={0}
            step="0.01"
            value={discount}
            onChange={(e) =>
              setDiscount(Math.max(0, Number(e.target.value) || 0))
            }
            className="w-32"
          />
        </div>
        <dl className="mt-3 space-y-1 border-t border-[color:var(--color-border)] pt-3 text-sm">
          <div className="flex justify-between">
            <dt className="text-[color:var(--color-muted)]">Subtotal</dt>
            <dd>{formatLKR(subtotal)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-[color:var(--color-muted)]">Discount</dt>
            <dd>-{formatLKR(discount)}</dd>
          </div>
          {shipping > 0 && (
            <div className="flex justify-between">
              <dt className="text-[color:var(--color-muted)]">Shipping</dt>
              <dd>{formatLKR(shipping)}</dd>
            </div>
          )}
          {tax > 0 && (
            <div className="flex justify-between">
              <dt className="text-[color:var(--color-muted)]">Tax</dt>
              <dd>{formatLKR(tax)}</dd>
            </div>
          )}
          <div className="flex justify-between text-base font-bold">
            <dt>Total</dt>
            <dd>{formatLKR(total)}</dd>
          </div>
        </dl>
      </div>

      <div className="flex items-center gap-2">
        <Button type="button" onClick={submit} disabled={saving}>
          {saving ? "Saving…" : "Save changes"}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => router.push(`/admin/sales/${orderId}`)}
          disabled={saving}
        >
          Cancel
        </Button>
      </div>
    </div>
  );
}
