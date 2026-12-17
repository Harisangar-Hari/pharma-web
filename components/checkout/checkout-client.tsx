"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AddressForm } from "./address-form";
import { PrescriptionUpload } from "./prescription-upload";
import { useCartStore } from "@/stores/cart-store";
import { useHydrated } from "@/lib/use-hydrated";
import {
  checkCouponAction,
  checkInteractionsAction,
  placeOrderAction,
} from "@/lib/actions/checkout";
import { formatLKR } from "@/lib/currency";
import type { InteractionWarning } from "@/lib/interactions";
import type { Dict } from "@/lib/i18n";

type Address = {
  id: string;
  label: string | null;
  line1: string;
  line2: string | null;
  city: string;
  state: string;
  pincode: string;
  phone: string;
  isDefault: boolean;
};

type Rx = { id: string; fileUrl: string; status: string };

function round2(value: number) {
  return Math.round(value * 100) / 100;
}

export function CheckoutClient({
  addresses,
  existingPrescriptions,
  rxProductIds,
  creditBalance,
  loyaltyEnabled,
  loyaltyPoints,
  loyaltyPointValue,
  loyaltyMinRedeem,
  loyaltyEarnPointsPer100,
  taxRate,
  taxInclusive,
  taxLabel,
  dict,
}: {
  addresses: Address[];
  existingPrescriptions: Rx[];
  rxProductIds: string[];
  creditBalance: number;
  loyaltyEnabled: boolean;
  loyaltyPoints: number;
  loyaltyPointValue: number;
  loyaltyMinRedeem: number;
  loyaltyEarnPointsPer100: number;
  taxRate: number;
  taxInclusive: boolean;
  taxLabel: string;
  dict: Dict;
}) {
  const t = (key: string, fallback: string) => dict[key] ?? fallback;
  const router = useRouter();
  const hydrated = useHydrated();
  const items = useCartStore((s) => s.items);
  const clearCart = useCartStore((s) => s.clearCart);

  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(
    addresses.find((a) => a.isDefault)?.id ?? addresses[0]?.id ?? null
  );
  const [showAddressForm, setShowAddressForm] = useState(addresses.length === 0);

  const [prescriptionId, setPrescriptionId] = useState<string | null>(
    existingPrescriptions[0]?.id ?? null
  );
  const [placing, setPlacing] = useState(false);

  const [couponCode, setCouponCode] = useState("");
  const [coupon, setCoupon] = useState<{ code: string; discount: number } | null>(null);
  const [applyingCoupon, setApplyingCoupon] = useState(false);
  const [useCredit, setUseCredit] = useState(false);
  const [usePoints, setUsePoints] = useState(false);
  const [warnings, setWarnings] = useState<InteractionWarning[]>([]);
  const [acknowledged, setAcknowledged] = useState(false);

  useEffect(() => {
    if (hydrated && items.length === 0) {
      router.replace("/cart");
    }
  }, [hydrated, items.length, router]);

  const productKey = items.map((item) => item.productId).sort().join(",");
  useEffect(() => {
    if (!hydrated || items.length < 2) {
      setWarnings([]);
      return;
    }
    let active = true;
    void checkInteractionsAction(items.map((item) => item.productId)).then(
      (result) => {
        if (active) setWarnings(result);
      }
    );
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, productKey]);

  const rxSet = useMemo(() => new Set(rxProductIds), [rxProductIds]);
  const needsRx = items.some((i) => rxSet.has(i.productId));

  const subtotal = round2(
    items.reduce((sum, i) => sum + i.price * i.quantity, 0)
  );
  const discount = coupon?.discount ?? 0;
  const discounted = round2(Math.max(0, subtotal - discount));
  const shipping = subtotal >= 499 ? 0 : 49;
  const rate = taxRate / 100;
  const tax =
    rate > 0
      ? round2(taxInclusive ? discounted - discounted / (1 + rate) : discounted * rate)
      : 0;
  const grossTotal = round2((taxInclusive ? discounted : discounted + tax) + shipping);
  const redeemablePoints =
    loyaltyEnabled && loyaltyPointValue > 0 && loyaltyPoints >= loyaltyMinRedeem
      ? Math.min(loyaltyPoints, Math.floor(grossTotal / loyaltyPointValue))
      : 0;
  const pointsUsed = usePoints ? redeemablePoints : 0;
  const pointsDiscount = round2(
    Math.min(grossTotal, pointsUsed * loyaltyPointValue)
  );
  const total = round2(grossTotal - pointsDiscount);
  const creditApplied = useCredit
    ? round2(Math.min(creditBalance, total))
    : 0;
  const amountDue = round2(total - creditApplied);
  const earnablePoints = Math.floor(
    (total / 100) * Math.max(0, loyaltyEarnPointsPer100)
  );

  if (!hydrated) {
    return <div className="h-64 animate-pulse rounded-lg bg-[color:var(--color-surface)]" />;
  }

  if (items.length === 0) {
    return null;
  }

  const applyCoupon = async () => {
    if (!couponCode.trim()) {
      toast.error(t("checkout.coupon", "Coupon code"));
      return;
    }
    setApplyingCoupon(true);
    const result = await checkCouponAction(couponCode, subtotal);
    setApplyingCoupon(false);
    if (!result.success) {
      setCoupon(null);
      toast.error(result.error);
      return;
    }
    setCoupon({ code: result.code, discount: result.discount });
    toast.success(`${result.code} applied`);
  };

  const placeOrder = async () => {
    if (!selectedAddressId) {
      toast.error(t("checkout.selectAddress", "Select a delivery address"));
      return;
    }
    if (needsRx && !prescriptionId) {
      toast.error(t("checkout.needRx", "Upload a prescription to continue"));
      return;
    }
    if (warnings.length > 0 && !acknowledged) {
      toast.error(
        t("checkout.ackRequired", "Please acknowledge the medicine safety notice")
      );
      return;
    }

    setPlacing(true);
    const result = await placeOrderAction({
      addressId: selectedAddressId,
      items: items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
      prescriptionId: needsRx ? prescriptionId : null,
      couponCode: coupon?.code,
      useCredit,
      usePoints: usePoints && pointsUsed > 0,
    });
    setPlacing(false);

    if (result.success) {
      clearCart();
      toast.success("Order placed successfully");
      router.push(`/order-confirmation/${result.orderId}`);
    } else {
      toast.error(result.error);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_380px] lg:gap-8">
      {/* Left column */}
      <div className="space-y-6">
        {/* Address */}
        <section>
          <h2 className="mb-3 text-lg font-semibold">
            {t("checkout.delivery", "Delivery address")}
          </h2>

          {addresses.length > 0 && (
            <div className="mb-3 space-y-2">
              {addresses.map((a) => (
                <label
                  key={a.id}
                  className={`block cursor-pointer rounded-lg border p-3 text-sm ${
                    selectedAddressId === a.id
                      ? "border-[color:var(--color-primary)] bg-blue-50/50"
                      : "border-[color:var(--color-border)]"
                  }`}
                >
                  <input
                    type="radio"
                    name="address"
                    className="mr-2"
                    checked={selectedAddressId === a.id}
                    onChange={() => setSelectedAddressId(a.id)}
                  />
                  <span className="font-medium">
                    {a.label || t("checkout.address", "Address")}
                  </span>{" "}
                  —{" "}
                  {a.line1}
                  {a.line2 ? `, ${a.line2}` : ""}, {a.city}, {a.state} {a.pincode}
                  <span className="ml-2 text-xs text-[color:var(--color-muted)]">
                    ({a.phone})
                  </span>
                </label>
              ))}
            </div>
          )}

          {showAddressForm ? (
            <AddressForm
              onSaved={(id) => {
                setShowAddressForm(false);
                setSelectedAddressId(id);
                // Pull the saved address from the server without losing state.
                router.refresh();
              }}
              onCancel={addresses.length > 0 ? () => setShowAddressForm(false) : undefined}
            />
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowAddressForm(true)}
            >
              {t("checkout.addAddress", "+ Add new address")}
            </Button>
          )}
        </section>

        {/* Prescription */}
        {needsRx && (
          <section>
            <h2 className="mb-3 text-lg font-semibold">
              {t("checkout.prescription", "Prescription")}
            </h2>

            {existingPrescriptions.length > 0 && (
              <div className="mb-3 space-y-2">
                {existingPrescriptions.map((p) => (
                  <label
                    key={p.id}
                    className={`block cursor-pointer rounded-lg border p-3 text-sm ${
                      prescriptionId === p.id
                        ? "border-[color:var(--color-primary)] bg-blue-50/50"
                        : "border-[color:var(--color-border)]"
                    }`}
                  >
                    <input
                      type="radio"
                      name="rx"
                      className="mr-2"
                      checked={prescriptionId === p.id}
                      onChange={() => setPrescriptionId(p.id)}
                    />
                    {t("checkout.useExisting", "Use existing prescription")} ·{" "}
                    {p.status}
                  </label>
                ))}
              </div>
            )}

            <PrescriptionUpload
              prescriptionId={prescriptionId}
              onChange={setPrescriptionId}
            />
          </section>
        )}

        {warnings.length > 0 && (
          <section className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm">
            <h2 className="font-semibold text-amber-900">
              {t("checkout.safety", "Medicine safety notice")}
            </h2>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-amber-900">
              {warnings.map((warning) => (
                <li key={`${warning.products[0]}-${warning.products[1]}`}>
                  <strong>{warning.products[0]}</strong> and{" "}
                  <strong>{warning.products[1]}</strong>: may interact.{" "}
                  {warning.advice}
                </li>
              ))}
            </ul>
            <label className="mt-3 flex items-start gap-2 text-xs text-amber-900">
              <input
                type="checkbox"
                checked={acknowledged}
                onChange={(e) => setAcknowledged(e.target.checked)}
                className="mt-0.5"
              />
              {t(
                "checkout.ack",
                "I have read this notice and will follow my prescriber's or pharmacist's advice before taking these together."
              )}
            </label>
          </section>
        )}
      </div>

      {/* Right column — summary */}
      <aside className="h-fit rounded-2xl border border-[color:var(--color-border)] bg-white p-5 shadow-[0_1px_2px_rgba(11,31,58,0.04),0_18px_40px_-30px_rgba(21,60,124,0.35)] lg:sticky lg:top-32">
        <h2 className="mb-4 text-lg font-bold tracking-tight">
          {t("checkout.summary", "Order Summary")}
        </h2>

        <ul className="mb-4 space-y-2 border-b border-[color:var(--color-border)] pb-4 text-sm">
          {items.map((i) => (
            <li key={i.productId} className="flex justify-between gap-2">
              <span className="line-clamp-1">
                {i.name} × {i.quantity}
              </span>
              <span className="whitespace-nowrap">
                {formatLKR(i.price * i.quantity)}
              </span>
            </li>
          ))}
        </ul>

        <div className="mb-4 space-y-2">
          <label htmlFor="coupon" className="block text-xs font-medium">
            {t("checkout.coupon", "Coupon code")}
          </label>
          <div className="flex gap-2">
            <Input
              id="coupon"
              value={couponCode}
              onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
              placeholder="e.g. WELCOME10"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={applyCoupon}
              disabled={applyingCoupon}
            >
              {t("checkout.apply", "Apply")}
            </Button>
          </div>
        </div>

        <dl className="space-y-2 text-sm">
          <div className="flex justify-between">
            <dt className="text-[color:var(--color-muted)]">
              {t("checkout.subtotal", "Subtotal")}
            </dt>
            <dd>{formatLKR(subtotal)}</dd>
          </div>
          {coupon && (
            <div className="flex justify-between text-green-700">
              <dt>Coupon {coupon.code}</dt>
              <dd>-{formatLKR(discount)}</dd>
            </div>
          )}
          <div className="flex justify-between">
            <dt className="text-[color:var(--color-muted)]">
              {t("checkout.shipping", "Shipping")}
            </dt>
            <dd>
              {shipping === 0
                ? t("checkout.free", "Free")
                : formatLKR(shipping, 0)}
            </dd>
          </div>
          {tax > 0 && (
            <div className="flex justify-between">
              <dt className="text-[color:var(--color-muted)]">{taxLabel}</dt>
              <dd>{formatLKR(tax)}</dd>
            </div>
          )}
          {pointsDiscount > 0 && (
            <div className="flex justify-between text-green-700">
              <dt>Loyalty points ({pointsUsed})</dt>
              <dd>-{formatLKR(pointsDiscount)}</dd>
            </div>
          )}
          <div className="flex justify-between border-t border-[color:var(--color-border)] pt-2 text-base font-bold">
            <dt>{t("checkout.total", "Total")}</dt>
            <dd>{formatLKR(total)}</dd>
          </div>
          {loyaltyEnabled && loyaltyPoints > 0 && (
            <label className="flex items-start gap-2 rounded-md bg-[color:var(--color-surface)] p-2 text-xs">
              <input
                type="checkbox"
                checked={usePoints}
                disabled={redeemablePoints <= 0}
                onChange={(e) => setUsePoints(e.target.checked)}
                className="mt-0.5"
              />
              <span>
                {redeemablePoints > 0 ? (
                  <>
                    Use loyalty points ({redeemablePoints} points ={" "}
                    {formatLKR(round2(redeemablePoints * loyaltyPointValue))} off)
                  </>
                ) : (
                  <>
                    You have {loyaltyPoints} loyalty points. Minimum{" "}
                    {loyaltyMinRedeem} points are needed to redeem.
                  </>
                )}
              </span>
            </label>
          )}
          {loyaltyEnabled && earnablePoints > 0 && (
            <p className="text-xs text-[color:var(--color-muted)]">
              You will earn {earnablePoints} loyalty point
              {earnablePoints === 1 ? "" : "s"} when this order is paid.
            </p>
          )}
          {creditBalance > 0 && (
            <>
              <label className="flex items-start gap-2 rounded-md bg-[color:var(--color-surface)] p-2 text-xs">
                <input
                  type="checkbox"
                  checked={useCredit}
                  onChange={(e) => setUseCredit(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  {t("checkout.storeCredit", "Use store credit")} (
                  {formatLKR(creditBalance)}{" "}
                  {t("checkout.available", "available")})
                </span>
              </label>
              {creditApplied > 0 && (
                <>
                  <div className="flex justify-between text-green-700">
                    <dt>Store credit</dt>
                    <dd>-{formatLKR(creditApplied)}</dd>
                  </div>
                  <div className="flex justify-between font-semibold">
                    <dt>{t("checkout.amountDue", "Amount due on delivery")}</dt>
                    <dd>{formatLKR(amountDue)}</dd>
                  </div>
                </>
              )}
            </>
          )}
        </dl>

        <Button
          size="lg"
          className="mt-4 w-full"
          onClick={placeOrder}
          disabled={
            placing ||
            !selectedAddressId ||
            (needsRx && !prescriptionId) ||
            (warnings.length > 0 && !acknowledged)
          }
        >
          {placing
            ? t("checkout.placing", "Placing order…")
            : t("checkout.placeOrder", "Place order")}
        </Button>

        <p className="mt-2 text-xs text-[color:var(--color-muted)]">
          {t(
            "checkout.paymentNote",
            "Payment will be collected on delivery for now."
          )}
        </p>
      </aside>
    </div>
  );
}
