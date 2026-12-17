"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  adjustLoyaltyPointsAction,
  updateLoyaltySettingsAction,
} from "@/lib/actions/loyalty";

type LoyaltySettings = {
  enabled: boolean;
  earnPointsPer100: number;
  pointValue: number;
  minRedeem: number;
};

type Customer = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  loyaltyPoints: number;
};

type Transaction = {
  id: string;
  type: string;
  points: number;
  balanceAfter: number;
  reference: string | null;
  note: string | null;
  createdAt: string;
  customerName: string;
  customerEmail: string;
  createdByName: string | null;
};

function SettingsForm({ settings }: { settings: LoyaltySettings }) {
  const router = useRouter();
  const [form, setForm] = useState({
    enabled: settings.enabled,
    earnPointsPer100: String(settings.earnPointsPer100),
    pointValue: String(settings.pointValue),
    minRedeem: String(settings.minRedeem),
  });
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    const result = await updateLoyaltySettingsAction({
      enabled: form.enabled,
      earnPointsPer100: Number(form.earnPointsPer100) || 0,
      pointValue: Number(form.pointValue) || 0,
      minRedeem: Number(form.minRedeem) || 1,
    });
    setBusy(false);
    if (!result.success) {
      toast.error(result.error);
      return;
    }
    toast.success("Loyalty settings saved");
    router.refresh();
  };

  return (
    <section className="rounded-lg border border-[color:var(--color-border)] bg-white p-4">
      <h2 className="mb-1 text-sm font-semibold">Loyalty settings</h2>
      <p className="mb-4 text-xs text-[color:var(--color-muted)]">
        Customers earn points on the amount paid. Points can be used at online
        checkout to reduce the bill.
      </p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-xs font-medium">
          Points per LKR 100 spent
          <Input
            type="number"
            min={0}
            step="0.01"
            value={form.earnPointsPer100}
            onChange={(e) =>
              setForm((v) => ({ ...v, earnPointsPer100: e.target.value }))
            }
            className="mt-1"
          />
        </label>
        <label className="text-xs font-medium">
          Value of 1 point (LKR)
          <Input
            type="number"
            min={0}
            step="0.01"
            value={form.pointValue}
            onChange={(e) =>
              setForm((v) => ({ ...v, pointValue: e.target.value }))
            }
            className="mt-1"
          />
        </label>
        <label className="text-xs font-medium">
          Minimum points to redeem
          <Input
            type="number"
            min={1}
            step={1}
            value={form.minRedeem}
            onChange={(e) =>
              setForm((v) => ({ ...v, minRedeem: e.target.value }))
            }
            className="mt-1"
          />
        </label>
        <label className="flex items-center gap-2 pt-5 text-xs font-medium">
          <input
            type="checkbox"
            checked={form.enabled}
            onChange={(e) =>
              setForm((v) => ({ ...v, enabled: e.target.checked }))
            }
          />
          Loyalty programme active
        </label>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button type="button" onClick={submit} disabled={busy}>
          {busy ? "Saving…" : "Save settings"}
        </Button>
        <p className="text-xs text-[color:var(--color-muted)]">
          Example: a LKR 1,000 bill earns{" "}
          {Math.floor((1000 / 100) * (Number(form.earnPointsPer100) || 0))}{" "}
          points.
        </p>
      </div>
    </section>
  );
}

function AdjustPointsDialog({ customer }: { customer: Customer }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [points, setPoints] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    const result = await adjustLoyaltyPointsAction({
      userId: customer.id,
      points: Number(points) || 0,
      note: note.trim(),
    });
    setBusy(false);
    if (!result.success) {
      toast.error(result.error);
      return;
    }
    toast.success("Loyalty points updated");
    setOpen(false);
    setPoints("");
    setNote("");
    router.refresh();
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="outline" size="xs" />}>
        Adjust
      </DialogTrigger>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Adjust points — {customer.name}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <p className="text-xs text-[color:var(--color-muted)]">
            Current balance: <strong>{customer.loyaltyPoints} points</strong>.
            Use a positive number to add points and a negative number to remove
            them.
          </p>
          <label className="block text-xs font-medium">
            Points
            <Input
              type="number"
              step={1}
              value={points}
              onChange={(e) => setPoints(e.target.value)}
              className="mt-1"
              placeholder="e.g. 50 or -20"
            />
          </label>
          <label className="block text-xs font-medium">
            Reason
            <Input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="mt-1"
              placeholder="Goodwill, correction, promotion…"
            />
          </label>
          <Button type="button" onClick={submit} disabled={busy} className="w-full">
            {busy ? "Saving…" : "Update points"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function LoyaltyManager({
  settings,
  customers,
  transactions,
}: {
  settings: LoyaltySettings;
  customers: Customer[];
  transactions: Transaction[];
}) {
  return (
    <div className="space-y-5">
      <SettingsForm settings={settings} />

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Customer points</h2>
        <div className="overflow-x-auto rounded-lg border border-[color:var(--color-border)] bg-white">
          <table className="w-full text-sm">
            <thead className="border-b border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-left text-xs uppercase text-[color:var(--color-muted)]">
              <tr>
                <th className="px-4 py-2">Customer</th>
                <th className="px-4 py-2">Phone</th>
                <th className="px-4 py-2 text-right">Points</th>
                <th className="px-4 py-2"></th>
              </tr>
            </thead>
            <tbody>
              {customers.map((customer) => (
                <tr
                  key={customer.id}
                  className="border-b border-[color:var(--color-border)] last:border-0"
                >
                  <td className="px-4 py-2">
                    <p className="font-medium">{customer.name}</p>
                    <p className="text-xs text-[color:var(--color-muted)]">
                      {customer.email}
                    </p>
                  </td>
                  <td className="px-4 py-2 text-xs">
                    {customer.phone ?? "—"}
                  </td>
                  <td className="px-4 py-2 text-right font-semibold">
                    {customer.loyaltyPoints.toLocaleString()}
                  </td>
                  <td className="px-4 py-2 text-right">
                    <AdjustPointsDialog customer={customer} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {customers.length === 0 && (
            <p className="p-6 text-center text-sm text-[color:var(--color-muted)]">
              No customers yet.
            </p>
          )}
        </div>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Recent point activity</h2>
        <div className="overflow-x-auto rounded-lg border border-[color:var(--color-border)] bg-white">
          <table className="w-full text-sm">
            <thead className="border-b border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-left text-xs uppercase text-[color:var(--color-muted)]">
              <tr>
                <th className="px-4 py-2">When</th>
                <th className="px-4 py-2">Customer</th>
                <th className="px-4 py-2">Type</th>
                <th className="px-4 py-2 text-right">Points</th>
                <th className="px-4 py-2 text-right">Balance</th>
                <th className="px-4 py-2">Note</th>
              </tr>
            </thead>
            <tbody>
              {transactions.map((row) => (
                <tr
                  key={row.id}
                  className="border-b border-[color:var(--color-border)] last:border-0"
                >
                  <td className="px-4 py-2 text-xs">
                    {new Date(row.createdAt).toLocaleString("en-GB")}
                  </td>
                  <td className="px-4 py-2 text-xs">
                    {row.customerName}
                    <span className="block text-[10px] text-[color:var(--color-muted)]">
                      {row.customerEmail}
                    </span>
                  </td>
                  <td className="px-4 py-2 text-xs">{row.type}</td>
                  <td
                    className={`px-4 py-2 text-right text-xs font-medium ${
                      row.points < 0 ? "text-red-600" : "text-green-700"
                    }`}
                  >
                    {row.points > 0 ? "+" : ""}
                    {row.points}
                  </td>
                  <td className="px-4 py-2 text-right text-xs">
                    {row.balanceAfter}
                  </td>
                  <td className="px-4 py-2 text-xs">
                    {row.note ?? row.reference ?? "—"}
                    {row.createdByName && (
                      <span className="block text-[10px] text-[color:var(--color-muted)]">
                        by {row.createdByName}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {transactions.length === 0 && (
            <p className="p-6 text-center text-sm text-[color:var(--color-muted)]">
              No point activity yet.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
