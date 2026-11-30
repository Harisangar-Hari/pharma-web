"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { updateStoreSettingsAction } from "@/lib/actions/settings";
import type { StoreSettings } from "@/lib/settings";

export function SettingsForm({ settings }: { settings: StoreSettings }) {
  const router = useRouter();
  const [form, setForm] = useState({
    ...settings,
    taxRate: String(settings.taxRate),
    returnWindowHours: String(settings.returnWindowHours),
    lowStockThreshold: String(settings.lowStockThreshold),
    expiryAlertDays: String(settings.expiryAlertDays),
  });
  const [busy, setBusy] = useState(false);

  const set = (key: keyof typeof form, value: string | boolean) =>
    setForm((current) => ({ ...current, [key]: value }));

  const submit = async () => {
    setBusy(true);
    const result = await updateStoreSettingsAction({
      pharmacyName: form.pharmacyName,
      address: form.address,
      phone: form.phone,
      email: form.email,
      taxLabel: form.taxLabel,
      taxRate: Number(form.taxRate) || 0,
      taxInclusive: form.taxInclusive,
      taxNumber: form.taxNumber,
      receiptFooter: form.receiptFooter,
      returnWindowHours: Number(form.returnWindowHours) || 48,
      lowStockThreshold: Number(form.lowStockThreshold) || 0,
      expiryAlertDays: Number(form.expiryAlertDays) || 90,
    });
    setBusy(false);
    if (!result.success) {
      toast.error(result.error);
      return;
    }
    toast.success("Settings saved");
    router.refresh();
  };

  return (
    <div className="space-y-4">
      <section className="rounded-lg border border-[color:var(--color-border)] bg-white p-4">
        <h2 className="mb-3 text-sm font-semibold">Pharmacy details</h2>
        <p className="mb-3 text-xs text-[color:var(--color-muted)]">
          Printed on counter receipts, Z-reports and tax invoices.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-xs font-medium">
            Pharmacy name
            <Input value={form.pharmacyName} onChange={(e) => set("pharmacyName", e.target.value)} className="mt-1" />
          </label>
          <label className="text-xs font-medium">
            Phone
            <Input value={form.phone} onChange={(e) => set("phone", e.target.value)} className="mt-1" />
          </label>
          <label className="text-xs font-medium sm:col-span-2">
            Address
            <Input value={form.address} onChange={(e) => set("address", e.target.value)} className="mt-1" />
          </label>
          <label className="text-xs font-medium">
            Email
            <Input value={form.email} onChange={(e) => set("email", e.target.value)} className="mt-1" />
          </label>
          <label className="text-xs font-medium">
            Tax registration no.
            <Input value={form.taxNumber} onChange={(e) => set("taxNumber", e.target.value)} className="mt-1" placeholder="VAT / TIN" />
          </label>
        </div>
      </section>

      <section className="rounded-lg border border-[color:var(--color-border)] bg-white p-4">
        <h2 className="mb-3 text-sm font-semibold">Tax</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="text-xs font-medium">
            Tax label
            <Input value={form.taxLabel} onChange={(e) => set("taxLabel", e.target.value)} className="mt-1" placeholder="VAT" />
          </label>
          <label className="text-xs font-medium">
            Rate %
            <Input type="number" min={0} max={100} step="0.01" value={form.taxRate} onChange={(e) => set("taxRate", e.target.value)} className="mt-1" />
          </label>
          <label className="flex items-center gap-2 pt-5 text-xs font-medium">
            <input
              type="checkbox"
              checked={form.taxInclusive}
              onChange={(e) => set("taxInclusive", e.target.checked)}
            />
            Prices include tax
          </label>
        </div>
        <p className="mt-2 text-xs text-[color:var(--color-muted)]">
          With rate 0 no tax line is added. Inclusive prices show the included
          tax on receipts without changing the total.
        </p>
      </section>

      <section className="rounded-lg border border-[color:var(--color-border)] bg-white p-4">
        <h2 className="mb-3 text-sm font-semibold">Policy & alerts</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="text-xs font-medium">
            Return window (hours)
            <Input type="number" min={1} value={form.returnWindowHours} onChange={(e) => set("returnWindowHours", e.target.value)} className="mt-1" />
          </label>
          <label className="text-xs font-medium">
            Low stock threshold
            <Input type="number" min={0} value={form.lowStockThreshold} onChange={(e) => set("lowStockThreshold", e.target.value)} className="mt-1" />
          </label>
          <label className="text-xs font-medium">
            Expiry alert (days)
            <Input type="number" min={0} value={form.expiryAlertDays} onChange={(e) => set("expiryAlertDays", e.target.value)} className="mt-1" />
          </label>
        </div>
        <label className="mt-3 block text-xs font-medium">
          Receipt footer
          <textarea
            value={form.receiptFooter}
            onChange={(e) => set("receiptFooter", e.target.value)}
            rows={3}
            className="mt-1 w-full rounded-lg border border-[color:var(--color-border)] p-2 text-sm"
          />
        </label>
      </section>

      <Button type="button" onClick={submit} disabled={busy}>
        {busy ? "Saving…" : "Save settings"}
      </Button>
    </div>
  );
}
