"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PrintButton } from "@/components/pos/print-button";
import { Receipt } from "@/components/pos/receipt";
import { VoucherLookup } from "@/components/pos/voucher-lookup";
import {
  convertVoucherToBillAction,
  lookupVoucherAction,
} from "@/lib/actions/pos";
import { validateCouponAction } from "@/lib/actions/coupons";
import { formatLKR } from "@/lib/currency";
import type { PosVoucher } from "@/lib/pos-types";

type PaymentMethod = "CASH" | "CARD" | "STORE_CREDIT";

type BillState = {
  orderNumber: string;
  createdAt: string;
  paymentMethod: string;
  customerName: string | null;
  customerPhone: string | null;
  items: { id: string; name: string; price: number; quantity: number }[];
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  creditUsed: number;
  cashReceived?: number;
  change: number;
};

export type CashSettings = {
  taxRate: number;
  taxInclusive: boolean;
  taxLabel: string;
  pharmacy: {
    name: string;
    address: string;
    phone: string;
    taxNumber: string;
    footer: string;
  };
};

function round2(value: number) {
  return Math.round(value * 100) / 100;
}

export function CashScreen({
  cashierName,
  locationName,
  initialVoucher,
  initialError,
  settings,
}: {
  cashierName: string;
  locationName: string;
  initialVoucher: PosVoucher | null;
  initialError: string | null;
  settings: CashSettings;
}) {
  const [code, setCode] = useState(initialVoucher?.voucherNumber ?? "");
  const [voucher, setVoucher] = useState<PosVoucher | null>(initialVoucher);
  const [error, setError] = useState<string | null>(initialError);
  const [looking, setLooking] = useState(false);

  const [method, setMethod] = useState<PaymentMethod>("CASH");
  const [cashReceived, setCashReceived] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [couponCode, setCouponCode] = useState("");
  const [coupon, setCoupon] = useState<{ code: string; discount: number } | null>(null);
  const [applyingCoupon, setApplyingCoupon] = useState(false);
  const [converting, setConverting] = useState(false);
  const [bill, setBill] = useState<BillState | null>(null);

  const subtotal = voucher?.total ?? 0;
  const discount = coupon?.discount ?? 0;
  const discounted = round2(Math.max(0, subtotal - discount));
  const rate = settings.taxRate / 100;
  const tax = rate > 0
    ? round2(
        settings.taxInclusive
          ? discounted - discounted / (1 + rate)
          : discounted * rate
      )
    : 0;
  const total = round2(settings.taxInclusive ? discounted : discounted + tax);

  const lookup = async (value?: string) => {
    const needle = (value ?? code).trim();
    if (!needle) {
      setError("Enter a voucher number or scan a barcode");
      return;
    }

    setLooking(true);
    setError(null);
    const result = await lookupVoucherAction(needle);
    setLooking(false);

    if (!result.success) {
      setVoucher(null);
      setError(result.error);
      return;
    }

    setVoucher(result.voucher);
    setCode(result.voucher.voucherNumber);
    setMethod("CASH");
    setCashReceived("");
    setCustomerName("");
    setCustomerPhone("");
    setCoupon(null);
    setCouponCode("");
  };

  const received = Number.parseFloat(cashReceived);
  const change =
    Number.isFinite(received) ? round2(received - total) : 0;

  const applyCoupon = async () => {
    if (!couponCode.trim()) {
      toast.error("Enter a coupon code");
      return;
    }
    setApplyingCoupon(true);
    const result = await validateCouponAction(couponCode, subtotal);
    setApplyingCoupon(false);
    if (!result.success) {
      setCoupon(null);
      toast.error(result.error);
      return;
    }
    setCoupon({ code: result.code, discount: result.discount });
    toast.success(`${result.code} applied`);
  };

  const convert = async () => {
    if (!voucher) return;

    if (method === "CASH") {
      if (!Number.isFinite(received)) {
        setError("Enter the cash received");
        return;
      }
      if (received < total) {
        setError("Cash received is less than the total");
        return;
      }
    }
    if (method === "STORE_CREDIT" && !customerPhone.trim()) {
      setError("Enter the customer's phone number for store credit");
      return;
    }

    setConverting(true);
    setError(null);
    const result = await convertVoucherToBillAction({
      voucherId: voucher.id,
      paymentMethod: method,
      cashReceived: method === "CASH" ? received : undefined,
      customerName: customerName.trim() || undefined,
      customerPhone: customerPhone.trim() || undefined,
      couponCode: coupon?.code,
    });
    setConverting(false);

    if (!result.success) {
      setError(result.error);
      return;
    }

    setBill({
      orderNumber: result.orderNumber,
      createdAt: new Date().toLocaleString(),
      paymentMethod: result.paymentMethod,
      customerName: customerName.trim() || null,
      customerPhone: customerPhone.trim() || null,
      items: voucher.items,
      subtotal: result.subtotal,
      discount: result.discount,
      tax: result.tax,
      total: result.total,
      creditUsed: result.paymentMethod === "STORE_CREDIT" ? result.total : 0,
      cashReceived: method === "CASH" ? received : undefined,
      change: result.change,
    });
    setVoucher(null);
    setCode("");
    setCashReceived("");
    setCoupon(null);
    setCouponCode("");
    toast.success(`Bill ${result.orderNumber} created`);
  };

  const newSale = () => {
    setBill(null);
    setVoucher(null);
    setCode("");
    setError(null);
    setMethod("CASH");
    setCashReceived("");
    setCustomerName("");
    setCustomerPhone("");
    setCoupon(null);
    setCouponCode("");
  };

  if (bill) {
    return (
      <div className="mx-auto max-w-sm space-y-4">
        <div className="flex flex-wrap gap-2 print:hidden">
          <PrintButton label="Print receipt" />
          <Button type="button" variant="outline" onClick={newSale}>
            New sale
          </Button>
          <Link
            href="/pos/cash/queue"
            className="inline-flex h-8 items-center rounded-lg px-2.5 text-sm font-medium text-[color:var(--color-muted)] hover:bg-[color:var(--color-surface)]"
          >
            Queue
          </Link>
        </div>

        <Receipt
          receipt={{
            orderNumber: bill.orderNumber,
            createdAt: bill.createdAt,
            cashierName,
            locationName,
            paymentMethod: bill.paymentMethod,
            customerName: bill.customerName,
            customerPhone: bill.customerPhone,
            items: bill.items,
            subtotal: bill.subtotal,
            discount: bill.discount,
            tax: bill.tax,
            taxLabel: settings.taxLabel,
            total: bill.total,
            creditUsed: bill.creditUsed,
            cashReceived: bill.cashReceived,
            change: bill.change,
            pharmacy: settings.pharmacy,
          }}
        />
      </div>
    );
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
      <div className="space-y-4">
        <VoucherLookup
          code={code}
          onCodeChange={setCode}
          onLookup={() => void lookup()}
          looking={looking}
          error={error}
        />

        {voucher && (
          <section className="rounded-lg border border-[color:var(--color-border)] bg-white p-4">
            <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[color:var(--color-border)] pb-3">
              <div>
                <p className="font-mono text-base font-bold">
                  {voucher.voucherNumber}
                </p>
                <p className="text-xs text-[color:var(--color-muted)]">
                  Dispensed by {voucher.createdByName} ·{" "}
                  {new Date(voucher.createdAt).toLocaleString()} ·{" "}
                  {voucher.locationName}
                </p>
              </div>
              <div className="text-right text-xs text-[color:var(--color-muted)]">
                {voucher.prescription && <p>Rx: {voucher.prescription.status}</p>}
                {voucher.expiresAt && (
                  <p>
                    Valid until {new Date(voucher.expiresAt).toLocaleTimeString()}
                  </p>
                )}
              </div>
            </div>

            <table className="mt-3 w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase text-[color:var(--color-muted)]">
                  <th className="pb-1 font-medium">Item</th>
                  <th className="pb-1 text-right font-medium">Price</th>
                  <th className="pb-1 text-right font-medium">Qty</th>
                  <th className="pb-1 text-right font-medium">Amount</th>
                </tr>
              </thead>
              <tbody>
                {voucher.items.map((item) => (
                  <tr key={item.id} className="border-t border-[color:var(--color-border)]">
                    <td className="py-2">{item.name}</td>
                    <td className="py-2 text-right">{formatLKR(item.price)}</td>
                    <td className="py-2 text-right">{item.quantity}</td>
                    <td className="py-2 text-right font-medium">
                      {formatLKR(item.price * item.quantity)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <dl className="mt-3 space-y-1 border-t border-[color:var(--color-border)] pt-3 text-sm">
              <div className="flex justify-between">
                <dt className="text-[color:var(--color-muted)]">Subtotal</dt>
                <dd>{formatLKR(subtotal)}</dd>
              </div>
              {coupon && (
                <div className="flex justify-between text-green-700">
                  <dt>Coupon {coupon.code}</dt>
                  <dd>-{formatLKR(coupon.discount)}</dd>
                </div>
              )}
              {tax > 0 && (
                <div className="flex justify-between">
                  <dt className="text-[color:var(--color-muted)]">{settings.taxLabel}</dt>
                  <dd>{formatLKR(tax)}</dd>
                </div>
              )}
              <div className="flex justify-between text-base font-bold">
                <span>Total</span>
                <span>{formatLKR(total)}</span>
              </div>
            </dl>

            {voucher.notes && (
              <p className="mt-2 text-xs text-[color:var(--color-muted)]">
                Note: {voucher.notes}
              </p>
            )}
          </section>
        )}
      </div>

      {voucher && (
        <aside className="h-fit space-y-4 rounded-lg border border-[color:var(--color-border)] bg-white p-4">
          <div className="space-y-2">
            <h2 className="text-sm font-semibold">Coupon</h2>
            <div className="flex gap-2">
              <Input
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                placeholder="Code"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={applyCoupon}
                disabled={applyingCoupon || !subtotal}
              >
                Apply
              </Button>
            </div>
          </div>

          <div>
            <h2 className="mb-2 text-sm font-semibold">Payment method</h2>
            <div className="grid grid-cols-3 gap-2">
              {(["CASH", "CARD", "STORE_CREDIT"] as PaymentMethod[]).map((option) => (
                <Button
                  key={option}
                  type="button"
                  variant={method === option ? "default" : "outline"}
                  size="sm"
                  onClick={() => setMethod(option)}
                >
                  {option === "STORE_CREDIT" ? "Credit" : option}
                </Button>
              ))}
            </div>
          </div>

          {method === "CASH" && (
            <div className="space-y-2">
              <label htmlFor="cash-received" className="block text-xs font-medium">
                Cash received
              </label>
              <Input
                id="cash-received"
                type="number"
                min={0}
                step="0.01"
                value={cashReceived}
                onChange={(e) => setCashReceived(e.target.value)}
                placeholder={total.toFixed(2)}
              />
              <div className="flex justify-between text-sm">
                <span className="text-[color:var(--color-muted)]">Change</span>
                <span className="font-semibold">
                  {formatLKR(change > 0 ? change : 0)}
                </span>
              </div>
            </div>
          )}

          {method === "STORE_CREDIT" && (
            <p className="rounded-md bg-[color:var(--color-surface)] px-3 py-2 text-xs text-[color:var(--color-muted)]">
              Enter the customer&apos;s phone below. The bill is paid from their
              store-credit balance.
            </p>
          )}

          <div className="space-y-2">
            <label htmlFor="customer-name" className="block text-xs font-medium">
              Customer name (optional)
            </label>
            <Input
              id="customer-name"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              maxLength={120}
            />
            <label htmlFor="customer-phone" className="block text-xs font-medium">
              Phone {method === "STORE_CREDIT" ? "(required)" : "(optional)"}
            </label>
            <Input
              id="customer-phone"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              maxLength={20}
            />
          </div>

          {error && (
            <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-[color:var(--color-danger)]">
              {error}
            </p>
          )}

          <Button
            type="button"
            size="lg"
            className="w-full"
            onClick={convert}
            disabled={converting}
          >
            {converting ? "Creating bill…" : "Convert to bill"}
          </Button>
          <p className="text-center text-xs text-[color:var(--color-muted)]">
            This branch&apos;s stock is deducted when the bill is created.
          </p>
        </aside>
      )}
    </div>
  );
}
