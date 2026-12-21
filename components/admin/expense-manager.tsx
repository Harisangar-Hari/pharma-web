"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  EXPENSE_CATEGORIES,
  EXPENSE_PAYMENT_METHODS,
  expenseCategoryLabel,
  expensePaymentMethodLabel,
  type ExpenseCategoryValue,
  type ExpensePaymentMethodValue,
} from "@/lib/expenses";
import {
  createExpenseAction,
  deleteExpenseAction,
} from "@/lib/actions/expenses";
import { formatLKR } from "@/lib/currency";

export type ExpenseRow = {
  id: string;
  date: string;
  category: string;
  description: string;
  amount: number;
  paidTo: string | null;
  paymentMethod: string | null;
  reference: string | null;
  createdBy: string | null;
};

function todayValue() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function ExpenseManager({ expenses }: { expenses: ExpenseRow[] }) {
  const router = useRouter();
  const [date, setDate] = useState(todayValue());
  const [category, setCategory] = useState<ExpenseCategoryValue>("OTHER");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [paidTo, setPaidTo] = useState("");
  const [paymentMethod, setPaymentMethod] =
    useState<ExpensePaymentMethodValue>("CASH");
  const [reference, setReference] = useState("");
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const submit = async () => {
    const value = Number.parseFloat(amount);
    if (!description.trim()) {
      toast.error("Enter a short description");
      return;
    }
    if (!Number.isFinite(value) || value <= 0) {
      toast.error("Enter an amount more than zero");
      return;
    }

    setSaving(true);
    const result = await createExpenseAction({
      expenseDate: date,
      category,
      description: description.trim(),
      amount: value,
      paidTo: paidTo.trim() || undefined,
      paymentMethod,
      reference: reference.trim() || undefined,
    });
    setSaving(false);

    if (!result.success) {
      toast.error(result.error);
      return;
    }
    toast.success("Expense added");
    setDescription("");
    setAmount("");
    setPaidTo("");
    setReference("");
    router.refresh();
  };

  const remove = async (row: ExpenseRow) => {
    if (
      !window.confirm(
        `Delete expense "${row.description}" (${formatLKR(row.amount)})?`
      )
    ) {
      return;
    }
    setDeletingId(row.id);
    const result = await deleteExpenseAction(row.id);
    setDeletingId(null);
    if (!result.success) {
      toast.error(result.error);
      return;
    }
    toast.success("Expense deleted");
    router.refresh();
  };

  return (
    <div className="space-y-4">
      <section className="rounded-lg border border-[color:var(--color-border)] bg-white p-4">
        <h2 className="text-base font-semibold">Add expense</h2>
        <p className="mt-0.5 text-xs text-[color:var(--color-muted)]">
          Record rent, salaries, electricity bills, transport and other shop
          running costs. Expenses reduce the net profit in Reports.
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block text-xs font-medium">
            Date
            <Input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="mt-1"
            />
          </label>
          <label className="block text-xs font-medium">
            Category
            <select
              value={category}
              onChange={(e) =>
                setCategory(e.target.value as ExpenseCategoryValue)
              }
              className="mt-1 h-9 w-full rounded-lg border border-[color:var(--color-border)] bg-white px-2 text-sm"
            >
              {EXPENSE_CATEGORIES.map((row) => (
                <option key={row.value} value={row.value}>
                  {row.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs font-medium sm:col-span-2">
            Description
            <Input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. December shop rent"
              maxLength={200}
              className="mt-1"
            />
          </label>
          <label className="block text-xs font-medium">
            Amount (LKR)
            <Input
              type="number"
              min={0}
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              className="mt-1"
            />
          </label>
          <label className="block text-xs font-medium">
            Paid to
            <Input
              value={paidTo}
              onChange={(e) => setPaidTo(e.target.value)}
              placeholder="Landlord, CEB, staff name"
              maxLength={120}
              className="mt-1"
            />
          </label>
          <label className="block text-xs font-medium">
            Payment method
            <select
              value={paymentMethod}
              onChange={(e) =>
                setPaymentMethod(e.target.value as ExpensePaymentMethodValue)
              }
              className="mt-1 h-9 w-full rounded-lg border border-[color:var(--color-border)] bg-white px-2 text-sm"
            >
              {EXPENSE_PAYMENT_METHODS.map((row) => (
                <option key={row.value} value={row.value}>
                  {row.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs font-medium">
            Reference
            <Input
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="Bill no. / voucher no."
              maxLength={80}
              className="mt-1"
            />
          </label>
        </div>
        <div className="mt-3">
          <Button type="button" onClick={submit} disabled={saving}>
            {saving ? "Saving…" : "Add expense"}
          </Button>
        </div>
      </section>

      <section className="overflow-x-auto rounded-lg border border-[color:var(--color-border)] bg-white">
        <table className="w-full text-sm">
          <thead className="border-b border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-left text-xs uppercase text-[color:var(--color-muted)]">
            <tr>
              <th className="px-3 py-2">Date</th>
              <th className="px-3 py-2">Category</th>
              <th className="px-3 py-2">Description</th>
              <th className="px-3 py-2">Paid to</th>
              <th className="px-3 py-2">Method</th>
              <th className="px-3 py-2 text-right">Amount</th>
              <th className="px-3 py-2"></th>
            </tr>
          </thead>
          <tbody>
            {expenses.map((row) => (
              <tr
                key={row.id}
                className="border-b border-[color:var(--color-border)] last:border-0"
              >
                <td className="whitespace-nowrap px-3 py-2 text-xs">
                  {row.date}
                </td>
                <td className="px-3 py-2 text-xs">
                  {expenseCategoryLabel(row.category)}
                </td>
                <td className="px-3 py-2">
                  {row.description}
                  {row.reference && (
                    <span className="block text-xs text-[color:var(--color-muted)]">
                      Ref: {row.reference}
                    </span>
                  )}
                </td>
                <td className="px-3 py-2 text-xs">{row.paidTo ?? "—"}</td>
                <td className="px-3 py-2 text-xs">
                  {expensePaymentMethodLabel(row.paymentMethod)}
                </td>
                <td className="whitespace-nowrap px-3 py-2 text-right font-semibold">
                  {formatLKR(row.amount)}
                </td>
                <td className="px-3 py-2 text-right">
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    disabled={deletingId === row.id}
                    onClick={() => void remove(row)}
                  >
                    {deletingId === row.id ? "Deleting…" : "Delete"}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {expenses.length === 0 && (
          <p className="p-6 text-center text-sm text-[color:var(--color-muted)]">
            No expenses recorded in this date range.
          </p>
        )}
      </section>
    </div>
  );
}
