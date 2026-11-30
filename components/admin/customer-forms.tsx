"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  adjustCreditAction,
  updateCustomerAction,
} from "@/lib/actions/customers";

export function CustomerProfileForm({
  userId,
  name,
  phone,
}: {
  userId: string;
  name: string;
  phone: string | null;
}) {
  const router = useRouter();
  const [values, setValues] = useState({ name, phone: phone ?? "" });
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    const result = await updateCustomerAction({
      userId,
      name: values.name.trim(),
      phone: values.phone.trim() || undefined,
    });
    setBusy(false);
    if (!result.success) {
      toast.error(result.error);
      return;
    }
    toast.success("Customer updated");
    router.refresh();
  };

  return (
    <div className="space-y-2 rounded-lg border border-[color:var(--color-border)] bg-white p-4">
      <h2 className="text-sm font-semibold">Profile</h2>
      <label className="block text-xs font-medium">
        Name
        <Input
          value={values.name}
          onChange={(e) => setValues((v) => ({ ...v, name: e.target.value }))}
          className="mt-1"
        />
      </label>
      <label className="block text-xs font-medium">
        Phone
        <Input
          value={values.phone}
          onChange={(e) => setValues((v) => ({ ...v, phone: e.target.value }))}
          className="mt-1"
        />
      </label>
      <Button type="button" size="sm" onClick={submit} disabled={busy}>
        {busy ? "Saving…" : "Save profile"}
      </Button>
    </div>
  );
}

export function CreditForm({
  userId,
  balance,
}: {
  userId: string;
  balance: number;
}) {
  const router = useRouter();
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    const result = await adjustCreditAction({
      userId,
      amount: Number(amount) || 0,
      note: note.trim(),
    });
    setBusy(false);
    if (!result.success) {
      toast.error(result.error);
      return;
    }
    toast.success("Store credit updated");
    setAmount("");
    setNote("");
    router.refresh();
  };

  return (
    <div className="space-y-2 rounded-lg border border-[color:var(--color-border)] bg-white p-4">
      <h2 className="text-sm font-semibold">Store credit</h2>
      <p className="text-xs text-[color:var(--color-muted)]">
        Balance {balance.toFixed(2)}. Use a positive amount to add credit and a
        negative amount to deduct it.
      </p>
      <label className="block text-xs font-medium">
        Amount
        <Input
          type="number"
          step="0.01"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          className="mt-1"
          placeholder="e.g. 500 or -250"
        />
      </label>
      <label className="block text-xs font-medium">
        Reason
        <Input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          className="mt-1"
          placeholder="Goodwill, correction, refund…"
        />
      </label>
      <Button type="button" size="sm" onClick={submit} disabled={busy}>
        {busy ? "Saving…" : "Adjust credit"}
      </Button>
    </div>
  );
}
