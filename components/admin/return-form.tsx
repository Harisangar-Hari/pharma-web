"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatLKR } from "@/lib/currency";
import { REFUND_METHODS, RETURN_REASONS, type RefundMethod } from "@/lib/returns";
import { createReturnAction } from "@/lib/actions/sales";

type ReturnLine = {
  id: string;
  name: string;
  price: number;
  quantity: number;
  returnedQuantity: number;
  remaining: number;
  blockReason: string | null;
};

type ExchangeProduct = {
  id: string;
  name: string;
  price: number;
  stock: number;
};

type ExchangeLine = { product: ExchangeProduct; quantity: number };

export function ReturnForm({
  orderId,
  orderNumber,
  items,
  products,
  hasAccount,
  withinWindow,
  deadline,
  canOverride,
  windowHours,
}: {
  orderId: string;
  orderNumber: string;
  items: ReturnLine[];
  products: ExchangeProduct[];
  hasAccount: boolean;
  withinWindow: boolean;
  deadline: string;
  canOverride: boolean;
  windowHours: number;
}) {
  const router = useRouter();
  const [selected, setSelected] = useState<Record<string, number>>({});
  const [exchange, setExchange] = useState<Record<string, number>>({});
  const [reason, setReason] = useState<string>(RETURN_REASONS[0]);
  const [note, setNote] = useState("");
  const [refundMethod, setRefundMethod] = useState<RefundMethod>("CASH");
  const [allowLate, setAllowLate] = useState(false);
  const [saving, setSaving] = useState(false);

  const chosen = items.filter((item) => (selected[item.id] ?? 0) > 0);
  const returnedTotal = chosen.reduce(
    (sum, item) => sum + item.price * (selected[item.id] ?? 0),
    0
  );

  const productById = useMemo(
    () => new Map(products.map((product) => [product.id, product])),
    [products]
  );
  const exchangeLines: ExchangeLine[] = Object.entries(exchange)
    .map(([productId, quantity]) => {
      const product = productById.get(productId);
      return product ? { product, quantity } : null;
    })
    .filter((line): line is ExchangeLine => Boolean(line));

  const exchangeTotal = exchangeLines.reduce(
    (sum, line) => sum + line.product.price * line.quantity,
    0
  );
  const refundAmount = Math.max(0, returnedTotal - exchangeTotal);
  const amountDue = Math.max(0, exchangeTotal - returnedTotal);

  const toggle = (item: ReturnLine, checked: boolean) => {
    setSelected((current) => {
      const next = { ...current };
      if (checked) next[item.id] = item.remaining;
      else delete next[item.id];
      return next;
    });
  };

  const setQuantity = (item: ReturnLine, value: number) => {
    const quantity = Math.min(item.remaining, Math.max(1, Math.floor(value) || 1));
    setSelected((current) => ({ ...current, [item.id]: quantity }));
  };

  const addExchange = (productId: string) => {
    const product = productById.get(productId);
    if (!product) return;
    if (product.stock <= 0) {
      toast.error(`${product.name} is out of stock here`);
      return;
    }
    setExchange((current) => ({
      ...current,
      [productId]: Math.min(product.stock, (current[productId] ?? 0) + 1),
    }));
  };

  const submit = async () => {
    if (chosen.length === 0) {
      toast.error("Select at least one item to return");
      return;
    }
    const finalReason = [reason, note.trim()].filter(Boolean).join(" — ");
    if (finalReason.trim().length < 3) {
      toast.error("Give a short reason for the return");
      return;
    }
    if (!withinWindow && !(canOverride && allowLate)) {
      toast.error("This sale is outside the return window");
      return;
    }

    setSaving(true);
    const result = await createReturnAction({
      orderId,
      reason: finalReason,
      refundMethod,
      allowLateReturn: allowLate,
      items: chosen.map((item) => ({
        orderItemId: item.id,
        quantity: selected[item.id],
      })),
      exchangeItems: exchangeLines.map((line) => ({
        productId: line.product.id,
        quantity: line.quantity,
      })),
    });
    setSaving(false);

    if (!result.success) {
      toast.error(result.error);
      return;
    }

    toast.success(`${result.returnNumber} recorded`);
    router.push(`/admin/returns/${result.returnId}/receipt`);
    router.refresh();
  };

  return (
    <div className="space-y-4">
      {!withinWindow && (
        <div className="rounded-lg border border-[color:var(--color-warning)] bg-yellow-50 p-3 text-sm text-yellow-800">
          This sale is outside the {windowHours}-hour return window (ended{" "}
          {deadline}).{" "}
          {canOverride ? (
            <label className="mt-1 flex items-center gap-2 font-medium">
              <input
                type="checkbox"
                checked={allowLate}
                onChange={(e) => setAllowLate(e.target.checked)}
              />
              Override the window (admin)
            </label>
          ) : (
            "An administrator can override it."
          )}
        </div>
      )}

      <div className="overflow-x-auto rounded-lg border border-[color:var(--color-border)] bg-white">
        <table className="w-full text-sm">
          <thead className="border-b border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-left text-xs uppercase text-[color:var(--color-muted)]">
            <tr>
              <th className="px-4 py-2"></th>
              <th className="px-4 py-2">Item</th>
              <th className="px-4 py-2 text-right">Sold</th>
              <th className="px-4 py-2 text-right">Returned</th>
              <th className="px-4 py-2">Return qty</th>
              <th className="px-4 py-2 text-right">Refund</th>
              <th className="px-4 py-2">Policy</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => {
              const blocked = Boolean(item.blockReason) || item.remaining <= 0;
              const checked = (selected[item.id] ?? 0) > 0;
              return (
                <tr key={item.id} className="border-b border-[color:var(--color-border)] last:border-0">
                  <td className="px-4 py-2">
                    <input
                      type="checkbox"
                      aria-label={`Return ${item.name}`}
                      checked={checked}
                      disabled={blocked}
                      onChange={(e) => toggle(item, e.target.checked)}
                      className="h-4 w-4"
                    />
                  </td>
                  <td className="px-4 py-2">{item.name}</td>
                  <td className="px-4 py-2 text-right">{item.quantity}</td>
                  <td className="px-4 py-2 text-right">
                    {item.returnedQuantity > 0 ? item.returnedQuantity : "—"}
                  </td>
                  <td className="px-4 py-2">
                    <Input
                      type="number"
                      min={1}
                      max={Math.max(1, item.remaining)}
                      value={selected[item.id] ?? 1}
                      disabled={!checked}
                      onChange={(e) => setQuantity(item, Number(e.target.value))}
                      className="w-20"
                    />
                  </td>
                  <td className="px-4 py-2 text-right font-medium">
                    {checked ? formatLKR(item.price * (selected[item.id] ?? 0)) : "—"}
                  </td>
                  <td className="px-4 py-2 text-xs">
                    {item.blockReason ? (
                      <span className="text-[color:var(--color-danger)]">{item.blockReason}</span>
                    ) : item.remaining <= 0 ? (
                      <span className="text-[color:var(--color-muted)]">Already returned</span>
                    ) : (
                      <span className="text-green-700">Returnable ({item.remaining} left)</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="rounded-lg border border-[color:var(--color-border)] bg-white p-4">
        <h2 className="text-sm font-semibold">Exchange for other items (optional)</h2>
        <p className="text-xs text-[color:var(--color-muted)]">
          Add replacements and the difference is refunded or collected.
        </p>
        <div className="mt-2 flex flex-wrap items-end gap-2">
          <label className="text-xs font-medium">
            Product
            <select
              defaultValue=""
              onChange={(e) => {
                addExchange(e.target.value);
                e.currentTarget.value = "";
              }}
              className="mt-1 block h-8 w-64 rounded-lg border border-[color:var(--color-border)] px-2 text-sm"
            >
              <option value="">Choose a product…</option>
              {products.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.name} · {formatLKR(product.price)} · {product.stock} in stock
                </option>
              ))}
            </select>
          </label>
        </div>
        {exchangeLines.length > 0 && (
          <ul className="mt-3 space-y-1 text-sm">
            {exchangeLines.map((line) => (
              <li key={line.product.id} className="flex items-center justify-between gap-2">
                <span>
                  {line.product.name} × {line.quantity}
                </span>
                <span className="flex items-center gap-2">
                  <Input
                    type="number"
                    min={1}
                    max={line.product.stock}
                    value={line.quantity}
                    onChange={(e) =>
                      setExchange((current) => ({
                        ...current,
                        [line.product.id]: Math.min(
                          line.product.stock,
                          Math.max(1, Number(e.target.value) || 1)
                        ),
                      }))
                    }
                    className="w-20"
                  />
                  <span className="w-24 text-right text-xs">
                    {formatLKR(line.product.price * line.quantity)}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={() =>
                      setExchange((current) => {
                        const next = { ...current };
                        delete next[line.product.id];
                        return next;
                      })
                    }
                  >
                    Remove
                  </Button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="grid gap-3 rounded-lg border border-[color:var(--color-border)] bg-white p-4 sm:grid-cols-2">
        <label className="text-sm">
          <span className="mb-1 block text-xs text-[color:var(--color-muted)]">
            Reason for return
          </span>
          <select
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="h-8 w-full rounded-lg border border-[color:var(--color-border)] px-2 text-sm"
          >
            {RETURN_REASONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
          <Input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Optional detail"
            className="mt-2"
          />
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-xs text-[color:var(--color-muted)]">
            Refund method
          </span>
          <select
            value={refundMethod}
            onChange={(e) => setRefundMethod(e.target.value as RefundMethod)}
            className="h-8 w-full rounded-lg border border-[color:var(--color-border)] px-2 text-sm"
          >
            {REFUND_METHODS.map((method) => (
              <option
                key={method.value}
                value={method.value}
                disabled={method.value === "STORE_CREDIT" && !hasAccount}
              >
                {method.label}
                {method.value === "STORE_CREDIT" && !hasAccount
                  ? " (needs a customer account)"
                  : ""}
              </option>
            ))}
          </select>
          <span className="mt-2 block text-xs text-[color:var(--color-muted)]">
            Sale {orderNumber} · returned items go back into stock
          </span>
        </label>

        <div className="sm:col-span-2 border-t border-[color:var(--color-border)] pt-3">
          <dl className="grid grid-cols-2 gap-1 text-sm sm:grid-cols-4">
            <div>
              <dt className="text-xs text-[color:var(--color-muted)]">Returned</dt>
              <dd className="font-semibold">{formatLKR(returnedTotal)}</dd>
            </div>
            <div>
              <dt className="text-xs text-[color:var(--color-muted)]">Replacement</dt>
              <dd className="font-semibold">{formatLKR(exchangeTotal)}</dd>
            </div>
            <div>
              <dt className="text-xs text-[color:var(--color-muted)]">Refund</dt>
              <dd className="text-lg font-bold">{formatLKR(refundAmount)}</dd>
            </div>
            <div>
              <dt className="text-xs text-[color:var(--color-muted)]">Collect now</dt>
              <dd className="text-lg font-bold">{formatLKR(amountDue)}</dd>
            </div>
          </dl>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Button
          type="button"
          onClick={submit}
          disabled={saving || chosen.length === 0 || (!withinWindow && !(canOverride && allowLate))}
        >
          {saving ? "Recording…" : "Record return & print note"}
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
